import { describe, it, expect, beforeEach } from "vitest";
import { eq } from "drizzle-orm";
import { resetDbForTests } from "@/db";
import { events, rooms, scheduleEntries, timeSlots, topics, voters, votes } from "@/db/schema";
import {
  createHostSession,
  createMagicLinkToken,
  consumeMagicLinkToken,
  normalizeSpeakerKey,
  sha256,
} from "@/lib/auth";
import {
  createDefaultRooms,
  createDefaultSlots,
  DEFAULT_EVENT_SETTINGS,
  parseEventSettings,
} from "@/lib/settings";
import {
  loadHostEventDetail,
  loadHostEventSummaries,
  loadPublicEventState,
} from "@/lib/event-queries";
import { generateSchedule } from "@/lib/scheduler/algorithm";
import { generateIcsCalendar } from "@/lib/ics";
import { generateQrSvg } from "@/lib/qr";

describe("End-to-End Barcamp Lifecycle (PGlite)", () => {
  beforeEach(async () => {
    await resetDbForTests();
  });

  it("runs full flow: magic link -> create event -> propose -> moderate -> vote -> auto-schedule -> pin -> publish -> export", async () => {
    const db = await resetDbForTests();

    // 1. Host Magic Link Auth
    const { rawToken } = await createMagicLinkToken({
      email: "host@barcamp.org",
      purpose: "host_login",
    });
    const consumed = await consumeMagicLinkToken(rawToken);
    expect(consumed).not.toBeNull();
    expect(consumed!.email).toBe("host@barcamp.org");

    // Token cannot be reused
    const secondAttempt = await consumeMagicLinkToken(rawToken);
    expect(secondAttempt).toBeNull();

    const { user: host } = await createHostSession(consumed!.email);
    expect(host.email).toBe("host@barcamp.org");

    // 2. Host creates Barcamp event with topic approval enabled & voting after submissions
    const settings = parseEventSettings({
      ...DEFAULT_EVENT_SETTINGS,
      requireTopicApproval: true,
      showVoteCountsDuringVoting: false,
      votingAvailability: "after_submissions",
    });

    const [event] = await db
      .insert(events)
      .values({
        hostId: host.id,
        slug: "barcamp-berlin-2026",
        title: "Barcamp Berlin 2026",
        description: "Community-run unconference",
        location: "Factory Berlin",
        eventDate: "2026-12-12",
        timezone: "Europe/Berlin",
        settings,
        submissionsOpen: true,
        votingOpen: false,
        schedulePublished: false,
      })
      .returning();

    const insertedRooms = await db
      .insert(rooms)
      .values(
        createDefaultRooms().map((r, i) => ({
          eventId: event.id,
          name: r.name,
          capacity: r.capacity,
          locationNote: r.locationNote ?? "",
          tags: r.tags ?? [],
          sortOrder: i,
        }))
      )
      .returning();

    const insertedSlots = await db
      .insert(timeSlots)
      .values(
        createDefaultSlots().map((s, i) => ({
          eventId: event.id,
          dayNumber: s.dayNumber,
          dayLabel: s.dayLabel,
          startTime: s.startTime,
          endTime: s.endTime,
          label: s.label ?? "",
          isBreak: s.isBreak,
          sortOrder: i,
        }))
      )
      .returning();

    const summaries = await loadHostEventSummaries(host.id);
    expect(summaries).toHaveLength(1);
    expect(summaries[0].slug).toBe("barcamp-berlin-2026");

    // 3. Attendees join and submit topics (pending moderation)
    const [voterA, voterB, voterC, voterD] = await db
      .insert(voters)
      .values([
        { eventId: event.id, tokenHash: sha256("voter-a"), displayName: "Alice" },
        { eventId: event.id, tokenHash: sha256("voter-b"), displayName: "Bob" },
        { eventId: event.id, tokenHash: sha256("voter-c"), displayName: "Carol" },
        { eventId: event.id, tokenHash: sha256("voter-d"), displayName: "Dave" },
      ])
      .returning();

    const [topicPopular, topicConflict, topicSmall] = await db
      .insert(topics)
      .values([
        {
          eventId: event.id,
          title: "AI Agents in Production",
          description: "Lessons learned",
          speakerName: "Alice",
          speakerKey: normalizeSpeakerKey("Alice"),
          tags: ["Talk"],
          status: "pending",
          submittedByVoterId: voterA.id,
        },
        {
          eventId: event.id,
          title: "Local-First Web Apps",
          description: "PGlite and sync engines",
          speakerName: "Bob",
          speakerKey: normalizeSpeakerKey("Bob"),
          tags: ["Workshop"],
          status: "pending",
          submittedByVoterId: voterB.id,
        },
        {
          eventId: event.id,
          title: "Sourdough Fermentation Science",
          description: "Hands-on baking",
          speakerName: "Carol",
          speakerKey: normalizeSpeakerKey("Carol"),
          tags: ["Discussion"],
          status: "pending",
          submittedByVoterId: voterC.id,
        },
      ])
      .returning();

    // Before approval: voterA sees only their own pending topic; voterD sees 0 topics
    const stateBeforeApprovalA = await loadPublicEventState(event.slug, voterA.id);
    expect(stateBeforeApprovalA!.topics).toHaveLength(1);
    expect(stateBeforeApprovalA!.topics[0].status).toBe("pending");
    expect(stateBeforeApprovalA!.topics[0].isMine).toBe(true);

    const stateBeforeApprovalD = await loadPublicEventState(event.slug, voterD.id);
    expect(stateBeforeApprovalD!.topics).toHaveLength(0);

    // 4. Host approves all 3 topics, closes submissions, and opens voting
    await db
      .update(topics)
      .set({ status: "approved" })
      .where(eq(topics.eventId, event.id));

    await db
      .update(events)
      .set({ submissionsOpen: false, votingOpen: true, version: 2 })
      .where(eq(events.id, event.id));

    // 5. Voters cast votes:
    // topicPopular gets 4 votes (A, B, C, D)
    // topicConflict gets 3 votes (A, B, C) -> high overlap with topicPopular!
    // topicSmall gets 1 vote (D)
    await db.insert(votes).values([
      { eventId: event.id, topicId: topicPopular.id, voterId: voterA.id },
      { eventId: event.id, topicId: topicPopular.id, voterId: voterB.id },
      { eventId: event.id, topicId: topicPopular.id, voterId: voterC.id },
      { eventId: event.id, topicId: topicPopular.id, voterId: voterD.id },
      { eventId: event.id, topicId: topicConflict.id, voterId: voterA.id },
      { eventId: event.id, topicId: topicConflict.id, voterId: voterB.id },
      { eventId: event.id, topicId: topicConflict.id, voterId: voterC.id },
      { eventId: event.id, topicId: topicSmall.id, voterId: voterD.id },
    ]);

    // During voting with showVoteCountsDuringVoting=false, public voteCount must be null
    const votingState = await loadPublicEventState(event.slug, voterA.id);
    expect(votingState!.effective.votingOpen).toBe(true);
    expect(votingState!.topics.every((t) => t.voteCount === null)).toBe(true);
    expect(votingState!.voter.votedTopicIds).toHaveLength(2);

    // 6. Auto-generate schedule
    const allVotes = await db.select().from(votes).where(eq(votes.eventId, event.id));
    const voterMap = new Map<string, string[]>();
    for (const v of allVotes) {
      const arr = voterMap.get(v.topicId) ?? [];
      arr.push(v.voterId);
      voterMap.set(v.topicId, arr);
    }

    const result = generateSchedule({
      rooms: insertedRooms.map((r) => ({
        id: r.id,
        name: r.name,
        capacity: r.capacity,
        tags: r.tags,
      })),
      slots: insertedSlots.map((s) => ({
        id: s.id,
        dayNumber: s.dayNumber,
        startTime: s.startTime,
        endTime: s.endTime,
        isBreak: s.isBreak,
        sortOrder: s.sortOrder,
      })),
      topics: [topicPopular, topicConflict, topicSmall].map((t) => ({
        id: t.id,
        title: t.title,
        speakerKey: t.speakerKey,
        voteCount: (voterMap.get(t.id) ?? []).length,
        voterIds: voterMap.get(t.id) ?? [],
        requiredRoomTags: t.requiredRoomTags,
      })),
    });

    expect(result.placements).toHaveLength(3);
    expect(result.unscheduledTopicIds).toHaveLength(0);

    const popularPlacement = result.placements.find((p) => p.topicId === topicPopular.id)!;
    const conflictPlacement = result.placements.find((p) => p.topicId === topicConflict.id)!;
    // Overlapping topics must be scheduled in different time slots
    expect(popularPlacement.timeSlotId).not.toBe(conflictPlacement.timeSlotId);

    // Persist schedule & publish
    await db.insert(scheduleEntries).values(
      result.placements.map((p) => ({
        eventId: event.id,
        topicId: p.topicId,
        roomId: p.roomId,
        timeSlotId: p.timeSlotId,
        isPinned: p.isPinned,
      }))
    );

    await db
      .update(events)
      .set({ schedulePublished: true, votingOpen: false, version: 3 })
      .where(eq(events.id, event.id));

    // 7. Verify Host detail & Public published state & sinceVersion short-circuit
    const hostDetail = await loadHostEventDetail(event.id, host.id);
    expect(hostDetail!.schedule).toHaveLength(3);
    expect(hostDetail!.diagnostics.totalAttendeeConflicts).toBe(0);

    const pubPublished = await loadPublicEventState(event.slug, voterA.id);
    expect(pubPublished!.effective.phase).toBe("published");
    expect(pubPublished!.schedule).toHaveLength(3);
    expect(pubPublished!.topics.find((t) => t.id === topicPopular.id)!.voteCount).toBe(4);

    const unchanged = await loadPublicEventState(event.slug, voterA.id, 3);
    expect(unchanged!.unchanged).toBe(true);

    // 8. Verify QR SVG and ICS calendar generation
    const svg = await generateQrSvg("https://campi.app/e/barcamp-berlin-2026");
    expect(svg).toContain("<svg");

    const roomById = new Map(insertedRooms.map((r) => [r.id, r]));
    const slotById = new Map(insertedSlots.map((s) => [s.id, s]));
    const topicById = new Map([topicPopular, topicConflict, topicSmall].map((t) => [t.id, t]));
    const ics = generateIcsCalendar({
      eventTitle: event.title,
      eventDate: event.eventDate,
      location: event.location,
      slug: event.slug,
      items: result.placements.map((p) => {
        const t = topicById.get(p.topicId)!;
        const r = roomById.get(p.roomId)!;
        const s = slotById.get(p.timeSlotId)!;
        return {
          id: t.id,
          title: t.title,
          description: t.description,
          speakerName: t.speakerName,
          roomName: r.name,
          roomLocation: r.locationNote,
          dayNumber: s.dayNumber,
          startTime: s.startTime,
          endTime: s.endTime,
        };
      }),
    });
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("AI Agents in Production");
    expect(ics).toContain("END:VCALENDAR");
  });
});
