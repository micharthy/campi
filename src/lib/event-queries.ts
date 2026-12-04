import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  eventCohosts,
  events,
  rooms,
  scheduleEntries,
  sessionFeedback,
  timeSlots,
  topics,
  users,
  voters,
  votes,
} from "@/db/schema";
import type {
  EventCohostDTO,
  EventFeedbackSummaryDTO,
  HostEventDetailDTO,
  HostEventSummaryDTO,
  PublicEventStateDTO,
  RoomDTO,
  ScheduleEntryDTO,
  TimeSlotDTO,
  TopicDTO,
  TopicFeedbackSummaryDTO,
} from "@/lib/api-types";
import { computeEventEffectiveState } from "@/lib/event-state";
import { isProHostEmail } from "@/lib/pro";
import {
  evaluateScheduleDiagnostics,
  type SchedulerInput,
  type SchedulerPlacement,
} from "@/lib/scheduler/algorithm";
import { parseEventSettings } from "@/lib/settings";

export async function bumpEventVersion(eventId: string): Promise<void> {
  const db = await getDb();
  await db
    .update(events)
    .set({
      version: sql`${events.version} + 1`,
      updatedAt: new Date(),
    })
    .where(eq(events.id, eventId));
}

export async function loadHostEventSummaries(
  hostId: string,
  hostEmail?: string
): Promise<HostEventSummaryDTO[]> {
  const db = await getDb();
  const normalizedEmail = hostEmail?.trim().toLowerCase() || null;

  const [ownedRows, cohostJoinRows] = await Promise.all([
    db
      .select()
      .from(events)
      .where(eq(events.hostId, hostId))
      .orderBy(desc(events.updatedAt)),
    normalizedEmail
      ? db
          .select({ event: events })
          .from(eventCohosts)
          .innerJoin(events, eq(eventCohosts.eventId, events.id))
          .where(eq(eventCohosts.email, normalizedEmail))
      : Promise.resolve([]),
  ]);

  const byId = new Map<string, typeof events.$inferSelect>();
  for (const ev of ownedRows) {
    byId.set(ev.id, ev);
  }
  for (const row of cohostJoinRows) {
    if (!byId.has(row.event.id)) {
      byId.set(row.event.id, row.event);
    }
  }

  const eventRows = Array.from(byId.values()).sort(
    (a, b) => b.updatedAt.getTime() - a.updatedAt.getTime()
  );

  if (eventRows.length === 0) {
    return [];
  }

  const eventIds = eventRows.map((e) => e.id);
  const [topicRows, voteRows] = await Promise.all([
    db
      .select({ eventId: topics.eventId, status: topics.status })
      .from(topics)
      .where(inArray(topics.eventId, eventIds)),
    db
      .select({ eventId: votes.eventId })
      .from(votes)
      .where(inArray(votes.eventId, eventIds)),
  ]);

  const topicStats = new Map<string, { total: number; pending: number }>();
  for (const row of topicRows) {
    const entry = topicStats.get(row.eventId) ?? { total: 0, pending: 0 };
    entry.total += 1;
    if (row.status === "pending") {
      entry.pending += 1;
    }
    topicStats.set(row.eventId, entry);
  }

  const voteCounts = new Map<string, number>();
  for (const row of voteRows) {
    voteCounts.set(row.eventId, (voteCounts.get(row.eventId) ?? 0) + 1);
  }

  const now = new Date();
  return eventRows.map((ev) => {
    const settings = parseEventSettings(ev.settings);
    const effective = computeEventEffectiveState(
      {
        settings,
        submissionsOpen: ev.submissionsOpen,
        submissionsCloseAt: ev.submissionsCloseAt,
        votingOpen: ev.votingOpen,
        votingClosesAt: ev.votingClosesAt,
        schedulePublished: ev.schedulePublished,
      },
      now
    );
    const tStats = topicStats.get(ev.id) ?? { total: 0, pending: 0 };
    return {
      id: ev.id,
      slug: ev.slug,
      title: ev.title,
      location: ev.location,
      eventDate: ev.eventDate,
      phase: effective.phase,
      role: ev.hostId === hostId ? ("owner" as const) : ("cohost" as const),
      schedulePublished: ev.schedulePublished,
      topicCount: tStats.total,
      pendingCount: tStats.pending,
      voteCount: voteCounts.get(ev.id) ?? 0,
      updatedAt: ev.updatedAt.toISOString(),
    };
  });
}

