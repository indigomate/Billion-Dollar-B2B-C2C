-- ====================================================================
-- UNIFIED SUPABASE SCHEMA FOR HIDI BACKEND PLATFORM
-- ====================================================================
-- This SQL script contains the complete, production-ready schema for your
-- Supabase database. It unites the Drizzle ORM definition and the custom
-- production PostgreSQL schema to ensure flawless operation.
--
-- INSTRUCTIONS:
-- 1. Go to your Supabase Project Dashboard (https://supabase.com).
-- 2. Open the "SQL Editor" from the left menu.
-- 3. Click "New Query" and paste the entire contents of this file.
-- 4. Click "Run" to initialize all tables, types, triggers, and security policies.
-- ====================================================================

-- --------------------------------------------------------------------
-- 1. ENUMS & EXTENSIONS
-- --------------------------------------------------------------------
-- Enable UUID extension if not already present
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Define subscription status enum
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'sub_status') THEN
        CREATE TYPE sub_status AS ENUM ('free', 'plus_subscriber');
    END IF;
END $$;

-- --------------------------------------------------------------------
-- 2. PROFILES TABLE
-- --------------------------------------------------------------------
-- We use TEXT for the ID to seamlessly accommodate Firebase string UIDs,
-- Supabase Auth UIDs, or mock testing user accounts.
CREATE TABLE IF NOT EXISTS public.profiles (
    id TEXT PRIMARY KEY,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    email TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL DEFAULT 'HIDI User',
    account_type TEXT NOT NULL CHECK (account_type IN ('seeker', 'earner')),
    current_company TEXT,
    profile_verified BOOLEAN DEFAULT FALSE NOT NULL,
    success_score INTEGER DEFAULT 100 NOT NULL CHECK (success_score >= 0 AND success_score <= 100),
    subscription_status sub_status DEFAULT 'free' NOT NULL,
    badge_visible BOOLEAN DEFAULT FALSE NOT NULL,
    maximum_video_bytes BIGINT DEFAULT 52428800 NOT NULL, -- 50 MB default
    char_limit_multiplier INTEGER DEFAULT 1 NOT NULL,
    is_first_time_onboarding BOOLEAN DEFAULT TRUE NOT NULL
);

