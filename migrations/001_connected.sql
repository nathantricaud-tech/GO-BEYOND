BEGIN;
CREATE TABLE IF NOT EXISTS gb_companions(
  profile_id integer PRIMARY KEY REFERENCES user_profiles(id),
  version integer NOT NULL DEFAULT 0,
  state jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS gb_events(
  id serial PRIMARY KEY, profile_id integer NOT NULL REFERENCES user_profiles(id),
  kind text NOT NULL, detail jsonb NOT NULL, at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS gb_events_period ON gb_events(profile_id,at);
CREATE TABLE IF NOT EXISTS gb_sessions(
  id uuid PRIMARY KEY, profile_id integer NOT NULL REFERENCES user_profiles(id),
  started timestamptz NOT NULL DEFAULT now(), paused timestamptz, ended timestamptz,
  rest_ms bigint NOT NULL DEFAULT 0, plan text NOT NULL DEFAULT ''
);
CREATE UNIQUE INDEX IF NOT EXISTS gb_one_active ON gb_sessions(profile_id) WHERE ended IS NULL;
CREATE TABLE IF NOT EXISTS gb_receipts(
  profile_id integer NOT NULL REFERENCES user_profiles(id), request_id uuid NOT NULL,
  session_id uuid REFERENCES gb_sessions(id), log_id integer, created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (profile_id, request_id)
);
CREATE INDEX IF NOT EXISTS gb_session_logs ON gb_receipts(session_id);
CREATE TABLE IF NOT EXISTS gb_memories(
  id serial PRIMARY KEY, profile_id integer NOT NULL REFERENCES user_profiles(id),
  kind text NOT NULL, card jsonb NOT NULL, at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS gb_memory_owner ON gb_memories(profile_id,id);
COMMIT;
