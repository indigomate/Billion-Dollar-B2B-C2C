-- DEPRECATED: Not applied at runtime. Canonical schema is src/db/schema.ts + drizzle/*.sql migrations.
-- HIDI PostgreSQL Post-Relational Schema definition
-- This represents the active target SQL schema for the Seeker and Earner database platform.

-- 1. PROFILES DATA OBJECT (Extended Authentication Users)
CREATE TYPE sub_status AS ENUM ('free', 'plus_subscriber');

CREATE TABLE IF NOT EXISTS profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    email TEXT NOT NULL UNIQUE,
    account_type TEXT NOT NULL CHECK (account_type IN ('seeker', 'earner')),
    current_company TEXT,
    profile_verified BOOLEAN DEFAULT FALSE,
    success_score INTEGER DEFAULT 100 CHECK (success_score >= 0 AND success_score <= 100),
    subscription_status sub_status DEFAULT 'free',
    badge_visible BOOLEAN DEFAULT FALSE,
    maximum_video_bytes BIGINT DEFAULT 52428800,
    char_limit_multiplier INTEGER DEFAULT 1
);

-- 2. INTAKE_BLUEPRINTS DATA OBJECT 
CREATE TABLE IF NOT EXISTS intake_blueprints (
    blueprint_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    guide_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    role_title TEXT NOT NULL,
    company_name TEXT NOT NULL,
    destination_country TEXT NOT NULL,
    blueprint_document_url TEXT,
    blueprint_status TEXT DEFAULT 'active' CHECK (blueprint_status IN ('active', 'archived', 'pending'))
);

-- 3. ENGAGEMENTS & APPLICANT REVIEWS MATRIX (The Freelance Loop)
CREATE TABLE IF NOT EXISTS engagements (
    engagement_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    seeker_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    earner_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    scheduling_url TEXT NOT NULL,
    booking_type TEXT NOT NULL,
    milestone_status TEXT NOT NULL DEFAULT 'application_submitted' CHECK (
        milestone_status IN ('application_submitted', 'cv_passed_screener', 'interview_secured', 'offer_extended')
    ),
    review_stars INTEGER CHECK (review_stars >= 1 AND review_stars <= 5),
    review_text_feedback TEXT,
    gross_booking NUMERIC(10, 2) DEFAULT 0,
    transaction_fee NUMERIC(10, 2) DEFAULT 0,
    platform_take_rate NUMERIC(10, 2) DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Financial Calculations Trigger
CREATE OR REPLACE FUNCTION public.set_engagement_fees()
RETURNS TRIGGER 
SECURITY DEFINER
SET search_path = ''
LANGUAGE plpgsql AS $$
DECLARE
    earner_sub_status public.sub_status;
BEGIN
    SELECT subscription_status INTO earner_sub_status FROM public.profiles WHERE id = NEW.earner_id;
    
    IF earner_sub_status = 'free'::public.sub_status THEN
        NEW.platform_take_rate := 0.30;
        NEW.transaction_fee := (NEW.gross_booking * 0.03) + 0.30;
    ELSIF earner_sub_status = 'plus_subscriber'::public.sub_status THEN
        NEW.platform_take_rate := 0.20;
        NEW.transaction_fee := 0;
    END IF;
    
    RETURN NEW;
END;
$$;

CREATE TRIGGER calculate_transaction_fee_trigger
BEFORE INSERT OR UPDATE OF gross_booking ON public.engagements
FOR EACH ROW
EXECUTE FUNCTION public.set_engagement_fees();

-- 4. SECURITY ROW LEVEL POLICIES (RLS) FOR POSTGRESQL (CRITICAL MAPPING)
-- Turn on Row Level Security.
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE intake_blueprints ENABLE ROW LEVEL SECURITY;
ALTER TABLE engagements ENABLE ROW LEVEL SECURITY;

-- Profiles Policies
CREATE POLICY "Allow users to read their own profiles" ON profiles
    FOR SELECT TO authenticated
    USING (id = auth.uid());

CREATE POLICY "Allow users to insert/update their own profile" ON profiles
    FOR INSERT TO authenticated
    WITH CHECK (id = auth.uid());

CREATE POLICY "Allow users to update non-restricted fields of their own profile" ON profiles
    FOR UPDATE TO authenticated
    USING (id = auth.uid());

-- Intake Blueprints Policies
CREATE POLICY "Public read policy for all active blueprints" ON intake_blueprints
    FOR SELECT TO authenticated
    USING (blueprint_status = 'active');

CREATE POLICY "Allow only guide owners to manage their blueprints" ON intake_blueprints
    FOR ALL TO authenticated
    USING (guide_id = auth.uid())
    WITH CHECK (guide_id = auth.uid());

-- Engagements Policies
CREATE POLICY "Allow participants to read/manage their engagements" ON engagements
    FOR SELECT TO authenticated
    USING (seeker_id = auth.uid() OR earner_id = auth.uid());

CREATE POLICY "Allow seekers to create engagements with earners" ON engagements
    FOR INSERT TO authenticated
    WITH CHECK (seeker_id = auth.uid());

CREATE POLICY "Allow participants to update milestone details" ON engagements
    FOR UPDATE TO authenticated
    USING (seeker_id = auth.uid() OR earner_id = auth.uid());
