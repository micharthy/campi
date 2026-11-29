import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";
import type { EventSettings } from "@/lib/settings";

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull().unique(),
    name: text("name"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("users_email_idx").on(t.email)]
);

export const magicLinkTokens = pgTable(
  "magic_link_tokens",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull(),
    tokenHash: text("token_hash").notNull().unique(),
    purpose: text("purpose").notNull().default("host_login"), // 'host_login' | 'voter_login'
    eventId: uuid("event_id"),
    redirectTo: text("redirect_to"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("magic_link_tokens_hash_idx").on(t.tokenHash),
    index("magic_link_tokens_email_idx").on(t.email),
  ]
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("sessions_token_hash_idx").on(t.tokenHash),
    index("sessions_user_id_idx").on(t.userId),
  ]
);

export const events = pgTable(
  "events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    hostId: uuid("host_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    description: text("description").default("").notNull(),
    location: text("location").default("").notNull(),
    eventDate: text("event_date").default("").notNull(), // YYYY-MM-DD
    timezone: text("timezone").default("UTC").notNull(),
    settings: jsonb("settings").$type<EventSettings>().notNull(),
    submissionsOpen: boolean("submissions_open").default(true).notNull(),
    submissionsCloseAt: timestamp("submissions_close_at", { withTimezone: true }),
    votingOpen: boolean("voting_open").default(false).notNull(),
    votingClosesAt: timestamp("voting_closes_at", { withTimezone: true }),
    schedulePublished: boolean("schedule_published").default(false).notNull(),
    version: integer("version").default(1).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("events_slug_idx").on(t.slug),
    index("events_host_id_idx").on(t.hostId),
  ]
);

export const rooms = pgTable(
  "rooms",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    capacity: integer("capacity").notNull().default(30),
    locationNote: text("location_note").default("").notNull(),
    meetingUrl: text("meeting_url").default("").notNull(),
    tags: jsonb("tags").$type<string[]>().default([]).notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [index("rooms_event_id_idx").on(t.eventId)]
);

export const timeSlots = pgTable(
  "time_slots",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    dayNumber: integer("day_number").notNull().default(1),
    dayLabel: text("day_label").notNull().default("Day 1"),
    startTime: text("start_time").notNull(), // HH:MM
    endTime: text("end_time").notNull(), // HH:MM
    label: text("label").default("").notNull(),
    isBreak: boolean("is_break").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [index("time_slots_event_id_idx").on(t.eventId)]
);

export const voters = pgTable(
  "voters",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    email: text("email"),
    displayName: text("display_name"),
    verified: boolean("verified").notNull().default(false),
    joinCodeVerified: boolean("join_code_verified").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("voters_token_hash_idx").on(t.tokenHash),
    index("voters_event_id_idx").on(t.eventId),
  ]
);

export const topics = pgTable(
  "topics",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description").default("").notNull(),
    speakerName: text("speaker_name").default("").notNull(),
    speakerEmail: text("speaker_email"),
    speakerTagline: text("speaker_tagline").default("").notNull(),
    speakerUrl: text("speaker_url").default("").notNull(),
    speakerKey: text("speaker_key").default("").notNull(),
    tags: jsonb("tags").$type<string[]>().default([]).notNull(),
    requiredRoomTags: jsonb("required_room_tags").$type<string[]>().default([]).notNull(),
    status: text("status").notNull().default("approved"), // 'pending' | 'approved' | 'rejected'
    submittedByVoterId: uuid("submitted_by_voter_id").references(() => voters.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("topics_event_id_idx").on(t.eventId),
    index("topics_status_idx").on(t.eventId, t.status),
  ]
);

export const votes = pgTable(
  "votes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    topicId: uuid("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    voterId: uuid("voter_id")
      .notNull()
      .references(() => voters.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("votes_topic_voter_unique_idx").on(t.topicId, t.voterId),
    index("votes_event_id_idx").on(t.eventId),
    index("votes_voter_id_idx").on(t.voterId),
  ]
);

export const scheduleEntries = pgTable(
  "schedule_entries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    topicId: uuid("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    roomId: uuid("room_id")
      .notNull()
      .references(() => rooms.id, { onDelete: "cascade" }),
    timeSlotId: uuid("time_slot_id")
      .notNull()
      .references(() => timeSlots.id, { onDelete: "cascade" }),
    isPinned: boolean("is_pinned").notNull().default(false),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("schedule_event_topic_unique_idx").on(t.eventId, t.topicId),
    uniqueIndex("schedule_event_cell_unique_idx").on(t.eventId, t.roomId, t.timeSlotId),
    index("schedule_event_id_idx").on(t.eventId),
  ]
);

export const sessionFeedback = pgTable(
  "session_feedback",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    topicId: uuid("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    voterId: uuid("voter_id")
      .notNull()
      .references(() => voters.id, { onDelete: "cascade" }),
    rating: integer("rating").notNull(),
    comment: text("comment").default("").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("session_feedback_topic_voter_unique_idx").on(t.topicId, t.voterId),
    index("session_feedback_event_id_idx").on(t.eventId),
  ]
);

export const eventCohosts = pgTable(
  "event_cohosts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    invitedByUserId: uuid("invited_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("event_cohosts_event_email_unique_idx").on(t.eventId, t.email),
    index("event_cohosts_email_idx").on(t.email),
  ]
);

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull().default(1),
  resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
});
