BEGIN;
-- Only new tables. No changes to existing friendships, groups or posts.
CREATE TABLE IF NOT EXISTS gb_direct_messages (
  id serial PRIMARY KEY,
  sender integer NOT NULL REFERENCES gb_handles(profile_id),
  recipient integer NOT NULL REFERENCES gb_handles(profile_id),
  nonce uuid NOT NULL,
  body text NOT NULL CHECK (char_length(body) <= 350),
  created timestamptz NOT NULL DEFAULT now(),
  hidden boolean NOT NULL DEFAULT false,
  reported boolean NOT NULL DEFAULT false,
  seen boolean NOT NULL DEFAULT false,
  UNIQUE (sender, nonce),
  CHECK (sender <> recipient)
);
CREATE INDEX IF NOT EXISTS gb_direct_pair ON gb_direct_messages
  (least(sender,recipient),greatest(sender,recipient),id DESC) WHERE NOT hidden;
CREATE INDEX IF NOT EXISTS gb_direct_unread ON gb_direct_messages (recipient,sender)
  WHERE NOT hidden AND NOT seen;

CREATE TABLE IF NOT EXISTS gb_crew_invites (
  crew integer NOT NULL REFERENCES gb_crews(id),
  invitee integer NOT NULL REFERENCES gb_handles(profile_id),
  expires timestamptz NOT NULL DEFAULT now()+interval '7 days',
  PRIMARY KEY (crew,invitee)
);
CREATE INDEX IF NOT EXISTS gb_invitee ON gb_crew_invites (invitee,expires);
COMMIT;
