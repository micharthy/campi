import { describe, expect, it } from "vitest";
import {
  evaluateScheduleDiagnostics,
  generateSchedule,
  type SchedulerInput,
  type SchedulerRoom,
  type SchedulerSlot,
  type SchedulerTopic,
} from "@/lib/scheduler/algorithm";

function makeRooms(): SchedulerRoom[] {
  return [
    { id: "room-small", name: "Breakout", capacity: 15, tags: ["Whiteboard"] },
    { id: "room-large", name: "Main Hall", capacity: 80, tags: ["Projector", "Audio"] },
    { id: "room-med", name: "Workshop", capacity: 35, tags: ["Projector", "Whiteboard"] },
  ];
}

function makeSlots(): SchedulerSlot[] {
  return [
    { id: "break-open", dayNumber: 1, startTime: "09:00", endTime: "09:30", isBreak: true, sortOrder: 0 },
    { id: "slot-1", dayNumber: 1, startTime: "10:00", endTime: "10:45", isBreak: false, sortOrder: 1 },
    { id: "slot-2", dayNumber: 1, startTime: "11:00", endTime: "11:45", isBreak: false, sortOrder: 2 },
    { id: "break-lunch", dayNumber: 1, startTime: "12:00", endTime: "13:00", isBreak: true, sortOrder: 3 },
    { id: "slot-3", dayNumber: 1, startTime: "13:00", endTime: "13:45", isBreak: false, sortOrder: 4 },
  ];
}