export async function loadHostEventDetail(
  eventId: string,
  hostId: string,
  hostEmail?: string
): Promise<HostEventDetailDTO | null> {
  const db = await getDb();
  const [event] = await db
    .select()
    .from(events)
    .where(eq(events.id, eventId))
    .limit(1);

  if (!event) {
    return null;
  }

  let role: "owner" | "cohost";
  if (event.hostId === hostId) {
    role = "owner";
  } else if (hostEmail?.trim()) {
    const normalizedEmail = hostEmail.trim().toLowerCase();
    const [cohostMatch] = await db
      .select({ id: eventCohosts.id })
      .from(eventCohosts)
      .where(
        and(eq(eventCohosts.eventId, eventId), eq(eventCohosts.email, normalizedEmail))
      )
      .limit(1);
    if (!cohostMatch) {
      return null;
    }
    role = "cohost";
  } else {
    return null;
  }

  const [
    ownerRow,
    cohostRows,
    roomRows,
    slotRows,
    topicRows,
    voteRows,
    scheduleRows,
    feedbackRows,
  ] = await Promise.all([
    db
      .select({ email: users.email })
      .from(users)
      .where(eq(users.id, event.hostId))
      .limit(1)
      .then((rows) => rows[0] ?? null),
    db
      .select()
      .from(eventCohosts)
      .where(eq(eventCohosts.eventId, eventId))
      .orderBy(asc(eventCohosts.createdAt)),
    db
      .select()
      .from(rooms)
      .where(eq(rooms.eventId, eventId))
      .orderBy(asc(rooms.sortOrder), asc(rooms.name)),
    db
      .select()
      .from(timeSlots)
      .where(eq(timeSlots.eventId, eventId))
      .orderBy(
        asc(timeSlots.dayNumber),
        asc(timeSlots.sortOrder),
        asc(timeSlots.startTime)
      ),
    db
      .select()
      .from(topics)
      .where(eq(topics.eventId, eventId))
      .orderBy(desc(topics.createdAt)),
    db
      .select({ topicId: votes.topicId, voterId: votes.voterId })
      .from(votes)
      .where(eq(votes.eventId, eventId)),
    db
      .select()
      .from(scheduleEntries)
      .where(eq(scheduleEntries.eventId, eventId)),
    db
      .select()
      .from(sessionFeedback)
      .where(eq(sessionFeedback.eventId, eventId))
      .orderBy(desc(sessionFeedback.createdAt)),
  ]);

  const hostIsPro = isProHostEmail(ownerRow?.email);
  const cohostDtos: EventCohostDTO[] = cohostRows.map((c) => ({
    id: c.id,
    email: c.email,
    createdAt: c.createdAt.toISOString(),
  }));

  const votersByTopic = new Map<string, string[]>();
  const uniqueVoters = new Set<string>();
  for (const v of voteRows) {
    uniqueVoters.add(v.voterId);
    const list = votersByTopic.get(v.topicId);
    if (list) {
      list.push(v.voterId);
    } else {
      votersByTopic.set(v.topicId, [v.voterId]);
    }
  }

  const settings = parseEventSettings(event.settings);
  const effective = computeEventEffectiveState({
    settings,
    submissionsOpen: event.submissionsOpen,
    submissionsCloseAt: event.submissionsCloseAt,
    votingOpen: event.votingOpen,
    votingClosesAt: event.votingClosesAt,
    schedulePublished: event.schedulePublished,
  });

  const roomDtos: RoomDTO[] = roomRows.map((r) => ({
    id: r.id,
    name: r.name,
    capacity: r.capacity,
    locationNote: r.locationNote,
    meetingUrl: r.meetingUrl ?? "",
    tags: r.tags ?? [],
    sortOrder: r.sortOrder,
  }));

  const slotDtos: TimeSlotDTO[] = slotRows.map((s) => ({
    id: s.id,
    dayNumber: s.dayNumber,
    dayLabel: s.dayLabel,
    startTime: s.startTime,
    endTime: s.endTime,
    label: s.label,
    isBreak: s.isBreak,
    sortOrder: s.sortOrder,
  }));

  const topicDtos: TopicDTO[] = topicRows
    .map((t) => ({
      id: t.id,
      title: t.title,
      description: t.description,
      speakerName: t.speakerName,
      speakerEmail: t.speakerEmail,
      speakerTagline: t.speakerTagline ?? "",
      speakerUrl: t.speakerUrl ?? "",
      tags: t.tags ?? [],
      requiredRoomTags: t.requiredRoomTags ?? [],
      status: t.status as "pending" | "approved" | "rejected",
      voteCount: votersByTopic.get(t.id)?.length ?? 0,
      createdAt: t.createdAt.toISOString(),
    }))
    .sort((a, b) => (b.voteCount ?? 0) - (a.voteCount ?? 0));

  const scheduleDtos: ScheduleEntryDTO[] = scheduleRows.map((se) => ({
    id: se.id,
    topicId: se.topicId,
    roomId: se.roomId,
    timeSlotId: se.timeSlotId,
    isPinned: se.isPinned,
  }));

  const approvedTopicRows = topicRows.filter((t) => t.status === "approved");
  const schedulerInput: SchedulerInput = {
    rooms: roomDtos.map((r) => ({
      id: r.id,
      name: r.name,
      capacity: r.capacity,
      tags: r.tags,
    })),
    slots: slotDtos.map((s) => ({
      id: s.id,
      dayNumber: s.dayNumber,
      startTime: s.startTime,
      endTime: s.endTime,
      isBreak: s.isBreak,
      sortOrder: s.sortOrder,
    })),
    topics: approvedTopicRows.map((t) => {
      const voterIds = votersByTopic.get(t.id) ?? [];
      return {
        id: t.id,
        title: t.title,
        speakerKey: t.speakerKey,
        voteCount: voterIds.length,
        voterIds,
        presenterId: t.submittedByVoterId,
        requiredRoomTags: t.requiredRoomTags ?? [],
      };
    }),
  };

  const placements: SchedulerPlacement[] = scheduleDtos.map((se) => ({
    topicId: se.topicId,
    roomId: se.roomId,
    timeSlotId: se.timeSlotId,
    isPinned: se.isPinned,
  }));

  const diagnostics = evaluateScheduleDiagnostics(schedulerInput, placements);

  const pendingTopics = topicRows.filter((t) => t.status === "pending").length;

  const topicById = new Map(topicRows.map((t) => [t.id, t]));
  const feedbackByTopicMap = new Map<
    string,
    {
      sum: number;
      count: number;
      comments: TopicFeedbackSummaryDTO["comments"];
    }
  >();
  let totalRatingSum = 0;

  for (const fb of feedbackRows) {
    totalRatingSum += fb.rating;
    let bucket = feedbackByTopicMap.get(fb.topicId);
    if (!bucket) {
      bucket = { sum: 0, count: 0, comments: [] };
      feedbackByTopicMap.set(fb.topicId, bucket);
    }
    bucket.sum += fb.rating;
    bucket.count += 1;
    if (fb.comment.trim()) {
      bucket.comments.push({
        id: fb.id,
        rating: fb.rating,
        comment: fb.comment,
        createdAt: fb.createdAt.toISOString(),
      });
    }
  }

  const byTopic: TopicFeedbackSummaryDTO[] = Array.from(feedbackByTopicMap.entries())
    .map(([topicId, bucket]) => {
      const topic = topicById.get(topicId);
      return {
        topicId,
        topicTitle: topic?.title ?? "Untitled session",
        speakerName: topic?.speakerName ?? "",
        averageRating: Math.round((bucket.sum / bucket.count) * 10) / 10,
        count: bucket.count,
        comments: bucket.comments,
      };
    })
    .sort((a, b) => b.count - a.count || b.averageRating - a.averageRating);

  const feedbackSummary: EventFeedbackSummaryDTO = {
    totalResponses: feedbackRows.length,
    averageRating:
      feedbackRows.length > 0
        ? Math.round((totalRatingSum / feedbackRows.length) * 10) / 10
        : null,
    byTopic,
  };

  return {
    id: event.id,
    slug: event.slug,
    title: event.title,
    description: event.description,
    location: event.location,
    eventDate: event.eventDate,
    timezone: event.timezone,
    role,
    hostIsPro,
    cohosts: cohostDtos,
    settings,
    submissionsOpen: event.submissionsOpen,
    submissionsCloseAt: event.submissionsCloseAt
      ? event.submissionsCloseAt.toISOString()
      : null,
    votingOpen: event.votingOpen,
    votingClosesAt: event.votingClosesAt ? event.votingClosesAt.toISOString() : null,
    schedulePublished: event.schedulePublished,
    version: event.version,
    effective,
    stats: {
      totalTopics: topicRows.length,
      pendingTopics,
      approvedTopics: approvedTopicRows.length,
      totalVotes: voteRows.length,
      uniqueVoters: uniqueVoters.size,
    },
    rooms: roomDtos,
    timeSlots: slotDtos,
    topics: topicDtos,
    schedule: scheduleDtos,
    diagnostics,
    feedbackSummary,
  };
}

