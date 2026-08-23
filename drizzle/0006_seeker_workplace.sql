ALTER TABLE profiles ADD COLUMN IF NOT EXISTS consultation_rate_cents integer;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS scheduling_url text;
