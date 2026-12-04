import type { EventSettings } from "@/lib/settings";

export type EventPhase =
  | "setup"
  | "submissions"
  | "submissions_and_voting"
  | "voting"
  | "scheduling"
  | "published";

export interface RoomDTO {
  id: string;
  name: string;
  capacity: number;
  locationNote: string;
  meetingUrl: string;
  tags: string[];
  sortOrder: number;
}

export interface TimeSlotDTO {
  id: string;
  dayNumber: number;
  dayLabel: string;
  startTime: string;
  endTime: string;
  label: string;
  isBreak: boolean;
  sortOrder: number;
}

export interface TopicDTO {
  id: string;
  title: string;
  description: string;
  speakerName: string;
  speakerEmail?: string | null;
  speakerTagline: string;
  speakerUrl: string;
  tags: string[];
  requiredRoomTags: string[];
  status: "pending" | "approved" | "rejected";
  voteCount: number | null;
  isMine?: boolean;
  hasVoted?: boolean;
  createdAt: string;
}

export interface ScheduleEntryDTO {
  id: string;
  topicId: string;
  roomId: string;
  timeSlotId: string;
  isPinned: boolean;
}

export interface ScheduleDiagnosticsDTO {
  placedCount: number;
  unscheduledCount: number;
  totalAttendeeConflicts: number;
  attendeeCount: number;
  clashFreeAttendeeCount: number;
  speakerConflicts: number;
  capacityWarnings: Array<{
    topicId: string;
    topicTitle: string;
    roomId: string;
    roomName: string;
    voteCount: number;
    roomCapacity: number;
  }>;
  slotConflicts: Record<string, number>;
}

export interface EventCohostDTO {
  id: string;
  email: string;
  createdAt: string;
}

export interface HostEventSummaryDTO {
  id: string;
  slug: string;
  title: string;
  location: string;
  eventDate: string;
  phase: EventPhase;
  role: "owner" | "cohost";
  schedulePublished: boolean;
  topicCount: number;
  pendingCount: number;
  voteCount: number;
  updatedAt: string;
}

export interface TopicFeedbackSummaryDTO {
  topicId: string;
  topicTitle: string;
  speakerName: string;
  averageRating: number;
  count: number;
  comments: Array<{
    id: string;
    rating: number;
    comment: string;
    createdAt: string;
  }>;
}

export interface EventFeedbackSummaryDTO {
  totalResponses: number;
  averageRating: number | null;
  byTopic: TopicFeedbackSummaryDTO[];
}

export interface HostEventDetailDTO {
  id: string;
  slug: string;
  title: string;
  description: string;
  location: string;
  eventDate: string;
  timezone: string;
  role: "owner" | "cohost";
  hostIsPro: boolean;
  cohosts: EventCohostDTO[];
  settings: EventSettings;
  submissionsOpen: boolean;
  submissionsCloseAt: string | null;
  votingOpen: boolean;
  votingClosesAt: string | null;
  schedulePublished: boolean;
  version: number;
  effective: {
    phase: EventPhase;
    submissionsOpen: boolean;
    votingOpen: boolean;
  };
  stats: {
    totalTopics: number;
    pendingTopics: number;
    approvedTopics: number;
    totalVotes: number;
    uniqueVoters: number;
  };
  rooms: RoomDTO[];
  timeSlots: TimeSlotDTO[];
  topics: TopicDTO[];
  schedule: ScheduleEntryDTO[];
  diagnostics: ScheduleDiagnosticsDTO;
  feedbackSummary: EventFeedbackSummaryDTO;
}

export interface PublicEventStateDTO {
  unchanged?: boolean;
  version: number;
  serverNow: string;
  event: {
    id: string;
    slug: string;
    title: string;
    description: string;
    location: string;
    eventDate: string;
    timezone: string;
    submissionsCloseAt: string | null;
    votingClosesAt: string | null;
    schedulePublished: boolean;
    settings: {
      allowAttendeeSubmissions: boolean;
      requireTopicApproval: boolean;
      maxTopicsPerAttendee: number | null;
      availableTags: string[];
      votingAvailability: EventSettings["votingAvailability"];
      voteLimitMode: EventSettings["voteLimitMode"];
      maxVotesPerVoter: number;
      showVoteCountsDuringVoting: boolean;
      voterAuthMode: EventSettings["voterAuthMode"];
      requiresJoinCode: boolean;
      brandAccentColor: string;
      brandLogoUrl: string | null;
      hideCampiBranding: boolean;
      allowSessionFeedback: boolean;
      visibility: EventSettings["visibility"];
      eventFormat: EventSettings["eventFormat"];
    };
  };
  effective: {
    phase: EventPhase;
    submissionsOpen: boolean;
    votingOpen: boolean;
  };
  stats: {
    approvedTopics: number;
    totalVotes: number;
    uniqueVoters: number;
  };
  voter: {
    authenticated: boolean;
    email: string | null;
    displayName: string | null;
    joinCodeVerified: boolean;
    votedTopicIds: string[];
    votesRemaining: number | null;
    submittedTopicCount: number;
    feedbackByTopicId: Record<string, { rating: number; comment: string }>;
  };
  rooms: RoomDTO[];
  timeSlots: TimeSlotDTO[];
  topics: TopicDTO[];
  schedule: ScheduleEntryDTO[];
}
