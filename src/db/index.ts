import { drizzle as drizzlePg, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { drizzle as drizzlePglite, type PgliteDatabase } from "drizzle-orm/pglite";
import { PGlite } from "@electric-sql/pglite";
import { Pool } from "pg";
import fs from "node:fs";
import path from "node:path";
import * as schema from "./schema";

export type AppDb = NodePgDatabase<typeof schema> | PgliteDatabase<typeof schema>;

const BOOTSTRAP_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS magic_link_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  purpose TEXT NOT NULL DEFAULT 'host_login',
  event_id UUID,
  redirect_to TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS magic_link_tokens_email_idx ON magic_link_tokens (email);

CREATE TABLE IF NOT EXISTS sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS sessions_user_id_idx ON sessions (user_id);

CREATE TABLE IF NOT EXISTS events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  host_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  event_date TEXT NOT NULL DEFAULT '',
  timezone TEXT NOT NULL DEFAULT 'UTC',
  settings JSONB NOT NULL,
  submissions_open BOOLEAN NOT NULL DEFAULT TRUE,
  submissions_close_at TIMESTAMPTZ,
  voting_open BOOLEAN NOT NULL DEFAULT FALSE,
  voting_closes_at TIMESTAMPTZ,
  schedule_published BOOLEAN NOT NULL DEFAULT FALSE,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS events_host_id_idx ON events (host_id);

CREATE TABLE IF NOT EXISTS rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  capacity INTEGER NOT NULL DEFAULT 30,
  location_note TEXT NOT NULL DEFAULT '',
  meeting_url TEXT NOT NULL DEFAULT '',
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS rooms_event_id_idx ON rooms (event_id);

CREATE TABLE IF NOT EXISTS time_slots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  day_number INTEGER NOT NULL DEFAULT 1,
  day_label TEXT NOT NULL DEFAULT 'Day 1',
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  label TEXT NOT NULL DEFAULT '',
  is_break BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS time_slots_event_id_idx ON time_slots (event_id);

CREATE TABLE IF NOT EXISTS voters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  email TEXT,
  display_name TEXT,
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  join_code_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS voters_event_id_idx ON voters (event_id);

CREATE TABLE IF NOT EXISTS topics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  speaker_name TEXT NOT NULL DEFAULT '',
  speaker_email TEXT,
  speaker_tagline TEXT NOT NULL DEFAULT '',
  speaker_url TEXT NOT NULL DEFAULT '',
  speaker_key TEXT NOT NULL DEFAULT '',
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  required_room_tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'approved',
  submitted_by_voter_id UUID REFERENCES voters(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS topics_event_id_idx ON topics (event_id);
CREATE INDEX IF NOT EXISTS topics_status_idx ON topics (event_id, status);

CREATE TABLE IF NOT EXISTS votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  topic_id UUID NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  voter_id UUID NOT NULL REFERENCES voters(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT votes_topic_voter_unique_idx UNIQUE (topic_id, voter_id)
);
CREATE INDEX IF NOT EXISTS votes_event_id_idx ON votes (event_id);
CREATE INDEX IF NOT EXISTS votes_voter_id_idx ON votes (voter_id);

CREATE TABLE IF NOT EXISTS schedule_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  topic_id UUID NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  time_slot_id UUID NOT NULL REFERENCES time_slots(id) ON DELETE CASCADE,
  is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT schedule_event_topic_unique_idx UNIQUE (event_id, topic_id),
  CONSTRAINT schedule_event_cell_unique_idx UNIQUE (event_id, room_id, time_slot_id)
);
CREATE INDEX IF NOT EXISTS schedule_event_id_idx ON schedule_entries (event_id);

ALTER TABLE topics ADD COLUMN IF NOT EXISTS speaker_tagline TEXT NOT NULL DEFAULT '';
ALTER TABLE topics ADD COLUMN IF NOT EXISTS speaker_url TEXT NOT NULL DEFAULT '';
ALTER TABLE rooms ADD COLUMN IF NOT EXISTS meeting_url TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS session_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  topic_id UUID NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  voter_id UUID NOT NULL REFERENCES voters(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL,
  comment TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT session_feedback_topic_voter_unique_idx UNIQUE (topic_id, voter_id)
);
CREATE INDEX IF NOT EXISTS session_feedback_event_id_idx ON session_feedback (event_id);

CREATE TABLE IF NOT EXISTS event_cohosts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  invited_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT event_cohosts_event_email_unique_idx UNIQUE (event_id, email)
);
CREATE INDEX IF NOT EXISTS event_cohosts_email_idx ON event_cohosts (email);

CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 1,
  reset_at TIMESTAMPTZ NOT NULL
);
`;

interface GlobalDbState {
  db?: AppDb;
  pglite?: PGlite;
  pool?: Pool;
  initPromise?: Promise<AppDb>;
}

const globalForDb = globalThis as unknown as { __campiDbState?: GlobalDbState };
if (!globalForDb.__campiDbState) {
  globalForDb.__campiDbState = {};
}

async function createDbInstance(): Promise<AppDb> {
  const url = process.env.DATABASE_URL?.trim();

  if (url && (url.startsWith("postgres://") || url.startsWith("postgresql://"))) {
    const pool = new Pool({ connectionString: url, max: 5 });
    await pool.query(BOOTSTRAP_SQL);
    const db = drizzlePg(pool, { schema });
    globalForDb.__campiDbState!.pool = pool;
    globalForDb.__campiDbState!.db = db;
    return db;
  }

  let pglitePath: string | undefined;
  if (url === "memory://" || process.env.VITEST === "true" || process.env.NODE_ENV === "test") {
    pglitePath = undefined;
  } else {
    const targetDir = url?.startsWith("pglite://")
      ? url.replace("pglite://", "")
      : path.join(process.cwd(), "data", "pglite");
    fs.mkdirSync(targetDir, { recursive: true });
    pglitePath = targetDir;
  }

  const pglite = pglitePath ? new PGlite(pglitePath) : new PGlite();
  await pglite.waitReady;
  await pglite.exec(BOOTSTRAP_SQL);
  const db = drizzlePglite(pglite, { schema });
  globalForDb.__campiDbState!.pglite = pglite;
  globalForDb.__campiDbState!.db = db;
  return db;
}

export async function getDb(): Promise<AppDb> {
  const state = globalForDb.__campiDbState!;
  if (state.db) return state.db;
  if (!state.initPromise) {
    state.initPromise = createDbInstance().catch((err) => {
      state.initPromise = undefined;
      throw err;
    });
  }
  return state.initPromise;
}

export async function resetDbForTests(): Promise<AppDb> {
  const state = globalForDb.__campiDbState!;
  if (state.pglite) {
    await state.pglite.close();
  }
  if (state.pool) {
    await state.pool.end();
  }
  state.db = undefined;
  state.pglite = undefined;
  state.pool = undefined;
  state.initPromise = undefined;
  return getDb();
}
