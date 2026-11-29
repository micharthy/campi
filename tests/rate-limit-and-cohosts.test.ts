import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { resetDbForTests } from "@/db";
import { eventCohosts, events } from "@/db/schema";
import { createHostSession } from "@/lib/auth";
import { getEventAccess } from "@/lib/event-access";
import { loadHostEventDetail, loadHostEventSummaries } from "@/lib/event-queries";
import { checkRateLimit } from "@/lib/rate-limit";
import { DEFAULT_EVENT_SETTINGS, parseEventSettings } from "@/lib/settings";

describe("PostgreSQL-backed rate limiter (checkRateLimit)", () => {
  beforeEach(async () => {
    await resetDbForTests();
  });

  it("allows up to limit requests and rejects limit + 1 with retryAfterSeconds > 0", async () => {
    const r1 = await checkRateLimit({
      bucket: "test_bucket",
      identifier: "192.0.2.10",
      limit: 3,
      windowSeconds: 60,
    });
    expect(r1.allowed).toBe(true);
    expect(r1.remaining).toBe(2);

    const r2 = await checkRateLimit({
      bucket: "test_bucket",
      identifier: "192.0.2.10",
      limit: 3,
      windowSeconds: 60,
    });
    expect(r2.allowed).toBe(true);
    expect(r2.remaining).toBe(1);

    const r3 = await checkRateLimit({
      bucket: "test_bucket",
      identifier: "192.0.2.10",
      limit: 3,
      windowSeconds: 60,
    });
    expect(r3.allowed).toBe(true);
    expect(r3.remaining).toBe(0);

    const r4 = await checkRateLimit({
      bucket: "test_bucket",
      identifier: "192.0.2.10",
      limit: 3,
      windowSeconds: 60,
    });
    expect(r4.allowed).toBe(false);
    expect(r4.remaining).toBe(0);
    expect(r4.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("isolates rate limit counters across buckets and identifiers", async () => {
    for (let i = 0; i < 2; i++) {
      await checkRateLimit({
        bucket: "bucket_a",
        identifier: "user-1@example.com",
        limit: 2,
        windowSeconds: 120,
      });
    }

    const blocked = await checkRateLimit({
      bucket: "bucket_a",
      identifier: "user-1@example.com",
      limit: 2,
      windowSeconds: 120,
    });
    expect(blocked.allowed).toBe(false);

    // Different bucket for same identifier is unaffected
    const otherBucket = await checkRateLimit({
      bucket: "bucket_b",
      identifier: "user-1@example.com",
      limit: 2,
      windowSeconds: 120,
    });
    expect(otherBucket.allowed).toBe(true);
    expect(otherBucket.remaining).toBe(1);

    // Different identifier in same bucket is unaffected
    const otherIdentifier = await checkRateLimit({
      bucket: "bucket_a",
      identifier: "user-2@example.com",
      limit: 2,
      windowSeconds: 120,
    });
    expect(otherIdentifier.allowed).toBe(true);
    expect(otherIdentifier.remaining).toBe(1);
  });
});

describe("Co-host access, summaries, and detail queries", () => {
  const originalProEmails = process.env.PRO_HOST_EMAILS;

  beforeEach(async () => {
    await resetDbForTests();
  });

  afterEach(() => {
    if (originalProEmails === undefined) {
      delete process.env.PRO_HOST_EMAILS;
    } else {
      process.env.PRO_HOST_EMAILS = originalProEmails;
    }
  });

  it("grants owner vs cohost roles, lists cohosts, inherits hostIsPro from owner, and blocks unauthorized users", async () => {
    process.env.PRO_HOST_EMAILS = "owner@campi.fyi";
    const db = await resetDbForTests();

    const { user: owner } = await createHostSession("owner@campi.fyi", "Owner");
    const { user: cohost } = await createHostSession("cohost@campi.fyi", "Co-Host");
    const { user: stranger } = await createHostSession("stranger@campi.fyi", "Stranger");

    const [event] = await db
      .insert(events)
      .values({
        hostId: owner.id,
        slug: "cohost-barcamp-2026",
        title: "Co-Host Barcamp 2026",
        location: "Munich",
        eventDate: "2026-09-10",
        timezone: "Europe/Berlin",
        settings: parseEventSettings(DEFAULT_EVENT_SETTINGS),
      })
      .returning();

    await db.insert(eventCohosts).values([
      {
        eventId: event.id,
        email: "cohost@campi.fyi",
        invitedByUserId: owner.id,
      },
      {
        eventId: event.id,
        email: "second-cohost@campi.fyi",
        invitedByUserId: owner.id,
      },
    ]);

    // getEventAccess checks
    const ownerAccess = await getEventAccess(event.id, owner);
    expect(ownerAccess?.role).toBe("owner");
    expect(ownerAccess?.event.id).toBe(event.id);

    const cohostAccess = await getEventAccess(event.id, cohost);
    expect(cohostAccess?.role).toBe("cohost");
    expect(cohostAccess?.event.id).toBe(event.id);

    const strangerAccess = await getEventAccess(event.id, stranger);
    expect(strangerAccess).toBeNull();

    // loadHostEventSummaries checks
    const ownerSummaries = await loadHostEventSummaries(owner.id, owner.email);
    expect(ownerSummaries).toHaveLength(1);
    expect(ownerSummaries[0].id).toBe(event.id);
    expect(ownerSummaries[0].role).toBe("owner");

    const cohostSummaries = await loadHostEventSummaries(cohost.id, cohost.email);
    expect(cohostSummaries).toHaveLength(1);
    expect(cohostSummaries[0].id).toBe(event.id);
    expect(cohostSummaries[0].role).toBe("cohost");

    const strangerSummaries = await loadHostEventSummaries(stranger.id, stranger.email);
    expect(strangerSummaries).toHaveLength(0);

    // loadHostEventDetail checks
    const ownerDetail = await loadHostEventDetail(event.id, owner.id, owner.email);
    expect(ownerDetail).not.toBeNull();
    expect(ownerDetail!.role).toBe("owner");
    expect(ownerDetail!.hostIsPro).toBe(true);
    expect(ownerDetail!.cohosts.map((c) => c.email)).toEqual([
      "cohost@campi.fyi",
      "second-cohost@campi.fyi",
    ]);

    const cohostDetail = await loadHostEventDetail(event.id, cohost.id, cohost.email);
    expect(cohostDetail).not.toBeNull();
    expect(cohostDetail!.role).toBe("cohost");
    // Co-host is NOT in PRO_HOST_EMAILS, but hostIsPro inherits from the event owner
    expect(cohostDetail!.hostIsPro).toBe(true);
    expect(cohostDetail!.cohosts).toHaveLength(2);

    const strangerDetail = await loadHostEventDetail(event.id, stranger.id, stranger.email);
    expect(strangerDetail).toBeNull();
  });
});
