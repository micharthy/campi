import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { resetDbForTests } from "@/db";
import { events, sessionFeedback, topics, voters } from "@/db/schema";
import { createHostSession, normalizeSpeakerKey, sha256 } from "@/lib/auth";
import {
  loadHostEventDetail,
  loadPublicEventState,
  loadUpcomingPublicEvents,
} from "@/lib/event-queries";
import { isProHostEmail } from "@/lib/pro";
import { isEventExpired } from "@/lib/retention";
import { DEFAULT_EVENT_SETTINGS, parseEventSettings } from "@/lib/settings";

describe("Pro host gating (isProHostEmail)", () => {
  const originalProEmails = process.env.PRO_HOST_EMAILS;

  afterEach(() => {
    if (originalProEmails === undefined) {
      delete process.env.PRO_HOST_EMAILS;
    } else {
      process.env.PRO_HOST_EMAILS = originalProEmails;
    }
  });

  it("returns false when PRO_HOST_EMAILS is unset or empty", () => {
    delete process.env.PRO_HOST_EMAILS;
    expect(isProHostEmail("alice@example.com")).toBe(false);

    process.env.PRO_HOST_EMAILS = "   ";
    expect(isProHostEmail("alice@example.com")).toBe(false);
  });

  it("matches configured emails case-insensitively and ignores whitespace", () => {
    process.env.PRO_HOST_EMAILS = " Alice@Example.com , bob@barcamp.org ";
    expect(isProHostEmail("alice@example.com")).toBe(true);
    expect(isProHostEmail("ALICE@EXAMPLE.COM")).toBe(true);
    expect(isProHostEmail("  bob@barcamp.org  ")).toBe(true);
  });

  it("returns false for non-matching, empty, or nullish emails", () => {
    process.env.PRO_HOST_EMAILS = "alice@example.com";
    expect(isProHostEmail("charlie@example.com")).toBe(false);
    expect(isProHostEmail("")).toBe(false);
    expect(isProHostEmail(null)).toBe(false);
    expect(isProHostEmail(undefined)).toBe(false);
  });
});

describe("90-day event retention (isEventExpired)", () => {
  const now = new Date("2026-06-01T12:00:00Z");

  it("never expires events with a future eventDate", () => {
    expect(
      isEventExpired(
        {
          eventDate: "2026-08-15",
          updatedAt: new Date("2025-01-01T00:00:00Z"),
        },
        now
      )
    ).toBe(false);
  });

  it("does not expire events whose eventDate was 30 days ago", () => {
    expect(
      isEventExpired(
        {
          eventDate: "2026-05-02",
          updatedAt: new Date("2025-12-01T00:00:00Z"),
        },
        now
      )
    ).toBe(false);
  });

  it("expires events whose eventDate was 95 days ago", () => {
    expect(
      isEventExpired(
        {
          eventDate: "2026-02-25",
          updatedAt: now,
        },
        now
      )
    ).toBe(true);
  });

  it("falls back to updatedAt when eventDate is empty", () => {
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const ninetyFiveDaysAgo = new Date(now.getTime() - 95 * 24 * 60 * 60 * 1000);

    expect(isEventExpired({ eventDate: "", updatedAt: thirtyDaysAgo }, now)).toBe(false);
    expect(isEventExpired({ eventDate: "", updatedAt: ninetyFiveDaysAgo }, now)).toBe(true);
  });
});

