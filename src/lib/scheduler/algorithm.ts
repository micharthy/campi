import type { ScheduleDiagnosticsDTO } from "@/lib/api-types";

export interface SchedulerRoom {
  id: string;
  name: string;
  capacity: number;
  tags: string[];
}

export interface SchedulerSlot {
  id: string;
  dayNumber: number;
  startTime: string;
  endTime: string;
  isBreak: boolean;
  sortOrder: number;
}

export interface SchedulerTopic {
  id: string;
  title: string;
  speakerKey: string;
  voteCount: number;
  voterIds: string[];
  /** Voter who submitted the topic; counted as busy while it runs. */
  presenterId?: string | null;
  requiredRoomTags: string[];
}

export interface SchedulerPinnedEntry {
  topicId: string;
  roomId: string;
  timeSlotId: string;
}

export interface SchedulerInput {
  rooms: SchedulerRoom[];
  slots: SchedulerSlot[];
  topics: SchedulerTopic[];
  pinned?: SchedulerPinnedEntry[];
}

export interface SchedulerPlacement {
  topicId: string;
  roomId: string;
  timeSlotId: string;
  isPinned: boolean;
}

export interface SchedulerResult {
  placements: SchedulerPlacement[];
  unscheduledTopicIds: string[];
  diagnostics: ScheduleDiagnosticsDTO;
}

const OVERFLOW_WEIGHT = 12;
const CONFLICT_WEIGHT = 10;
const WASTE_WEIGHT = 0.15;
const TAG_PENALTY_WEIGHT = 4;
const EPSILON = 1e-9;

// Simulated annealing: search length and start/end temperature (in cost units)
const SEARCH_STEPS = 30_000;
const START_TEMPERATURE = 60;
const END_TEMPERATURE = 0.3;

function normalizeKey(value: string): string {
  return value.trim().toLowerCase();
}

/** Everyone who needs to be in the room: unique voters plus the presenter. */
function getAttendeeIds(topic: SchedulerTopic): Set<string> {
  const ids = new Set(topic.voterIds);
  if (topic.presenterId) ids.add(topic.presenterId);
  ids.delete("");
  return ids;
}

/** Small seeded PRNG (mulberry32) so the same votes always give the same schedule. */
function createRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildOverlapMatrix(topics: SchedulerTopic[]): Int32Array {
  const n = topics.length;
  const matrix = new Int32Array(n * n);
  const voterToTopics = new Map<string, number[]>();

  for (let i = 0; i < n; i++) {
    for (const attendeeId of getAttendeeIds(topics[i])) {
      let list = voterToTopics.get(attendeeId);
      if (!list) {
        list = [];
        voterToTopics.set(attendeeId, list);
      }
      list.push(i);
    }
  }

  for (const list of voterToTopics.values()) {
    const len = list.length;
    for (let a = 0; a < len; a++) {
      const idxA = list[a];
      const rowA = idxA * n;
      for (let b = a + 1; b < len; b++) {
        const idxB = list[b];
        matrix[rowA + idxB] += 1;
        matrix[idxB * n + idxA] += 1;
      }
    }
  }

  return matrix;
}