export async function loadPublicEventState(
  slug: string,
  voterId: string | null,
  sinceVersion?: number | null
): Promise<PublicEventStateDTO | null> {
  const db = await getDb();
  const [event] = await db
    .select()
    .from(events)
    .where(eq(events.slug, slug))
    .limit(1);

  if (!event) {
    return null;
  }

  const serverNow = new Date();
  if (
    sinceVersion !== null &&
    sinceVersion !== undefined &&
    sinceVersion === event.version
  ) {
    return {
      unchanged: true,
      version: event.version,
      serverNow: serverNow.toISOString(),
    } as unknown as PublicEventStateDTO;
  }

  const [roomRows, slotRows, topicRows, voteRows, scheduleRows, voterRow, voterFeedbackRows] =
    await Promise.all([
      db
        .select()
        .from(rooms)
        .where(eq(rooms.eventId, event.id))
        .orderBy(asc(rooms.sortOrder), asc(rooms.name)),
      db
        .select()
        .from(timeSlots)
        .where(eq(timeSlots.eventId, event.id))
        .orderBy(
          asc(timeSlots.dayNumber),
          asc(timeSlots.sortOrder),
          asc(timeSlots.startTime)
        ),
      db
        .select()
        .from(topics)
        .where(eq(topics.eventId, event.id))
        .orderBy(desc(topics.createdAt)),
      db
        .select({ topicId: votes.topicId, voterId: votes.voterId })
        .from(votes)
        .where(eq(votes.eventId, event.id)),
      event.schedulePublished
        ? db
            .select()
            .from(scheduleEntries)
            .where(eq(scheduleEntries.eventId, event.id))
        : Promise.resolve([]),
      voterId
        ? db
            .select()
            .from(voters)
            .where(and(eq(voters.id, voterId), eq(voters.eventId, event.id)))
            .limit(1)
            .then((rows) => rows[0] ?? null)
        : Promise.resolve(null),
      voterId
        ? db
            .select({
              topicId: sessionFeedback.topicId,
              rating: sessionFeedback.rating,
              comment: sessionFeedback.comment,
            })
            .from(sessionFeedback)
            .where(
              and(
                eq(sessionFeedback.eventId, event.id),
                eq(sessionFeedback.voterId, voterId)
              )
            )
        : Promise.resolve([]),
    ]);

  const settings = parseEventSettings(event.settings);
  const effective = computeEventEffectiveState(
    {
      settings,
      submissionsOpen: event.submissionsOpen,
      submissionsCloseAt: event.submissionsCloseAt,
      votingOpen: event.votingOpen,
      votingClosesAt: event.votingClosesAt,
      schedulePublished: event.schedulePublished,
    },
    serverNow
  );

  const voteCountByTopic = new Map<string, number>();
  const uniqueVoters = new Set<string>();
  const voterVotedSet = new Set<string>();

  for (const v of voteRows) {
    uniqueVoters.add(v.voterId);
    voteCountByTopic.set(v.topicId, (voteCountByTopic.get(v.topicId) ?? 0) + 1);
    if (voterRow && v.voterId === voterRow.id) {
      voterVotedSet.add(v.topicId);
    }
  }

  const showVoteCounts = event.schedulePublished || settings.showVoteCountsDuringVoting;

  const approvedCount = topicRows.filter((t) => t.status === "approved").length;
  const submittedTopicCount = voterRow
    ? topicRows.filter(
        (t) => t.submittedByVoterId === voterRow.id && t.status !== "rejected"
      ).length
    : 0;

  const visibleTopics: TopicDTO[] = topicRows
    .filter(
      (t) =>
        t.status === "approved" ||
        (t.status === "pending" && voterRow !== null && t.submittedByVoterId === voterRow.id)
    )
    .map((t) => ({
      id: t.id,
      title: t.title,
      description: t.description,
      speakerName: t.speakerName,
      speakerTagline: t.speakerTagline ?? "",
      speakerUrl: t.speakerUrl ?? "",
      tags: t.tags ?? [],
      requiredRoomTags: t.requiredRoomTags ?? [],
      status: t.status as "pending" | "approved" | "rejected",
      voteCount: showVoteCounts ? (voteCountByTopic.get(t.id) ?? 0) : null,
      isMine: voterRow ? t.submittedByVoterId === voterRow.id : false,
      hasVoted: voterVotedSet.has(t.id),
      createdAt: t.createdAt.toISOString(),
    }));

  const votedTopicIds = Array.from(voterVotedSet);
  const votesRemaining =
    settings.voteLimitMode === "fixed"
      ? Math.max(0, settings.maxVotesPerVoter - votedTopicIds.length)
      : null;

  const feedbackByTopicId: Record<string, { rating: number; comment: string }> = {};
  if (voterRow) {
    for (const fb of voterFeedbackRows) {
      feedbackByTopicId[fb.topicId] = {
        rating: fb.rating,
        comment: fb.comment,
      };
    }
  }

  return {
    version: event.version,
    serverNow: serverNow.toISOString(),
    event: {
      id: event.id,
      slug: event.slug,
      title: event.title,
      description: event.description,
      location: event.location,
      eventDate: event.eventDate,
      timezone: event.timezone,
      submissionsCloseAt: event.submissionsCloseAt
        ? event.submissionsCloseAt.toISOString()
        : null,
      votingClosesAt: event.votingClosesAt ? event.votingClosesAt.toISOString() : null,
      schedulePublished: event.schedulePublished,
      settings: {
        allowAttendeeSubmissions: settings.allowAttendeeSubmissions,
        requireTopicApproval: settings.requireTopicApproval,
        maxTopicsPerAttendee: settings.maxTopicsPerAttendee,
        availableTags: settings.availableTags,
        votingAvailability: settings.votingAvailability,
        voteLimitMode: settings.voteLimitMode,
        maxVotesPerVoter: settings.maxVotesPerVoter,
        showVoteCountsDuringVoting: settings.showVoteCountsDuringVoting,
        voterAuthMode: settings.voterAuthMode,
        requiresJoinCode: Boolean(settings.joinCode),
        brandAccentColor: settings.brandAccentColor,
        brandLogoUrl: settings.brandLogoUrl,
        hideCampiBranding: settings.hideCampiBranding,
        allowSessionFeedback: settings.allowSessionFeedback,
        visibility: settings.visibility,
        eventFormat: settings.eventFormat,
      },
    },
    effective,
    stats: {
      approvedTopics: approvedCount,
      totalVotes: voteRows.length,
      uniqueVoters: uniqueVoters.size,
    },
    voter: {
      authenticated:
        settings.voterAuthMode === "email_magic_link"
          ? Boolean(voterRow?.verified)
          : Boolean(voterRow),
      email: voterRow?.email ?? null,
      displayName: voterRow?.displayName ?? null,
      joinCodeVerified: settings.joinCode
        ? Boolean(voterRow?.joinCodeVerified)
        : true,
      votedTopicIds,
      votesRemaining,
      submittedTopicCount,
      feedbackByTopicId,
    },
    rooms: roomRows.map((r) => ({
      id: r.id,
      name: r.name,
      capacity: r.capacity,
      locationNote: r.locationNote,
      meetingUrl: r.meetingUrl ?? "",
      tags: r.tags ?? [],
      sortOrder: r.sortOrder,
    })),
    timeSlots: slotRows.map((s) => ({
      id: s.id,
      dayNumber: s.dayNumber,
      dayLabel: s.dayLabel,
      startTime: s.startTime,
      endTime: s.endTime,
      label: s.label,
      isBreak: s.isBreak,
      sortOrder: s.sortOrder,
    })),
    topics: visibleTopics,
    schedule: event.schedulePublished
      ? scheduleRows.map((se) => ({
          id: se.id,
          topicId: se.topicId,
          roomId: se.roomId,
          timeSlotId: se.timeSlotId,
          isPinned: se.isPinned,
        }))
      : [],
  };
}

