BEGIN;
-- Each topic has at most one pending alert per member. No message bodies,
-- photos, exercise details, usernames or group names are copied here.
CREATE TABLE IF NOT EXISTS gb_crew_alerts (
  recipient integer NOT NULL REFERENCES gb_handles(profile_id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('direct','friend','invite','chat','plan','session','challenge')),
  topic integer NOT NULL,
  actor integer NOT NULL REFERENCES gb_handles(profile_id) ON DELETE CASCADE,
  source integer,
  id serial UNIQUE NOT NULL,
  PRIMARY KEY(recipient,kind,topic),
  CHECK(recipient<>actor)
);
CREATE INDEX IF NOT EXISTS gb_alert_recency ON gb_crew_alerts(recipient,id DESC);
-- Crew delivery is separately opted in on each device. A robot reminder
-- subscription by itself never enables social notifications.
CREATE TABLE IF NOT EXISTS gb_crew_devices (
  endpoint text PRIMARY KEY,
  profile_id integer NOT NULL REFERENCES gb_handles(profile_id) ON DELETE CASCADE,
  keys jsonb NOT NULL,
  lang text NOT NULL CHECK (lang IN ('fr','en')),
  last_push timestamptz
);
CREATE INDEX IF NOT EXISTS gb_crew_subscriptions ON gb_crew_devices(profile_id);
COMMIT;
