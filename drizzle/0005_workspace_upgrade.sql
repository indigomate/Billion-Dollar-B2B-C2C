-- Premium workspace upgrade: playbook sections, document cache, blueprint-linked chat
CREATE TABLE IF NOT EXISTS "blueprint_workspaces" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "seeker_id" text NOT NULL REFERENCES "profiles"("id"),
  "blueprint_id" text NOT NULL,
  "notes" text,
  "checklist" jsonb DEFAULT '[]'::jsonb,
  "ai_summary" text,
  "ai_chat" jsonb DEFAULT '[]'::jsonb,
  "folder_label" text,
  "extras" jsonb DEFAULT '{}'::jsonb,
  "updated_at" timestamptz DEFAULT now(),
  "created_at" timestamptz DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS "blueprint_workspaces_seeker_blueprint_uidx" ON "blueprint_workspaces" ("seeker_id", "blueprint_id");
CREATE INDEX IF NOT EXISTS "blueprint_workspaces_seeker_id_idx" ON "blueprint_workspaces" ("seeker_id");

ALTER TABLE "intake_blueprints" ADD COLUMN IF NOT EXISTS "playbook_sections" jsonb DEFAULT '[]'::jsonb;
ALTER TABLE "intake_blueprints" ADD COLUMN IF NOT EXISTS "document_text" text;

ALTER TABLE "conversations" ADD COLUMN IF NOT EXISTS "blueprint_id" uuid REFERENCES "intake_blueprints"("id");
ALTER TABLE "conversations" ADD COLUMN IF NOT EXISTS "context_label" text;
CREATE INDEX IF NOT EXISTS "conversations_blueprint_id_idx" ON "conversations" ("blueprint_id");