export function evaluateScheduleDiagnostics(
  input: SchedulerInput,
  placements: SchedulerPlacement[]
): ScheduleDiagnosticsDTO {
  const topicIndexById = new Map<string, number>();
  for (let i = 0; i < input.topics.length; i++) {
    topicIndexById.set(input.topics[i].id, i);
  }
  const roomById = new Map<string, SchedulerRoom>();
  for (const room of input.rooms) {
    roomById.set(room.id, room);
  }

  const n = input.topics.length;
  const overlapMatrix = buildOverlapMatrix(input.topics);

  const slotConflicts: Record<string, number> = {};
  for (const slot of input.slots) {
    if (!slot.isBreak) {
      slotConflicts[slot.id] = 0;
    }
  }

  const placedTopicIds = new Set<string>();
  const placementsBySlot = new Map<string, number[]>();
  const capacityWarnings: ScheduleDiagnosticsDTO["capacityWarnings"] = [];

  for (const placement of placements) {
    const topicIdx = topicIndexById.get(placement.topicId);
    if (topicIdx === undefined) continue;

    placedTopicIds.add(placement.topicId);

    const topic = input.topics[topicIdx];
    const room = roomById.get(placement.roomId);
    if (room && topic.voteCount > room.capacity) {
      capacityWarnings.push({
        topicId: topic.id,
        topicTitle: topic.title,
        roomId: room.id,
        roomName: room.name,
        voteCount: topic.voteCount,
        roomCapacity: room.capacity,
      });
    }

    let list = placementsBySlot.get(placement.timeSlotId);
    if (!list) {
      list = [];
      placementsBySlot.set(placement.timeSlotId, list);
    }
    list.push(topicIdx);
  }

  let totalAttendeeConflicts = 0;
  let speakerConflicts = 0;

  for (const [slotId, topicIndices] of placementsBySlot.entries()) {
    let slotOverlap = 0;
    for (let a = 0; a < topicIndices.length; a++) {
      const idxA = topicIndices[a];
      const speakerA = normalizeKey(input.topics[idxA].speakerKey);
      for (let b = a + 1; b < topicIndices.length; b++) {
        const idxB = topicIndices[b];
        slotOverlap += overlapMatrix[idxA * n + idxB];

        const speakerB = normalizeKey(input.topics[idxB].speakerKey);
        if (speakerA && speakerA === speakerB) {
          speakerConflicts += 1;
        }
      }
    }
    slotConflicts[slotId] = slotOverlap;
    totalAttendeeConflicts += slotOverlap;
  }

  // An attendee is clash-free when their sessions fill as many slots as possible.
  // Wanting more sessions than there are slots does not count against the schedule.
  const slotCount = Object.keys(slotConflicts).length;
  const attendance = new Map<string, { sessions: number; slots: Set<string> }>();
  for (const [slotId, topicIndices] of placementsBySlot.entries()) {
    for (const topicIdx of topicIndices) {
      for (const attendeeId of getAttendeeIds(input.topics[topicIdx])) {
        let entry = attendance.get(attendeeId);
        if (!entry) {
          entry = { sessions: 0, slots: new Set() };
          attendance.set(attendeeId, entry);
        }
        entry.sessions += 1;
        entry.slots.add(slotId);
      }
    }
  }
  let clashFreeAttendeeCount = 0;
  for (const { sessions, slots } of attendance.values()) {
    if (slots.size >= Math.min(sessions, slotCount)) clashFreeAttendeeCount += 1;
  }

  let unscheduledCount = 0;
  for (const topic of input.topics) {
    if (!placedTopicIds.has(topic.id)) {
      unscheduledCount += 1;
    }
  }

  return {
    placedCount: placedTopicIds.size,
    unscheduledCount,
    totalAttendeeConflicts,
    attendeeCount: attendance.size,
    clashFreeAttendeeCount,
    speakerConflicts,
    capacityWarnings,
    slotConflicts,
  };
}

