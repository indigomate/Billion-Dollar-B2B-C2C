-- Consent-based earner intro requests (not chat). Messaging unlocks on accept.
CREATE TABLE IF NOT EXISTS "earner_intro_requests" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "seeker_id" text NOT NULL REFERENCES "profiles"("id"),
  "earner_id" text NOT NULL REFERENCES "profiles"("id"),
  "corridor" text,
  "goal" text NOT NULL,
  "brief" text NOT NULL,
  "status" text NOT NULL DEFAULT 'open',
  "conversation_id" uuid REFERENCES "conversations"("id"),
  "created_at" timestamptz DEFAULT now(),
  "updated_at" timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "earner_intro_requests_earner_id_idx"
  ON "earner_intro_requests" ("earner_id");
CREATE INDEX IF NOT EXISTS "earner_intro_requests_seeker_id_idx"
  ON "earner_intro_requests" ("seeker_id");
CREATE UNIQUE INDEX IF NOT EXISTS "earner_intro_requests_open_pair_uidx"
  ON "earner_intro_requests" ("seeker_id", "earner_id")
  WHERE "status" = 'open';
