BEGIN;
CREATE TABLE IF NOT EXISTS gb_handles (
 profile_id integer PRIMARY KEY REFERENCES user_profiles(id), code text NOT NULL UNIQUE,
 alias text NOT NULL, reminders boolean NOT NULL DEFAULT false
);
CREATE TABLE IF NOT EXISTS gb_links (
 sender integer NOT NULL REFERENCES gb_handles(profile_id), recipient integer NOT NULL REFERENCES gb_handles(profile_id),
 accepted boolean NOT NULL DEFAULT false, CHECK(sender<>recipient), PRIMARY KEY(sender,recipient)
);
-- A removable card in either direction, never a public timeline.
ALTER TABLE gb_links ADD COLUMN IF NOT EXISTS from_sender jsonb;
ALTER TABLE gb_links ADD COLUMN IF NOT EXISTS from_recipient jsonb;
CREATE UNIQUE INDEX IF NOT EXISTS gb_pair ON gb_links(least(sender,recipient),greatest(sender,recipient));
CREATE TABLE IF NOT EXISTS gb_blocks (
 actor integer REFERENCES gb_handles(profile_id), target integer REFERENCES gb_handles(profile_id),
 CHECK(actor<>target), PRIMARY KEY(actor,target)
);
CREATE TABLE IF NOT EXISTS gb_crews (
 id serial PRIMARY KEY, creator integer NOT NULL REFERENCES gb_handles(profile_id), title text NOT NULL,
 emblem text NOT NULL, code text UNIQUE, expires timestamptz NOT NULL DEFAULT now()+interval '7 days'
);
CREATE TABLE IF NOT EXISTS gb_members (
 crew integer REFERENCES gb_crews(id), member integer REFERENCES gb_handles(profile_id), joined timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(crew,member)
);
CREATE INDEX IF NOT EXISTS gb_member_lookup ON gb_members(member);
CREATE TABLE IF NOT EXISTS gb_posts (
 id serial PRIMARY KEY, crew integer NOT NULL REFERENCES gb_crews(id), author integer NOT NULL REFERENCES gb_handles(profile_id),
 kind text NOT NULL, body text NOT NULL, card jsonb, parent integer REFERENCES gb_posts(id),
 starts timestamptz, hidden boolean NOT NULL DEFAULT false, created timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS gb_feed ON gb_posts(crew,id DESC);
CREATE INDEX IF NOT EXISTS gb_post_rate ON gb_posts(author,created);
CREATE TABLE IF NOT EXISTS gb_attendance (
 post integer REFERENCES gb_posts(id), member integer REFERENCES gb_handles(profile_id),
 response text NOT NULL, goal text NOT NULL DEFAULT '', reminded boolean NOT NULL DEFAULT false, PRIMARY KEY(post,member)
);
CREATE TABLE IF NOT EXISTS gb_reactions (
 post integer REFERENCES gb_posts(id), member integer REFERENCES gb_handles(profile_id), reaction text NOT NULL,
 PRIMARY KEY(post,member)
);
CREATE TABLE IF NOT EXISTS gb_reports (
 post integer REFERENCES gb_posts(id), member integer REFERENCES gb_handles(profile_id),
 created timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(post,member)
);
CREATE TABLE IF NOT EXISTS gb_media (
 post integer PRIMARY KEY REFERENCES gb_posts(id), mime text NOT NULL, bytes bytea NOT NULL,
 CHECK (octet_length(bytes)<=2500000)
);
CREATE TABLE IF NOT EXISTS gb_limits (
 actor integer REFERENCES gb_handles(profile_id), bucket timestamptz, count integer NOT NULL DEFAULT 1,
 PRIMARY KEY(actor,bucket)
);
ALTER TABLE gb_sessions ADD COLUMN IF NOT EXISTS shared_post integer REFERENCES gb_posts(id);
COMMIT;