describe("Speaker metadata & session feedback persistence (PGlite)", () => {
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

  it("persists speakerTagline/speakerUrl, upserts sessionFeedback, and aggregates feedbackSummary", async () => {
    process.env.PRO_HOST_EMAILS = "pro-host@campi.fyi";
    const db = await resetDbForTests();

    const { user: host } = await createHostSession("pro-host@campi.fyi");
    const settings = parseEventSettings({
      ...DEFAULT_EVENT_SETTINGS,
      allowSessionFeedback: true,
    });

    const [event] = await db
      .insert(events)
      .values({
        hostId: host.id,
        slug: "feedback-camp-2026",
        title: "Feedback Camp 2026",
        description: "Testing feedback and speaker profiles",
        location: "Berlin",
        eventDate: "2026-06-15",
        timezone: "Europe/Berlin",
        settings,
        submissionsOpen: false,
        votingOpen: false,
        schedulePublished: true,
      })
      .returning();

    const [topicA, topicB] = await db
      .insert(topics)
      .values([
        {
          eventId: event.id,
          title: "Distributed Systems 101",
          description: "Consensus protocols made approachable",
          speakerName: "Ada Lovelace",
          speakerTagline: "Staff Engineer @ Analytical Engine",
          speakerUrl: "https://example.com/ada",
          speakerKey: normalizeSpeakerKey("Ada Lovelace"),
          tags: ["Talk"],
          status: "approved",
        },
        {
          eventId: event.id,
          title: "Design Systems Workshop",
          description: "Tokens and component APIs",
          speakerName: "Grace Hopper",
          speakerTagline: "Principal Architect",
          speakerUrl: "https://github.com/grace",
          speakerKey: normalizeSpeakerKey("Grace Hopper"),
          tags: ["Workshop"],
          status: "approved",
        },
      ])
      .returning();

    const [voter1, voter2] = await db
      .insert(voters)
      .values([
        { eventId: event.id, tokenHash: sha256("fb-voter-1"), displayName: "V1" },
        { eventId: event.id, tokenHash: sha256("fb-voter-2"), displayName: "V2" },
      ])
      .returning();

    // Insert initial feedback for topicA by voter1, then upsert (update rating + comment)
    await db
      .insert(sessionFeedback)
      .values({
        eventId: event.id,
        topicId: topicA.id,
        voterId: voter1.id,
        rating: 3,
        comment: "Good start",
      })
      .onConflictDoUpdate({
        target: [sessionFeedback.topicId, sessionFeedback.voterId],
        set: { rating: 3, comment: "Good start", updatedAt: new Date() },
      });

    await db
      .insert(sessionFeedback)
      .values({
        eventId: event.id,
        topicId: topicA.id,
        voterId: voter1.id,
        rating: 5,
        comment: "Actually amazing once we hit Raft!",
      })
      .onConflictDoUpdate({
        target: [sessionFeedback.topicId, sessionFeedback.voterId],
        set: {
          rating: 5,
          comment: "Actually amazing once we hit Raft!",
          updatedAt: new Date(),
        },
      });

    // Second voter rates topicA (4, no comment) and topicB (5, with comment)
    await db.insert(sessionFeedback).values([
      {
        eventId: event.id,
        topicId: topicA.id,
        voterId: voter2.id,
        rating: 4,
        comment: "",
      },
      {
        eventId: event.id,
        topicId: topicB.id,
        voterId: voter2.id,
        rating: 5,
        comment: "Super practical workshop",
      },
    ]);

    const hostDetail = await loadHostEventDetail(event.id, host.id);
    expect(hostDetail).not.toBeNull();
    expect(hostDetail!.hostIsPro).toBe(true);

    const loadedTopicA = hostDetail!.topics.find((t) => t.id === topicA.id)!;
    expect(loadedTopicA.speakerTagline).toBe("Staff Engineer @ Analytical Engine");
    expect(loadedTopicA.speakerUrl).toBe("https://example.com/ada");

    // Total responses: 3 (5 + 4 + 5 = 14 -> avg 4.7)
    expect(hostDetail!.feedbackSummary.totalResponses).toBe(3);
    expect(hostDetail!.feedbackSummary.averageRating).toBe(4.7);
    expect(hostDetail!.feedbackSummary.byTopic).toHaveLength(2);

    // Sorted by count DESC (topicA has 2, topicB has 1)
    expect(hostDetail!.feedbackSummary.byTopic[0].topicId).toBe(topicA.id);
    expect(hostDetail!.feedbackSummary.byTopic[0].count).toBe(2);
    expect(hostDetail!.feedbackSummary.byTopic[0].averageRating).toBe(4.5);
    expect(hostDetail!.feedbackSummary.byTopic[0].comments).toHaveLength(1);
    expect(hostDetail!.feedbackSummary.byTopic[0].comments[0].comment).toBe(
      "Actually amazing once we hit Raft!"
    );

    expect(hostDetail!.feedbackSummary.byTopic[1].topicId).toBe(topicB.id);
    expect(hostDetail!.feedbackSummary.byTopic[1].count).toBe(1);
    expect(hostDetail!.feedbackSummary.byTopic[1].averageRating).toBe(5);

    // Public state includes speaker fields, allowSessionFeedback, and voter's own feedbackByTopicId
    const pubState = await loadPublicEventState(event.slug, voter1.id);
    expect(pubState).not.toBeNull();
    expect(pubState!.event.settings.allowSessionFeedback).toBe(true);
    expect(pubState!.topics.find((t) => t.id === topicA.id)?.speakerTagline).toBe(
      "Staff Engineer @ Analytical Engine"
    );
    expect(pubState!.topics.find((t) => t.id === topicA.id)?.speakerUrl).toBe(
      "https://example.com/ada"
    );
    expect(pubState!.voter.feedbackByTopicId).toEqual({
      [topicA.id]: {
        rating: 5,
        comment: "Actually amazing once we hit Raft!",
      },
    });
  });

  it("only activates upcoming public directory once threshold (8) of upcoming public events is met", async () => {
    const db = await resetDbForTests();
    const { user: host } = await createHostSession("dir-host@campi.fyi");

    const rows = [
      ...Array.from({ length: 7 }, (_, i) => ({
        hostId: host.id,
        slug: `pub-upcoming-${i + 1}`,
        title: `Public Barcamp ${i + 1}`,
        eventDate: `2027-06-0${i + 1}`,
        settings: parseEventSettings({ visibility: "public" }),
      })),
      {
        hostId: host.id,
        slug: "unlisted-upcoming",
        title: "Unlisted Barcamp",
        eventDate: "2027-06-20",
        settings: parseEventSettings({ visibility: "unlisted" }),
      },
      {
        hostId: host.id,
        slug: "draft-upcoming",
        title: "Draft Barcamp",
        eventDate: "2027-06-21",
        settings: parseEventSettings({ visibility: "draft" }),
      },
      {
        hostId: host.id,
        slug: "past-public",
        title: "Past Public Barcamp",
        eventDate: "2020-01-01",
        settings: parseEventSettings({ visibility: "public" }),
      },
    ];
    await db.insert(events).values(rows);

    const before = await loadUpcomingPublicEvents(8);
    expect(before.totalCount).toBe(7);
    expect(before.meetsThreshold).toBe(false);

    await db.insert(events).values({
      hostId: host.id,
      slug: "pub-upcoming-8",
      title: "Public Barcamp 8",
      eventDate: "2027-06-08",
      settings: parseEventSettings({ visibility: "public" }),
    });

    const after = await loadUpcomingPublicEvents(8);
    expect(after.totalCount).toBe(8);
    expect(after.meetsThreshold).toBe(true);
    expect(after.events[0].slug).toBe("pub-upcoming-1");
  });
});
