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

function normalizeKey(value: string): string {
  return value.trim().toLowerCase();
}

function buildOverlapMatrix(topics: SchedulerTopic[]): Int32Array {
  const n = topics.length;
  const matrix = new Int32Array(n * n);
  const voterToTopics = new Map<string, number[]>();

  for (let i = 0; i < n; i++) {
    const seen = new Set<string>();
    for (const rawVoterId of topics[i].voterIds) {
      if (!rawVoterId || seen.has(rawVoterId)) continue;
      seen.add(rawVoterId);
      let list = voterToTopics.get(rawVoterId);
      if (!list) {
        list = [];
        voterToTopics.set(rawVoterId, list);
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

  const overlapWithSlot = (
    topicIdx: number,
    slotIdx: number,
    excludeTopicIdx = -1
  ): number => {
    let sum = 0;
    const rowOffset = topicIdx * numTopics;
    const slotBase = slotIdx * numRooms;
    for (let r = 0; r < numRooms; r++) {
      const other = grid[slotBase + r];
      if (other !== -1 && other !== excludeTopicIdx) {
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

  // Step 4: Deterministic 2-opt local search (up to 6 passes)
  const totalCells = numSlots * numRooms;
  for (let pass = 0; pass < 6; pass++) {
    let improved = false;

    // 4a. Try moving each unpinned placed topic to an empty cell
    for (let cellA = 0; cellA < totalCells; cellA++) {
      const tA = grid[cellA];
      if (tA === -1 || pinnedCell[cellA]) continue;

      const sA = Math.floor(cellA / numRooms);
      const rA = cellA % numRooms;
      const speakerA = speakerKeys[tA];
      const currentCost =
        baseCost[tA * numRooms + rA] +
        overlapWithSlot(tA, sA, tA) * CONFLICT_WEIGHT;

      let bestTargetCell = -1;
      let bestTargetCost = currentCost;

      for (let cellB = 0; cellB < totalCells; cellB++) {
        if (grid[cellB] !== -1) continue;
        const sB = Math.floor(cellB / numRooms);
        const rB = cellB % numRooms;

        if (sB !== sA && speakerA && (slotSpeakers[sB].get(speakerA) ?? 0) > 0) {
          continue;
        }

        const candidateCost =
          baseCost[tA * numRooms + rB] +
          overlapWithSlot(tA, sB, tA) * CONFLICT_WEIGHT;

        if (candidateCost < bestTargetCost - EPSILON) {
          bestTargetCost = candidateCost;
          bestTargetCell = cellB;
        }
      }

      if (bestTargetCell !== -1) {
        const sB = Math.floor(bestTargetCell / numRooms);
        grid[cellA] = -1;
        grid[bestTargetCell] = tA;
        if (sB !== sA) {
          removeSpeakerFromSlot(sA, tA);
          addSpeakerToSlot(sB, tA);
        }
        improved = true;
      }
    }

    // 4b. Try pairwise swaps of unpinned placed topics
    for (let cellA = 0; cellA < totalCells; cellA++) {
      const tA = grid[cellA];
      if (tA === -1 || pinnedCell[cellA]) continue;

      const sA = Math.floor(cellA / numRooms);
      const rA = cellA % numRooms;
      const speakerA = speakerKeys[tA];

      for (let cellB = cellA + 1; cellB < totalCells; cellB++) {
        const tB = grid[cellB];
        if (tB === -1 || pinnedCell[cellB]) continue;

        const sB = Math.floor(cellB / numRooms);
        const rB = cellB % numRooms;
        const speakerB = speakerKeys[tB];

        if (sA === sB) {
          const oldCost =
            baseCost[tA * numRooms + rA] + baseCost[tB * numRooms + rB];
          const newCost =
            baseCost[tA * numRooms + rB] + baseCost[tB * numRooms + rA];
          if (newCost < oldCost - EPSILON) {
            grid[cellA] = tB;
            grid[cellB] = tA;
            improved = true;
            // Refresh tA/speakerA for outer loop since cellA now holds tB
            break;
          }
        } else {
          // Check speaker non-overlap after swap
          if (speakerA) {
            const countInB =
              (slotSpeakers[sB].get(speakerA) ?? 0) -
              (speakerB === speakerA ? 1 : 0);
            if (countInB > 0) continue;
          }
          if (speakerB) {
            const countInA =
              (slotSpeakers[sA].get(speakerB) ?? 0) -
              (speakerA === speakerB ? 1 : 0);
            if (countInA > 0) continue;
          }

          const oldCost =
            baseCost[tA * numRooms + rA] +
            baseCost[tB * numRooms + rB] +
            (overlapWithSlot(tA, sA, tA) + overlapWithSlot(tB, sB, tB)) *
              CONFLICT_WEIGHT;

          const newCost =
            baseCost[tA * numRooms + rB] +
            baseCost[tB * numRooms + rA] +
            (overlapWithSlot(tA, sB, tB) + overlapWithSlot(tB, sA, tA)) *
              CONFLICT_WEIGHT;

          if (newCost < oldCost - EPSILON) {
            grid[cellA] = tB;
            grid[cellB] = tA;
            removeSpeakerFromSlot(sA, tA);
            removeSpeakerFromSlot(sB, tB);
            addSpeakerToSlot(sA, tB);
            addSpeakerToSlot(sB, tA);
            improved = true;
            break;
          }
        }
      }
    }

    if (!improved) break;
  }

  // Build final placements in deterministic slot/room order
  const placements: SchedulerPlacement[] = [];
  for (let s = 0; s < numSlots; s++) {
    for (let r = 0; r < numRooms; r++) {
      const cellIdx = s * numRooms + r;
      const tIdx = grid[cellIdx];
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
