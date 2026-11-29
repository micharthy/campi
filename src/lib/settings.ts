import { z } from "zod";

export const EventSettingsSchema = z.object({
  // Schedule generation defaults
  defaultSessionDurationMinutes: z.number().int().min(10).max(240).default(45),
  defaultBreakDurationMinutes: z.number().int().min(0).max(120).default(15),

  // Topic submission & moderation
  allowAttendeeSubmissions: z.boolean().default(true),
  requireTopicApproval: z.boolean().default(false),
  maxTopicsPerAttendee: z.number().int().min(1).max(20).nullable().default(null),
  availableTags: z
    .array(z.string().min(1).max(32))
    .default(["Talk", "Workshop", "Discussion", "Lightning"]),

  // Voting timing & behavior
  votingAvailability: z
    .enum(["after_submissions", "always_open", "manual"])
    .default("after_submissions"),
  defaultVotingDurationMinutes: z.number().int().min(1).max(1440).default(20),
  voteLimitMode: z.enum(["unlimited", "fixed"]).default("unlimited"),
  maxVotesPerVoter: z.number().int().min(1).max(50).default(5),
  showVoteCountsDuringVoting: z.boolean().default(false),

  // Voter identity & access control
  voterAuthMode: z.enum(["anonymous", "email_magic_link"]).default("anonymous"),
  joinCode: z.string().trim().max(16).nullable().default(null),

  // Event branding & white-labeling (Pro)
  brandAccentColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .default("#2563EB"),
  brandLogoUrl: z
    .string()
    .trim()
    .max(500)
    .nullable()
    .default(null),
  hideCampiBranding: z.boolean().default(false),

  // Post-schedule attendee feedback
  allowSessionFeedback: z.boolean().default(true),

  // Event visibility: draft (host-only), unlisted (link/QR only), public (eligible for homepage directory)
  visibility: z.enum(["draft", "unlisted", "public"]).default("unlisted"),

  // Event format: in-person, virtual (online meeting rooms), or hybrid
  eventFormat: z.enum(["in_person", "virtual", "hybrid"]).default("in_person"),
});

export type EventSettings = z.infer<typeof EventSettingsSchema>;

export const DEFAULT_EVENT_SETTINGS: EventSettings = EventSettingsSchema.parse({});

export function parseEventSettings(raw: unknown): EventSettings {
  const result = EventSettingsSchema.safeParse(raw ?? {});
  if (result.success) return result.data;
  return DEFAULT_EVENT_SETTINGS;
}

export interface RoomInput {
  id?: string;
  name: string;
  capacity: number;
  locationNote?: string | null;
  meetingUrl?: string | null;
  tags?: string[];
  sortOrder?: number;
}

export interface TimeSlotInput {
  id?: string;
  dayNumber: number;
  dayLabel: string;
  startTime: string; // "09:30"
  endTime: string; // "10:15"
  label?: string | null;
  isBreak: boolean;
  sortOrder?: number;
}

export function createDefaultRooms(): RoomInput[] {
  return [
    {
      name: "Main Hall",
      capacity: 80,
      locationNote: "Ground floor",
      tags: ["Projector", "Audio"],
      sortOrder: 0,
    },
    {
      name: "Workshop Room A",
      capacity: 35,
      locationNote: "2nd floor",
      tags: ["Projector", "Whiteboard"],
      sortOrder: 1,
    },
    {
      name: "Breakout Room B",
      capacity: 20,
      locationNote: "2nd floor",
      tags: ["Whiteboard"],
      sortOrder: 2,
    },
  ];
}

export function createDefaultSlots(
  sessionMinutes = 45,
  breakMinutes = 15,
  dayLabel = "Day 1"
): TimeSlotInput[] {
  const slots: TimeSlotInput[] = [
    {
      dayNumber: 1,
      dayLabel,
      startTime: "09:00",
      endTime: "09:45",
      label: "Opening Remarks & Topic Pitching",
      isBreak: true,
      sortOrder: 0,
    },
  ];

  const formatTime = (totalMinutes: number) => {
    const h = Math.floor(totalMinutes / 60)
      .toString()
      .padStart(2, "0");
    const m = (totalMinutes % 60).toString().padStart(2, "0");
    return `${h}:${m}`;
  };

  let cursor = 10 * 60; // 10:00
  let sessionIndex = 1;
  let sortOrder = 1;

  // Morning sessions until 12:30
  while (cursor + sessionMinutes <= 12 * 60 + 30) {
    slots.push({
      dayNumber: 1,
      dayLabel,
      startTime: formatTime(cursor),
      endTime: formatTime(cursor + sessionMinutes),
      label: `Session ${sessionIndex}`,
      isBreak: false,
      sortOrder: sortOrder++,
    });
    sessionIndex++;
    cursor += sessionMinutes + breakMinutes;
  }

  // Lunch
  slots.push({
    dayNumber: 1,
    dayLabel,
    startTime: "12:30",
    endTime: "13:30",
    label: "Lunch Break",
    isBreak: true,
    sortOrder: sortOrder++,
  });

  // Afternoon sessions until 16:45
  cursor = 13 * 60 + 30;
  while (cursor + sessionMinutes <= 16 * 60 + 45) {
    slots.push({
      dayNumber: 1,
      dayLabel,
      startTime: formatTime(cursor),
      endTime: formatTime(cursor + sessionMinutes),
      label: `Session ${sessionIndex}`,
      isBreak: false,
      sortOrder: sortOrder++,
    });
    sessionIndex++;
    cursor += sessionMinutes + breakMinutes;
  }

  slots.push({
    dayNumber: 1,
    dayLabel,
    startTime: "16:45",
    endTime: "17:15",
    label: "Closing Circle",
    isBreak: true,
    sortOrder: sortOrder++,
  });

  return slots;
}