-- --------------------------------------------------------------------
-- 3. INTAKE BLUEPRINTS TABLE
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.intake_blueprints (
    blueprint_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    guide_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    role_title TEXT NOT NULL,
    company_name TEXT NOT NULL,
    destination_country TEXT NOT NULL,
    blueprint_document_url TEXT,
    blueprint_status TEXT DEFAULT 'active' NOT NULL CHECK (blueprint_status IN ('active', 'archived', 'pending')),
    
    -- Additional metadata from drizzle mapping
    description_text TEXT,
    industry_track TEXT,
    sponsorship_required BOOLEAN DEFAULT FALSE,
    is_anonymized BOOLEAN DEFAULT TRUE,
    token_price NUMERIC(10, 2) DEFAULT 0.00,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- --------------------------------------------------------------------
-- 4. ENGAGEMENTS & TRANSACTIONS TABLE
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.engagements (
    engagement_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    seeker_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    earner_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    blueprint_id UUID REFERENCES public.intake_blueprints(blueprint_id) ON DELETE SET NULL,
    scheduling_url TEXT NOT NULL,
    booking_type TEXT NOT NULL,
    milestone_status TEXT NOT NULL DEFAULT 'application_submitted' CHECK (
        milestone_status IN ('application_submitted', 'cv_passed_screener', 'interview_secured', 'offer_extended')
    ),
    review_stars INTEGER CHECK (review_stars >= 1 AND review_stars <= 5),
    review_text_feedback TEXT,
    
    -- Financial tracking attributes
    gross_booking NUMERIC(10, 2) DEFAULT 0.00,
    transaction_fee NUMERIC(10, 2) DEFAULT 0.00,
    platform_take_rate NUMERIC(10, 2) DEFAULT 0.00,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- --------------------------------------------------------------------
-- 4b. ROBUST SCHEMA EVOLUTION MIGRATIONS (CRITICAL FOR PRE-EXISTING TABLES)
-- --------------------------------------------------------------------
-- Since 'CREATE TABLE IF NOT EXISTS' does not add missing columns to pre-existing tables,
-- we run these alter commands to ensure your existing database matches the latest structure.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now());
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS full_name TEXT DEFAULT 'HIDI User';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS account_type TEXT CHECK (account_type IN ('seeker', 'earner'));
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS current_company TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS profile_verified BOOLEAN DEFAULT FALSE;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS success_score INTEGER DEFAULT 100 CHECK (success_score >= 0 AND success_score <= 100);
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS subscription_status sub_status DEFAULT 'free';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS badge_visible BOOLEAN DEFAULT FALSE;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS maximum_video_bytes BIGINT DEFAULT 52428800;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS char_limit_multiplier INTEGER DEFAULT 1;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_first_time_onboarding BOOLEAN DEFAULT TRUE;

ALTER TABLE public.intake_blueprints ADD COLUMN IF NOT EXISTS description_text TEXT;
ALTER TABLE public.intake_blueprints ADD COLUMN IF NOT EXISTS industry_track TEXT;
ALTER TABLE public.intake_blueprints ADD COLUMN IF NOT EXISTS sponsorship_required BOOLEAN DEFAULT FALSE;
ALTER TABLE public.intake_blueprints ADD COLUMN IF NOT EXISTS is_anonymized BOOLEAN DEFAULT TRUE;
ALTER TABLE public.intake_blueprints ADD COLUMN IF NOT EXISTS token_price NUMERIC(10, 2) DEFAULT 0.00;

ALTER TABLE public.engagements ADD COLUMN IF NOT EXISTS gross_booking NUMERIC(10, 2) DEFAULT 0.00;
ALTER TABLE public.engagements ADD COLUMN IF NOT EXISTS transaction_fee NUMERIC(10, 2) DEFAULT 0.00;
ALTER TABLE public.engagements ADD COLUMN IF NOT EXISTS platform_take_rate NUMERIC(10, 2) DEFAULT 0.00;


-- --------------------------------------------------------------------
-- 5. AUTOMATED TRANSACTION FEES & COMMISSION TRIGGER
-- --------------------------------------------------------------------
-- Automatically calculates take rate and transaction fee percentages
-- dynamically on insertion/updates depending on whether the earner is
-- a free user (30% take rate + 3% + $0.30 fee) or a Plus subscriber
-- (20% take rate with zero additional processing fees).
CREATE OR REPLACE FUNCTION public.set_engagement_fees()
RETURNS TRIGGER 
SECURITY DEFINER
SET search_path = ''
LANGUAGE plpgsql AS $$
DECLARE
    earner_sub_status public.sub_status;
BEGIN
    SELECT subscription_status INTO earner_sub_status 
    FROM public.profiles 
    WHERE id = NEW.earner_id;
    
    IF earner_sub_status = 'free'::public.sub_status OR earner_sub_status IS NULL THEN
        NEW.platform_take_rate := 0.30;
        NEW.transaction_fee := (NEW.gross_booking * 0.03) + 0.30;
    ELSIF earner_sub_status = 'plus_subscriber'::public.sub_status THEN
        NEW.platform_take_rate := 0.20;
        NEW.transaction_fee := 0.00;
    END IF;
    
    RETURN NEW;
END;
$$;

-- Set up the trigger
DROP TRIGGER IF EXISTS calculate_transaction_fee_trigger ON public.engagements;
CREATE TRIGGER calculate_transaction_fee_trigger
BEFORE INSERT OR UPDATE OF gross_booking ON public.engagements
FOR EACH ROW
EXECUTE FUNCTION public.set_engagement_fees();

-- --------------------------------------------------------------------
-- 6. ROW LEVEL SECURITY (RLS) POLICIES
-- --------------------------------------------------------------------
-- Enable security controls across all entities
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.intake_blueprints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.engagements ENABLE ROW LEVEL SECURITY;

-- ==========================================
-- PROFILES POLICIES
-- ==========================================

-- 1. Public read access is permitted so seekers and earners can find each other
DROP POLICY IF EXISTS "Allow public read access to profiles" ON public.profiles;
CREATE POLICY "Allow public read access to profiles" ON public.profiles
    FOR SELECT USING (TRUE);

-- 2. Users can only insert their own profile
DROP POLICY IF EXISTS "Allow users to manage their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Allow users to insert their own profile" ON public.profiles;
CREATE POLICY "Allow users to insert their own profile" ON public.profiles
    FOR INSERT WITH CHECK (auth.uid()::text = id);

-- 3. Users can only update their own profile
DROP POLICY IF EXISTS "Allow users to update their own profile" ON public.profiles;
CREATE POLICY "Allow users to update their own profile" ON public.profiles
    FOR UPDATE USING (auth.uid()::text = id) WITH CHECK (auth.uid()::text = id);

-- 4. Users can only delete their own profile
DROP POLICY IF EXISTS "Allow users to delete their own profile" ON public.profiles;
CREATE POLICY "Allow users to delete their own profile" ON public.profiles
    FOR DELETE USING (auth.uid()::text = id);


-- ==========================================
-- INTAKE BLUEPRINTS POLICIES
-- ==========================================

-- 1. Anyone can view active blueprints; guides can also see their own non-active ones
DROP POLICY IF EXISTS "Allow public read access to active blueprints" ON public.intake_blueprints;
DROP POLICY IF EXISTS "Allow read access to active or owned blueprints" ON public.intake_blueprints;
CREATE POLICY "Allow read access to active or owned blueprints" ON public.intake_blueprints
    FOR SELECT USING (blueprint_status = 'active' OR guide_id = auth.uid()::text);

-- 2. Guides can only upload/insert blueprints belonging to themselves
DROP POLICY IF EXISTS "Allow guides to manage their own blueprints" ON public.intake_blueprints;
DROP POLICY IF EXISTS "Allow guides to insert their own blueprints" ON public.intake_blueprints;
CREATE POLICY "Allow guides to insert their own blueprints" ON public.intake_blueprints
    FOR INSERT WITH CHECK (guide_id = auth.uid()::text);

-- 3. Guides can only update their own blueprints
DROP POLICY IF EXISTS "Allow guides to update their own blueprints" ON public.intake_blueprints;
CREATE POLICY "Allow guides to update their own blueprints" ON public.intake_blueprints
    FOR UPDATE USING (guide_id = auth.uid()::text) WITH CHECK (guide_id = auth.uid()::text);

-- 4. Guides can only delete their own blueprints
DROP POLICY IF EXISTS "Allow guides to delete their own blueprints" ON public.intake_blueprints;
CREATE POLICY "Allow guides to delete their own blueprints" ON public.intake_blueprints
    FOR DELETE USING (guide_id = auth.uid()::text);


-- ==========================================
-- ENGAGEMENTS POLICIES
-- ==========================================

-- 1. Only participants (seeker or earner) can view an engagement
DROP POLICY IF EXISTS "Allow users to view engagements" ON public.engagements;
DROP POLICY IF EXISTS "Allow participants to view their engagements" ON public.engagements;
CREATE POLICY "Allow participants to view their engagements" ON public.engagements
    FOR SELECT USING (seeker_id = auth.uid()::text OR earner_id = auth.uid()::text);

-- 2. Seekers can only insert engagements where they are listed as the seeker
DROP POLICY IF EXISTS "Allow users to manage engagements" ON public.engagements;
DROP POLICY IF EXISTS "Allow seekers to create engagements" ON public.engagements;
CREATE POLICY "Allow seekers to create engagements" ON public.engagements
    FOR INSERT WITH CHECK (seeker_id = auth.uid()::text);

-- 3. Participants (seeker or earner) can update the milestones and reviews
DROP POLICY IF EXISTS "Allow participants to update their engagements" ON public.engagements;
CREATE POLICY "Allow participants to update their engagements" ON public.engagements
    FOR UPDATE USING (seeker_id = auth.uid()::text OR earner_id = auth.uid()::text) 
    WITH CHECK (seeker_id = auth.uid()::text OR earner_id = auth.uid()::text);

-- 4. Participants can delete their engagements (if required/permitted)
DROP POLICY IF EXISTS "Allow participants to delete their engagements" ON public.engagements;
CREATE POLICY "Allow participants to delete their engagements" ON public.engagements
    FOR DELETE USING (seeker_id = auth.uid()::text OR earner_id = auth.uid()::text);


-- ====================================================================
-- 7. SECURITY HARDENING (SUPABASE LINT FIXES)
-- ====================================================================
-- Revoke public/unauthenticated execution privileges on SECURITY DEFINER functions.
-- This ensures that utility SECURITY DEFINER functions (like rls_auto_enable)
-- cannot be invoked by anonymous API requests (anon) or standard users (authenticated)
-- via the REST RPC endpoint, resolving security warning 0028.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 
        FROM pg_proc p 
        JOIN pg_namespace n ON p.pronamespace = n.oid 
        WHERE n.nspname = 'public' AND p.proname = 'rls_auto_enable'
    ) THEN
        EXECUTE 'REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM anon, authenticated, public;';
    END IF;
END $$;


-- --------------------------------------------------------------------
-- 8. WAITLIST TABLE
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.waitlist (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT NOT NULL UNIQUE,
    full_name TEXT,
    role TEXT NOT NULL CHECK (role IN ('seeker', 'earner')),
    target_role TEXT,
    target_company TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.waitlist ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow anyone to join the waitlist" ON public.waitlist;
CREATE POLICY "Allow anyone to join the waitlist" ON public.waitlist
    FOR INSERT WITH CHECK (TRUE);

DROP POLICY IF EXISTS "Allow authenticated users to view waitlist" ON public.waitlist;
CREATE POLICY "Allow authenticated users to view waitlist" ON public.waitlist
    FOR SELECT USING (auth.role() = 'authenticated');