export function generateSchedule(input: SchedulerInput): SchedulerResult {
  const activeSlots = input.slots
    .filter((slot) => !slot.isBreak)
    .slice()
    .sort((a, b) => {
      if (a.dayNumber !== b.dayNumber) return a.dayNumber - b.dayNumber;
      if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
      if (a.startTime !== b.startTime) {
        return a.startTime.localeCompare(b.startTime);
      }
      return a.id.localeCompare(b.id);
    });

  const rooms = input.rooms
    .slice()
    .sort((a, b) => {
      if (b.capacity !== a.capacity) return b.capacity - a.capacity;
      return a.id.localeCompare(b.id);
    });

  const topics = input.topics;
  const numTopics = topics.length;
  const numSlots = activeSlots.length;
  const numRooms = rooms.length;

  if (numTopics === 0 || numSlots === 0 || numRooms === 0) {
    const emptyPlacements: SchedulerPlacement[] = [];
    return {
      placements: emptyPlacements,
      unscheduledTopicIds: topics.map((t) => t.id),
      diagnostics: evaluateScheduleDiagnostics(input, emptyPlacements),
    };
  }

  const slotIndexById = new Map<string, number>();
  for (let s = 0; s < numSlots; s++) {
    slotIndexById.set(activeSlots[s].id, s);
  }

  const roomIndexById = new Map<string, number>();
  for (let r = 0; r < numRooms; r++) {
    roomIndexById.set(rooms[r].id, r);
  }

  const topicIndexById = new Map<string, number>();
  for (let t = 0; t < numTopics; t++) {
    topicIndexById.set(topics[t].id, t);
  }

  // Precompute normalized speaker keys & room tag sets
  const speakerKeys = topics.map((t) => normalizeKey(t.speakerKey));
  const roomTagSets = rooms.map(
    (room) => new Set(room.tags.map((tag) => normalizeKey(tag)).filter(Boolean))
  );

  // Precompute pairwise voter overlap matrix
  const overlapMatrix = buildOverlapMatrix(topics);

  // Precompute base cost per (topic, room): overflow + waste + tagPenalty
  const baseCost = new Float64Array(numTopics * numRooms);
  for (let t = 0; t < numTopics; t++) {
    const topic = topics[t];
    const reqTags = topic.requiredRoomTags
      .map((tag) => normalizeKey(tag))
      .filter(Boolean);
    for (let r = 0; r < numRooms; r++) {
      const room = rooms[r];
      const overflow =
        Math.max(0, topic.voteCount - room.capacity) * OVERFLOW_WEIGHT;
      const waste = Math.max(0, room.capacity - topic.voteCount) * WASTE_WEIGHT;
      let unmatchedTags = 0;
      const rTags = roomTagSets[r];
      for (const req of reqTags) {
        if (!rTags.has(req)) unmatchedTags += 1;
      }
      const tagPenalty = unmatchedTags * TAG_PENALTY_WEIGHT;
      baseCost[t * numRooms + r] = overflow + waste + tagPenalty;
    }
  }

  // Grid state: grid[s * numRooms + r] = topicIdx or -1
  const grid = new Int32Array(numSlots * numRooms).fill(-1);
  const pinnedCell = new Uint8Array(numSlots * numRooms);
  const placedTopic = new Uint8Array(numTopics);
  const slotSpeakers: Array<Map<string, number>> = Array.from(
    { length: numSlots },
    () => new Map<string, number>()
  );

  const addSpeakerToSlot = (slotIdx: number, topicIdx: number) => {
    const key = speakerKeys[topicIdx];
    if (!key) return;
    const map = slotSpeakers[slotIdx];
    map.set(key, (map.get(key) ?? 0) + 1);
  };

  const removeSpeakerFromSlot = (slotIdx: number, topicIdx: number) => {
    const key = speakerKeys[topicIdx];
    if (!key) return;
    const map = slotSpeakers[slotIdx];
    const next = (map.get(key) ?? 0) - 1;
    if (next <= 0) {
      map.delete(key);
    } else {
      map.set(key, next);
    }
  };

  const overlapWithSlot = (topicIdx: number, slotIdx: number): number => {
    let sum = 0;
    const rowOffset = topicIdx * numTopics;
    const slotBase = slotIdx * numRooms;
    for (let r = 0; r < numRooms; r++) {
      const other = grid[slotBase + r];
      if (other !== -1) {
        sum += overlapMatrix[rowOffset + other];
      }
    }
    return sum;
  };

  // Step 1: Lock valid pinned entries first
  if (input.pinned && input.pinned.length > 0) {
    for (const pin of input.pinned) {
      const tIdx = topicIndexById.get(pin.topicId);
      const rIdx = roomIndexById.get(pin.roomId);
      const sIdx = slotIndexById.get(pin.timeSlotId);
      if (tIdx === undefined || rIdx === undefined || sIdx === undefined) {
        continue;
      }
      const cellIdx = sIdx * numRooms + rIdx;
      if (placedTopic[tIdx] || grid[cellIdx] !== -1) {
        continue;
      }
      grid[cellIdx] = tIdx;
      pinnedCell[cellIdx] = 1;
      placedTopic[tIdx] = 1;
      addSpeakerToSlot(sIdx, tIdx);
    }
  }

  // Step 3: Sort remaining topics by voteCount DESC, title ASC, id ASC
  const remainingTopicIndices: number[] = [];
  for (let t = 0; t < numTopics; t++) {
    if (!placedTopic[t]) {
      remainingTopicIndices.push(t);
    }
  }
  remainingTopicIndices.sort((a, b) => {
    const diff = topics[b].voteCount - topics[a].voteCount;
    if (diff !== 0) return diff;
    const titleCmp = topics[a].title.localeCompare(topics[b].title);
    if (titleCmp !== 0) return titleCmp;
    return topics[a].id.localeCompare(topics[b].id);
  });

  // Greedy placement
  const unscheduledTopicIds: string[] = [];
  for (const tIdx of remainingTopicIndices) {
    const speaker = speakerKeys[tIdx];
    let bestCost = Number.POSITIVE_INFINITY;
    let bestSlot = -1;
    let bestRoom = -1;

    for (let s = 0; s < numSlots; s++) {
      if (speaker && (slotSpeakers[s].get(speaker) ?? 0) > 0) {
        continue;
      }
      const conflictCost = overlapWithSlot(tIdx, s) * CONFLICT_WEIGHT;
      const slotBase = s * numRooms;
      for (let r = 0; r < numRooms; r++) {
        if (grid[slotBase + r] !== -1) continue;
        const cost = baseCost[tIdx * numRooms + r] + conflictCost;
        if (cost < bestCost - EPSILON) {
          bestCost = cost;
          bestSlot = s;
          bestRoom = r;
        }
      }
    }

    if (bestSlot !== -1 && bestRoom !== -1) {
      grid[bestSlot * numRooms + bestRoom] = tIdx;
      placedTopic[tIdx] = 1;
      addSpeakerToSlot(bestSlot, tIdx);
    } else {
      unscheduledTopicIds.push(topics[tIdx].id);
    }
  }

  // Step 4: Improve by simulated annealing. Randomly swap cells, keeping the best
  // grid found. The goal is per attendee: each avoidable missed session costs more
  // than that person's previous one, so nobody ends up with a terrible day.
  const sessionCounts = new Map<string, number>();
  for (const tIdx of grid) {
    if (tIdx === -1) continue;
    for (const id of getAttendeeIds(topics[tIdx])) {
      sessionCounts.set(id, (sessionCounts.get(id) ?? 0) + 1);
    }
  }
  // Only attendees with 2+ placed sessions can ever have a clash
  const attendeeIndexById = new Map<string, number>();
  const avoidableMisses: number[] = [];
  for (const [id, sessions] of sessionCounts) {
    if (sessions < 2) continue;
    attendeeIndexById.set(id, avoidableMisses.length);
    avoidableMisses.push(Math.min(sessions, numSlots));
  }
  const topicAttendees = topics.map((topic) =>
    [...getAttendeeIds(topic)]
      .map((id) => attendeeIndexById.get(id))
      .filter((idx) => idx !== undefined)
  );
  // sessionsInSlot[attendee * numSlots + slot]
  const sessionsInSlot = new Uint16Array(avoidableMisses.length * numSlots);

  // Both return the change in clash cost, where n misses cost 1 + 2 + ... + n
  const addAttendees = (tIdx: number, slotIdx: number): number => {
    if (tIdx === -1) return 0;
    let delta = 0;
    for (const a of topicAttendees[tIdx]) {
      if (sessionsInSlot[a * numSlots + slotIdx]++ === 0) {
        delta -= avoidableMisses[a]--;
      }
    }
    return delta * CONFLICT_WEIGHT;
  };
  const removeAttendees = (tIdx: number, slotIdx: number): number => {
    if (tIdx === -1) return 0;
    let delta = 0;
    for (const a of topicAttendees[tIdx]) {
      if (--sessionsInSlot[a * numSlots + slotIdx] === 0) {
        delta += ++avoidableMisses[a];
      }
    }
    return delta * CONFLICT_WEIGHT;
  };

  const roomCost = (tIdx: number, roomIdx: number): number =>
    tIdx === -1 ? 0 : baseCost[tIdx * numRooms + roomIdx];

  // Would moving tIdx into slotIdx (replacing otherIdx) double-book its speaker?
  const doubleBooks = (tIdx: number, slotIdx: number, otherIdx: number): boolean => {
    const speaker = tIdx === -1 ? "" : speakerKeys[tIdx];
    if (!speaker) return false;
    const leaving = otherIdx !== -1 && speakerKeys[otherIdx] === speaker ? 1 : 0;
    return (slotSpeakers[slotIdx].get(speaker) ?? 0) - leaving > 0;
  };

  const movableCells: number[] = [];
  for (let cell = 0; cell < grid.length; cell++) {
    if (grid[cell] !== -1) addAttendees(grid[cell], Math.floor(cell / numRooms));
    if (!pinnedCell[cell]) movableCells.push(cell);
  }

  const random = createRandom(1);
  const cooling = END_TEMPERATURE / START_TEMPERATURE;
  let bestGrid = grid.slice();
  let cost = 0; // relative to the greedy schedule
  let bestCost = 0;

  for (let step = 0; step < SEARCH_STEPS; step++) {
    const cellA = movableCells[Math.floor(random() * movableCells.length)];
    const cellB = movableCells[Math.floor(random() * movableCells.length)];
    if (cellA === cellB) continue;
    const tA = grid[cellA];
    const tB = grid[cellB];
    if (tA === -1 && tB === -1) continue;

    const sA = Math.floor(cellA / numRooms);
    const sB = Math.floor(cellB / numRooms);
    const rA = cellA % numRooms;
    const rB = cellB % numRooms;
    const changesSlot = sA !== sB;
    if (changesSlot && (doubleBooks(tA, sB, tB) || doubleBooks(tB, sA, tA))) {
      continue;
    }

    let delta =
      roomCost(tA, rB) + roomCost(tB, rA) - roomCost(tA, rA) - roomCost(tB, rB);
    if (changesSlot) {
      delta += removeAttendees(tA, sA) + removeAttendees(tB, sB);
      delta += addAttendees(tA, sB) + addAttendees(tB, sA);
    }

    const temperature = START_TEMPERATURE * cooling ** (step / SEARCH_STEPS);
    if (delta <= 0 || random() < Math.exp(-delta / temperature)) {
      grid[cellA] = tB;
      grid[cellB] = tA;
      if (changesSlot) {
        if (tA !== -1) {
          removeSpeakerFromSlot(sA, tA);
          addSpeakerToSlot(sB, tA);
        }
        if (tB !== -1) {
          removeSpeakerFromSlot(sB, tB);
          addSpeakerToSlot(sA, tB);
        }
      }
      cost += delta;
      if (cost < bestCost - EPSILON) {
        bestCost = cost;
        bestGrid = grid.slice();
      }
    } else if (changesSlot) {
      removeAttendees(tA, sB);
      removeAttendees(tB, sA);
      addAttendees(tA, sA);
      addAttendees(tB, sB);
    }
  }

  // Step 5: Within each slot, give popular sessions the larger rooms (rooms are
  // sorted largest first) whenever the swap costs nothing.
  for (let s = 0; s < numSlots; s++) {
    for (let rA = 0; rA < numRooms; rA++) {
      for (let rB = rA + 1; rB < numRooms; rB++) {
        const cellA = s * numRooms + rA;
        const cellB = s * numRooms + rB;
        const tA = bestGrid[cellA];
        const tB = bestGrid[cellB];
        if (tA === -1 || tB === -1 || pinnedCell[cellA] || pinnedCell[cellB]) continue;
        if (topics[tA].voteCount >= topics[tB].voteCount) continue;
        const delta =
          roomCost(tA, rB) + roomCost(tB, rA) - roomCost(tA, rA) - roomCost(tB, rB);
        if (delta > EPSILON) continue;
        bestGrid[cellA] = tB;
        bestGrid[cellB] = tA;
      }
    }
  }

  // Build final placements in deterministic slot/room order
  const placements: SchedulerPlacement[] = [];
  for (let s = 0; s < numSlots; s++) {
    for (let r = 0; r < numRooms; r++) {
      const cellIdx = s * numRooms + r;
      const tIdx = bestGrid[cellIdx];
      if (tIdx === -1) continue;
      placements.push({
        topicId: topics[tIdx].id,
        roomId: rooms[r].id,
        timeSlotId: activeSlots[s].id,
        isPinned: pinnedCell[cellIdx] === 1,
      });
    }
  }

  const diagnostics = evaluateScheduleDiagnostics(input, placements);

  return {
    placements,
    unscheduledTopicIds,
    diagnostics,
  };
}