export interface UpcomingPublicEventDTO {
  id: string;
  slug: string;
  title: string;
  description: string;
  location: string;
  eventDate: string;
}

export async function loadUpcomingPublicEvents(threshold = 8): Promise<{
  events: UpcomingPublicEventDTO[];
  totalCount: number;
  meetsThreshold: boolean;
}> {
  try {
    const db = await getDb();
    const todayUtc = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
    const rows = await db
      .select({
        id: events.id,
        slug: events.slug,
        title: events.title,
        description: events.description,
        location: events.location,
        eventDate: events.eventDate,
        settings: events.settings,
      })
      .from(events);

    const upcoming = rows
      .filter((row) => {
        const settings = parseEventSettings(row.settings);
        if (settings.visibility !== "public") return false;
        if (!row.eventDate || !/^\d{4}-\d{2}-\d{2}$/.test(row.eventDate)) return false;
        return row.eventDate >= todayUtc;
      })
      .sort((a, b) => a.eventDate.localeCompare(b.eventDate) || a.title.localeCompare(b.title))
      .map((row) => ({
        id: row.id,
        slug: row.slug,
        title: row.title,
        description: row.description,
        location: row.location,
        eventDate: row.eventDate,
      }));

    return {
      events: upcoming,
      totalCount: upcoming.length,
      meetsThreshold: upcoming.length >= threshold,
    };
  } catch {
    return { events: [], totalCount: 0, meetsThreshold: false };
  }
}