describe("generateSchedule", () => {
  it("places highest-voted topics in largest rooms and skips break slots", () => {
    const rooms = makeRooms();
    const slots: SchedulerSlot[] = [
      { id: "break-1", dayNumber: 1, startTime: "09:00", endTime: "09:30", isBreak: true, sortOrder: 0 },
      { id: "slot-1", dayNumber: 1, startTime: "10:00", endTime: "10:45", isBreak: false, sortOrder: 1 },
    ];
    const topics: SchedulerTopic[] = [
      { id: "t-low", title: "Niche Topic", speakerKey: "alice", voteCount: 10, voterIds: [], requiredRoomTags: [] },
      { id: "t-high", title: "Keynote Style", speakerKey: "bob", voteCount: 70, voterIds: [], requiredRoomTags: [] },
      { id: "t-mid", title: "Mid Topic", speakerKey: "carol", voteCount: 30, voterIds: [], requiredRoomTags: [] },
    ];

    const result = generateSchedule({ rooms, slots, topics });

    expect(result.unscheduledTopicIds).toHaveLength(0);
    expect(result.placements).toHaveLength(3);
    expect(result.placements.every((p) => p.timeSlotId === "slot-1")).toBe(true);

    const byTopic = new Map(result.placements.map((p) => [p.topicId, p]));
    expect(byTopic.get("t-high")?.roomId).toBe("room-large");
    expect(byTopic.get("t-mid")?.roomId).toBe("room-med");
    expect(byTopic.get("t-low")?.roomId).toBe("room-small");
    expect(result.diagnostics.capacityWarnings).toHaveLength(0);
  });

  it("separates topics with shared voters into different time slots to minimize conflicts", () => {
    const rooms: SchedulerRoom[] = [
      { id: "r1", name: "Room 1", capacity: 50, tags: [] },
      { id: "r2", name: "Room 2", capacity: 50, tags: [] },
    ];
    const slots: SchedulerSlot[] = [
      { id: "s1", dayNumber: 1, startTime: "10:00", endTime: "10:45", isBreak: false, sortOrder: 1 },
      { id: "s2", dayNumber: 1, startTime: "11:00", endTime: "11:45", isBreak: false, sortOrder: 2 },
    ];

    const sharedGroupA = Array.from({ length: 20 }, (_, i) => `voter-a-${i}`);
    const sharedGroupB = Array.from({ length: 20 }, (_, i) => `voter-b-${i}`);

    // t1 and t2 share 20 voters; t3 and t4 share 20 voters; no overlap between groups
    const topics: SchedulerTopic[] = [
      { id: "t1", title: "React Deep Dive", speakerKey: "sp1", voteCount: 20, voterIds: sharedGroupA, requiredRoomTags: [] },
      { id: "t2", title: "Next.js Internals", speakerKey: "sp2", voteCount: 20, voterIds: sharedGroupA, requiredRoomTags: [] },
      { id: "t3", title: "Rust Basics", speakerKey: "sp3", voteCount: 20, voterIds: sharedGroupB, requiredRoomTags: [] },
      { id: "t4", title: "Rust Async", speakerKey: "sp4", voteCount: 20, voterIds: sharedGroupB, requiredRoomTags: [] },
    ];

    const result = generateSchedule({ rooms, slots, topics });

    expect(result.unscheduledTopicIds).toHaveLength(0);
    expect(result.diagnostics.totalAttendeeConflicts).toBe(0);

    const byTopic = new Map(result.placements.map((p) => [p.topicId, p]));
    expect(byTopic.get("t1")?.timeSlotId).not.toBe(byTopic.get("t2")?.timeSlotId);
    expect(byTopic.get("t3")?.timeSlotId).not.toBe(byTopic.get("t4")?.timeSlotId);
  });

  it("prevents speaker double-booking in the same time slot", () => {
    const rooms: SchedulerRoom[] = [
      { id: "r1", name: "Room 1", capacity: 50, tags: [] },
      { id: "r2", name: "Room 2", capacity: 50, tags: [] },
    ];
    const slots: SchedulerSlot[] = [
      { id: "s1", dayNumber: 1, startTime: "10:00", endTime: "10:45", isBreak: false, sortOrder: 1 },
      { id: "s2", dayNumber: 1, startTime: "11:00", endTime: "11:45", isBreak: false, sortOrder: 2 },
      { id: "s3", dayNumber: 1, startTime: "13:00", endTime: "13:45", isBreak: false, sortOrder: 3 },
    ];
    const topics: SchedulerTopic[] = [
      { id: "t1", title: "Part 1", speakerKey: "Jane Doe", voteCount: 40, voterIds: [], requiredRoomTags: [] },
      { id: "t2", title: "Part 2", speakerKey: "jane doe ", voteCount: 35, voterIds: [], requiredRoomTags: [] },
      { id: "t3", title: "Part 3", speakerKey: "JANE DOE", voteCount: 30, voterIds: [], requiredRoomTags: [] },
    ];

    const result = generateSchedule({ rooms, slots, topics });

    expect(result.unscheduledTopicIds).toHaveLength(0);
    expect(result.diagnostics.speakerConflicts).toBe(0);

    const usedSlots = new Set(result.placements.map((p) => p.timeSlotId));
    expect(usedSlots.size).toBe(3);
  });

  it("preserves valid pinned entries and ignores invalid pinned entries", () => {
    const rooms = makeRooms();
    const slots = makeSlots();
    const topics: SchedulerTopic[] = [
      { id: "t1", title: "Pinned Small Talk", speakerKey: "s1", voteCount: 5, voterIds: [], requiredRoomTags: [] },
      { id: "t2", title: "Popular Talk", speakerKey: "s2", voteCount: 60, voterIds: [], requiredRoomTags: [] },
      { id: "t3", title: "Another Talk", speakerKey: "s3", voteCount: 25, voterIds: [], requiredRoomTags: [] },
    ];

    const result = generateSchedule({
      rooms,
      slots,
      topics,
      pinned: [
        { topicId: "t1", roomId: "room-large", timeSlotId: "slot-2" },
        // Invalid pins (break slot / missing room / missing topic) should be ignored
        { topicId: "t2", roomId: "room-large", timeSlotId: "break-open" },
        { topicId: "missing", roomId: "room-small", timeSlotId: "slot-1" },
      ],
    });

    const t1Placement = result.placements.find((p) => p.topicId === "t1");
    expect(t1Placement).toEqual({
      topicId: "t1",
      roomId: "room-large",
      timeSlotId: "slot-2",
      isPinned: true,
    });

    const t2Placement = result.placements.find((p) => p.topicId === "t2");
    expect(t2Placement?.isPinned).toBe(false);
    expect(t2Placement?.timeSlotId).not.toBe("break-open");
  });

  it("reports overflow topics in unscheduledTopicIds and computes capacity warnings", () => {
    const rooms: SchedulerRoom[] = [
      { id: "r1", name: "Tiny Room", capacity: 10, tags: [] },
    ];
    const slots: SchedulerSlot[] = [
      { id: "s1", dayNumber: 1, startTime: "10:00", endTime: "10:45", isBreak: false, sortOrder: 1 },
      { id: "s2", dayNumber: 1, startTime: "11:00", endTime: "11:45", isBreak: false, sortOrder: 2 },
    ];
    const topics: SchedulerTopic[] = [
      { id: "t1", title: "Top 1", speakerKey: "a", voteCount: 25, voterIds: [], requiredRoomTags: [] },
      { id: "t2", title: "Top 2", speakerKey: "b", voteCount: 15, voterIds: [], requiredRoomTags: [] },
      { id: "t3", title: "Overflow 1", speakerKey: "c", voteCount: 8, voterIds: [], requiredRoomTags: [] },
      { id: "t4", title: "Overflow 2", speakerKey: "d", voteCount: 3, voterIds: [], requiredRoomTags: [] },
    ];

    const result = generateSchedule({ rooms, slots, topics });

    expect(result.placements).toHaveLength(2);
    expect(result.unscheduledTopicIds).toEqual(["t3", "t4"]);
    expect(result.diagnostics.placedCount).toBe(2);
    expect(result.diagnostics.unscheduledCount).toBe(2);
    expect(result.diagnostics.capacityWarnings).toHaveLength(2);
  });

  it("evaluates diagnostics accurately for arbitrary placements", () => {
    const input: SchedulerInput = {
      rooms: [
        { id: "r1", name: "R1", capacity: 5, tags: [] },
        { id: "r2", name: "R2", capacity: 20, tags: [] },
      ],
      slots: [
        { id: "s1", dayNumber: 1, startTime: "10:00", endTime: "10:45", isBreak: false, sortOrder: 1 },
      ],
      topics: [
        { id: "t1", title: "A", speakerKey: "same", voteCount: 10, voterIds: ["v1", "v2", "v3"], requiredRoomTags: [] },
        { id: "t2", title: "B", speakerKey: "SAME", voteCount: 4, voterIds: ["v2", "v3", "v4"], requiredRoomTags: [] },
      ],
    };

    const diag = evaluateScheduleDiagnostics(input, [
      { topicId: "t1", roomId: "r1", timeSlotId: "s1", isPinned: false },
      { topicId: "t2", roomId: "r2", timeSlotId: "s1", isPinned: false },
    ]);

    expect(diag.placedCount).toBe(2);
    expect(diag.unscheduledCount).toBe(0);
    expect(diag.totalAttendeeConflicts).toBe(2); // v2 and v3
    expect(diag.slotConflicts["s1"]).toBe(2);
    expect(diag.speakerConflicts).toBe(1);
    expect(diag.capacityWarnings).toHaveLength(1);
    expect(diag.capacityWarnings[0].topicId).toBe("t1");
  });

  it("keeps a presenter's own slot free of sessions they voted for", () => {
    const rooms: SchedulerRoom[] = [
      { id: "r1", name: "R1", capacity: 20, tags: [] },
      { id: "r2", name: "R2", capacity: 20, tags: [] },
    ];
    const slots = makeSlots().filter((s) => s.id === "slot-1" || s.id === "slot-2");
    const topic = (id: string, voterIds: string[], presenterId: string | null): SchedulerTopic => ({
      id, title: id, speakerKey: id, voteCount: voterIds.length, voterIds, presenterId, requiredRoomTags: [],
    });
    // Ana presents t1 and wants t2; Ben presents t3 and wants t4
    const input: SchedulerInput = {
      rooms,
      slots,
      topics: [topic("t1", [], "ana"), topic("t2", ["ana"], null), topic("t3", [], "ben"), topic("t4", ["ben"], null)],
    };

    const result = generateSchedule(input);
    const slotOf = new Map(result.placements.map((p) => [p.topicId, p.timeSlotId]));
    expect(slotOf.get("t1")).not.toBe(slotOf.get("t2"));
    expect(slotOf.get("t3")).not.toBe(slotOf.get("t4"));
    expect(result.diagnostics.attendeeCount).toBe(2);
    expect(result.diagnostics.clashFreeAttendeeCount).toBe(2);
  });

  it("only counts clashes a different schedule could have avoided", () => {
    const voters: Record<string, string[]> = {
      t1: ["everything", "unlucky"],
      t2: ["everything", "unlucky"],
      t3: ["everything"],
    };
    const input: SchedulerInput = {
      rooms: makeRooms(),
      slots: makeSlots().filter((s) => s.id === "slot-1" || s.id === "slot-2"),
      topics: Object.entries(voters).map(([id, voterIds]) => ({
        id, title: id, speakerKey: id, voteCount: voterIds.length, voterIds, requiredRoomTags: [],
      })),
    };

    // "everything" wants 3 sessions in 2 slots, so one miss is unavoidable
    const diag = evaluateScheduleDiagnostics(input, [
      { topicId: "t1", roomId: "room-large", timeSlotId: "slot-1", isPinned: false },
      { topicId: "t2", roomId: "room-med", timeSlotId: "slot-1", isPinned: false },
      { topicId: "t3", roomId: "room-large", timeSlotId: "slot-2", isPinned: false },
    ]);
    expect(diag.attendeeCount).toBe(2);
    expect(diag.clashFreeAttendeeCount).toBe(1);
  });

  it("gives the larger room to the more popular session in every slot", () => {
    const topics: SchedulerTopic[] = [14, 12, 11, 9, 8, 6, 5, 3, 0].map((voteCount, i) => ({
      id: `t${i}`, title: `T${i}`, speakerKey: `s${i}`, voteCount, voterIds: [], requiredRoomTags: [],
    }));
    const result = generateSchedule({ rooms: makeRooms(), slots: makeSlots(), topics });
    const votes = new Map(topics.map((t) => [t.id, t.voteCount]));
    for (const slotId of ["slot-1", "slot-2", "slot-3"]) {
      const [large, med, small] = ["room-large", "room-med", "room-small"].map((roomId) =>
        votes.get(result.placements.find((p) => p.timeSlotId === slotId && p.roomId === roomId)!.topicId)!
      );
      expect(large).toBeGreaterThanOrEqual(med);
      expect(med).toBeGreaterThanOrEqual(small);
    }
  });

  it("gives the same schedule for the same votes", () => {
    const topics: SchedulerTopic[] = Array.from({ length: 9 }, (_, i) => ({
      id: `t${i}`, title: `T${i}`, speakerKey: `s${i}`, voteCount: 4, requiredRoomTags: [],
      voterIds: [0, 1, 2, 3].map((k) => `v${(i * 3 + k * 5) % 11}`),
    }));
    const input: SchedulerInput = { rooms: makeRooms(), slots: makeSlots(), topics };
    expect(generateSchedule(input)).toEqual(generateSchedule(input));
  });

  it("runs in under 100ms for 60 topics x 6 rooms x 8 slots", () => {
    const rooms: SchedulerRoom[] = Array.from({ length: 6 }, (_, i) => ({
      id: `room-${i}`,
      name: `Room ${i + 1}`,
      capacity: 20 + i * 15,
      tags: i % 2 === 0 ? ["Projector", "Audio"] : ["Whiteboard"],
    }));

    const slots: SchedulerSlot[] = Array.from({ length: 8 }, (_, i) => ({
      id: `slot-${i}`,
      dayNumber: i < 4 ? 1 : 2,
      startTime: `${10 + (i % 4)}:00`,
      endTime: `${10 + (i % 4)}:45`,
      isBreak: false,
      sortOrder: i,
    }));

    // Deterministic synthetic voter distribution (150 voters, ~5 votes each)
    const voterLists: string[][] = Array.from({ length: 60 }, () => []);
    for (let v = 0; v < 150; v++) {
      for (let k = 0; k < 5; k++) {
        const topicIdx = (v * 7 + k * 13) % 60;
        voterLists[topicIdx].push(`voter-${v}`);
      }
    }

    const topics: SchedulerTopic[] = Array.from({ length: 60 }, (_, i) => ({
      id: `topic-${i}`,
      title: `Session Topic ${i + 1}`,
      speakerKey: `speaker-${i % 40}`,
      voteCount: voterLists[i].length + (60 - i),
      voterIds: voterLists[i],
      requiredRoomTags: i % 5 === 0 ? ["Projector"] : [],
    }));

    const start = performance.now();
    const result = generateSchedule({ rooms, slots, topics });
    const elapsedMs = performance.now() - start;

    expect(elapsedMs).toBeLessThan(100);
    expect(result.placements).toHaveLength(48); // 6 rooms x 8 slots
    expect(result.unscheduledTopicIds).toHaveLength(12);
    expect(result.diagnostics.speakerConflicts).toBe(0);
  });
});
