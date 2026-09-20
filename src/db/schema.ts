import {
  pgTable,
  uuid,
  text,
  boolean,
  integer,
  timestamp,
  numeric,
  pgEnum,
  bigint,
  jsonb,
  uniqueIndex,
  index,
} from 'drizzle-orm/pg-core';

export const subStatusEnum = pgEnum('sub_status', ['free', 'plus_subscriber']);

export const profiles = pgTable(
  'profiles',
  {
    id: text('id').primaryKey(), // Firebase UID
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
    email: text('email').notNull().unique(),
    fullName: text('full_name').notNull(),
    accountType: text('account_type').notNull(), // 'seeker' | 'earner' | 'legal_partner'
    currentCompany: text('current_company'),
    profileVerified: boolean('profile_verified').default(false),
    successScore: integer('success_score').default(100),
    subscriptionStatus: subStatusEnum('subscription_status').default('free'),
    badgeVisible: boolean('badge_visible').default(false),
    maximumVideoBytes: bigint('maximum_video_bytes', { mode: 'number' }).default(52428800),
    charLimitMultiplier: integer('char_limit_multiplier').default(1),
    isFirstTimeOnboarding: boolean('is_first_time_onboarding').default(true),
    onboardingData: jsonb('onboarding_data'),
    /** Stripe Connect Express account id for earner payouts */
    stripeConnectAccountId: text('stripe_connect_account_id'),
    /** Optional consultation fee in cents (null = free booking) */
    consultationRateCents: integer('consultation_rate_cents'),
    /** Earner scheduling link (Calendly, Google Meet, etc.) */
    schedulingUrl: text('scheduling_url'),
    /** Earner can pause new consultation bookings without touching rate/link */
    acceptingBookings: boolean('accepting_bookings').notNull().default(true),
    stripeCustomerId: text('stripe_customer_id'),
    stripeSubscriptionId: text('stripe_subscription_id'),
    subscriptionPeriodEnd: timestamp('subscription_period_end', { withTimezone: true }),
    subscriptionPeriodStart: timestamp('subscription_period_start', { withTimezone: true }),
    /** seeker: free|starter|pro|premium; legal: legal_solo|legal_featured */
    subscriptionPlan: text('subscription_plan').default('free'),
    cancelAtPeriodEnd: boolean('cancel_at_period_end').default(false),
    isCoreEarner: boolean('is_core_earner').default(false),
    monthlyGuaranteeAmountCents: integer('monthly_guarantee_amount_cents'),
    /** Corridor job emails every 3 days. False = send. */
    jobDigestOptOut: boolean('job_digest_opt_out').notNull().default(false),
    lastJobDigestAt: timestamp('last_job_digest_at', { withTimezone: true }),
    /** Corridor visa + job-procedure briefs. False = send. */
    educationOptOut: boolean('education_opt_out').notNull().default(false),
    lastEducationAt: timestamp('last_education_at', { withTimezone: true }),
    /** One-shot apology after the verify-token onboarding save bug. */
    onboardingRecoverySentAt: timestamp('onboarding_recovery_sent_at', { withTimezone: true }),
    /** Public invite code for corridor join links. */
    referralCode: text('referral_code'),
    /** Set once from a join ?ref= code. Credit fires on first paid Starter+. */
    referredByUserId: text('referred_by_user_id'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [
    index('profiles_account_type_idx').on(t.accountType),
    index('profiles_stripe_customer_idx').on(t.stripeCustomerId),
    index('profiles_stripe_subscription_idx').on(t.stripeSubscriptionId),
    index('profiles_job_digest_due_idx').on(t.accountType, t.isFirstTimeOnboarding, t.jobDigestOptOut, t.lastJobDigestAt),
    index('profiles_education_due_idx').on(t.accountType, t.isFirstTimeOnboarding, t.educationOptOut, t.lastEducationAt),
    uniqueIndex('profiles_referral_code_uidx').on(t.referralCode),
    index('profiles_referred_by_idx').on(t.referredByUserId),
  ]
);

export const intakeBlueprints = pgTable(
  'intake_blueprints',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    earnerId: text('earner_id')
      .references(() => profiles.id)
      .notNull(),
    title: text('title').notNull(),
    descriptionText: text('description_text'),
    industryTrack: text('industry_track').notNull().default('general'),
    targetCountry: text('target_country').notNull().default('global'),
    companyName: text('company_name'),
    roleTitle: text('role_title'),
    sponsorshipRequired: boolean('sponsorship_required').default(false),
    documentUrl: text('document_url'),
    /** Cached parsed playbook sections from blueprint document */
    playbookSections: jsonb('playbook_sections').default([]),
    /** Cached document text for AI (truncated) */
    documentText: text('document_text'),
    isAnonymized: boolean('is_anonymized').default(true),
    tokenPrice: numeric('token_price', { precision: 10, scale: 2 }).default('0.00'),
    /** pending (awaiting manual review) | active | rejected | archived */
    status: text('status').notNull().default('pending'),
    /** Structured placement facts + private proof link (see lib/blueprint-submission) */
    submission: jsonb('submission').default({}),
    reviewerNotes: text('reviewer_notes'),
    submittedAt: timestamp('submitted_at', { withTimezone: true }).defaultNow(),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    /** Seeker detail views (non-owner), for the earner's conversion stats */
    viewCount: integer('view_count').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [
    index('blueprints_earner_id_idx').on(t.earnerId),
    index('blueprints_status_idx').on(t.status),
    index('blueprints_status_created_idx').on(t.status, t.createdAt),
  ]
);

export const engagements = pgTable(
  'engagements',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    seekerId: text('seeker_id')
      .references(() => profiles.id)
      .notNull(),
    earnerId: text('earner_id')
      .references(() => profiles.id)
      .notNull(),
    blueprintId: uuid('blueprint_id').references(() => intakeBlueprints.id),
    status: text('status').default('pending'),
    schedulingUrl: text('scheduling_url'),
    bookingType: text('booking_type'),
    milestoneStatus: text('milestone_status').default('application_submitted'),
    /** PRD v2 §6 — 8-stage seeker pipeline */
    pipelineStage: text('pipeline_stage').default('corridor_match'),
    escrowAmount: numeric('escrow_amount', { precision: 10, scale: 2 }).default('0.00'),
    reviewStars: integer('review_stars'),
    reviewTextFeedback: text('review_text_feedback'),
    grossBooking: numeric('gross_booking', { precision: 10, scale: 2 }).default('0.00'),
    transactionFee: numeric('transaction_fee', { precision: 10, scale: 2 }).default('0.00'),
    platformTakeRate: numeric('platform_take_rate', { precision: 10, scale: 2 }).default('0.00'),
    saleId: uuid('sale_id').references(() => sales.id),
    actionPlan: text('action_plan'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [
    index('engagements_seeker_id_idx').on(t.seekerId),
    index('engagements_earner_id_idx').on(t.earnerId),
  ]
);

export const savedBlueprints = pgTable(
  'saved_blueprints',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    seekerId: text('seeker_id')
      .references(() => profiles.id)
      .notNull(),
    blueprintId: text('blueprint_id').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [
    uniqueIndex('saved_blueprints_seeker_blueprint_uidx').on(t.seekerId, t.blueprintId),
    index('saved_blueprints_seeker_id_idx').on(t.seekerId),
  ]
);

export const walletLedger = pgTable(
  'wallet_ledger',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    seekerId: text('seeker_id')
      .references(() => profiles.id)
      .notNull(),
    entryType: text('entry_type').notNull(), // credit | debit
    /** Token amount (legacy rows may use usd_legacy unit with old cent values). */
    amountCents: integer('amount_cents').notNull(),
    currency: text('currency').default('USD'),
    ledgerUnit: text('ledger_unit').default('tokens'),
    description: text('description'),
    referenceType: text('reference_type'), // sale | refund | bonus | adjustment | topup | token_spend
    referenceId: text('reference_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [
    index('wallet_ledger_seeker_id_idx').on(t.seekerId),
    index('wallet_ledger_seeker_ref_idx').on(t.seekerId, t.referenceType, t.referenceId),
  ]
);

export const jobOpportunities = pgTable(
  'job_opportunities',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    source: text('source').notNull(),
    externalId: text('external_id').notNull(),
    title: text('title').notNull(),
    company: text('company'),
    location: text('location'),
    remoteFlag: boolean('remote_flag').default(false).notNull(),
    applyUrl: text('apply_url').notNull(),
    description: text('description'),
    tags: text('tags').array().default([]),
    occupationFamily: text('occupation_family'),
    postedAt: timestamp('posted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [
    uniqueIndex('job_opportunities_source_external_uidx').on(t.source, t.externalId),
    index('job_opportunities_location_idx').on(t.location),
    index('job_opportunities_posted_idx').on(t.postedAt),
    index('job_opportunities_posted_created_idx').on(t.postedAt, t.createdAt),
    index('job_opportunities_family_idx').on(t.occupationFamily),
  ]
);

export const jobReports = pgTable(
  'job_reports',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    seekerId: text('seeker_id')
      .references(() => profiles.id)
      .notNull(),
    jobId: uuid('job_id')
      .references(() => jobOpportunities.id)
      .notNull(),
    matchScore: integer('match_score'),
    verdict: text('verdict').notNull().default('maybe'),
    payload: jsonb('payload').notNull().default({}),
    markdown: text('markdown').notNull().default(''),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [
    uniqueIndex('job_reports_seeker_job_uidx').on(t.seekerId, t.jobId),
    index('job_reports_seeker_id_idx').on(t.seekerId),
  ]
);

export const jobCvs = pgTable(
  'job_cvs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    seekerId: text('seeker_id')
      .references(() => profiles.id)
      .notNull(),
    jobId: uuid('job_id')
      .references(() => jobOpportunities.id)
      .notNull(),
    sourceText: text('source_text').notNull().default(''),
    parsed: jsonb('parsed').default({}),
    document: jsonb('document').notNull().default({}),
    markdown: text('markdown').notNull().default(''),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [
    uniqueIndex('job_cvs_seeker_job_uidx').on(t.seekerId, t.jobId),
    index('job_cvs_seeker_id_idx').on(t.seekerId),
  ]
);

export const seekerCvVault = pgTable('seeker_cv_vault', {
  seekerId: text('seeker_id')
    .references(() => profiles.id)
    .primaryKey(),
  sourceText: text('source_text').notNull(),
  parsed: jsonb('parsed').default({}),
  /** Editable master CV (TailoredCvDocument shape); tailored job CVs derive from it */
  document: jsonb('document').default({}),
  fileName: text('file_name'),
  fileType: text('file_type'),
  fileSize: integer('file_size'),
  /** Last computed CvHealth */
  health: jsonb('health').default({}),
  /** Bumps on every upload or save */
  version: integer('version').notNull().default(1),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
});

export const jobApplications = pgTable(
  'job_applications',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    seekerId: text('seeker_id')
      .references(() => profiles.id)
      .notNull(),
    jobId: uuid('job_id')
      .references(() => jobOpportunities.id)
      .notNull(),
    status: text('status').notNull().default('applied'),
    reportId: uuid('report_id').references(() => jobReports.id),
    cvId: uuid('cv_id').references(() => jobCvs.id),
    applyUrl: text('apply_url'),
    notes: text('notes'),
    coverLetter: text('cover_letter'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [
    uniqueIndex('job_applications_seeker_job_uidx').on(t.seekerId, t.jobId),
    index('job_applications_seeker_id_idx').on(t.seekerId),
  ]
);

export const seekerReferrals = pgTable(
  'seeker_referrals',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    referrerId: text('referrer_id')
      .references(() => profiles.id)
      .notNull(),
    refereeId: text('referee_id')
      .references(() => profiles.id)
      .notNull(),
    planId: text('plan_id').notNull(),
    referrerCredited: boolean('referrer_credited').notNull().default(false),
    refereeCredited: boolean('referee_credited').notNull().default(true),
    creditedAt: timestamp('credited_at', { withTimezone: true }).defaultNow(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [
    uniqueIndex('seeker_referrals_referee_uidx').on(t.refereeId),
    index('seeker_referrals_referrer_credited_idx').on(t.referrerId, t.referrerCredited, t.creditedAt),
  ]
);

export const jobDigestSends = pgTable(
  'job_digest_sends',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    seekerId: text('seeker_id')
      .references(() => profiles.id)
      .notNull(),
    jobId: uuid('job_id')
      .references(() => jobOpportunities.id)
      .notNull(),
    sentAt: timestamp('sent_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [
    uniqueIndex('job_digest_sends_seeker_job_uidx').on(t.seekerId, t.jobId),
    index('job_digest_sends_seeker_sent_idx').on(t.seekerId, t.sentAt),
  ]
);

export const educationGuides = pgTable(
  'education_guides',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull(),
    origin: text('origin').notNull(),
    destination: text('destination').notNull(),
    visaRoute: text('visa_route').notNull(),
    track: text('track').notNull(),
    title: text('title').notNull(),
    h1: text('h1').notNull(),
    description: text('description').notNull(),
    lastChecked: text('last_checked').notNull(),
    faqs: jsonb('faqs').notNull().default([]),
    relatedPlaybookSlugs: jsonb('related_playbook_slugs').notNull().default([]),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [
    uniqueIndex('education_guides_slug_uidx').on(t.slug),
    index('education_guides_corridor_idx').on(t.origin, t.destination, t.track),
  ]
);

export const educationModules = pgTable(
  'education_modules',
  {
    id: text('id').primaryKey(),
    guideId: text('guide_id')
      .references(() => educationGuides.id, { onDelete: 'cascade' })
      .notNull(),
    series: text('series').notNull(),
    kind: text('kind').notNull(),
    step: integer('step').notNull(),
    minPlan: text('min_plan').notNull(),
    subject: text('subject').notNull(),
    headline: text('headline').notNull(),
    teaser: text('teaser').notNull(),
    body: text('body').notNull(),
    procedure: text('procedure').notNull().default(''),
    ctaLabel: text('cta_label').notNull(),
    ctaPath: text('cta_path').notNull(),
    sources: jsonb('sources').notNull().default([]),
  },
  (t) => [index('education_modules_guide_step_idx').on(t.guideId, t.series, t.step)]
);

export const educationSends = pgTable(
  'education_sends',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    seekerId: text('seeker_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    moduleId: text('module_id').notNull(),
    sentAt: timestamp('sent_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [
    uniqueIndex('education_sends_seeker_module_uidx').on(t.seekerId, t.moduleId),
    index('education_sends_seeker_sent_idx').on(t.seekerId, t.sentAt),
  ]
);

export const educationChangeEvents = pgTable(
  'education_change_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    guideId: text('guide_id')
      .references(() => educationGuides.id, { onDelete: 'cascade' })
      .notNull(),
    headline: text('headline').notNull(),
    body: text('body').notNull(),
    sourceUrl: text('source_url'),
    detectedAt: timestamp('detected_at', { withTimezone: true }).defaultNow(),
    emailedAt: timestamp('emailed_at', { withTimezone: true }),
  },
  (t) => [index('education_change_events_guide_idx').on(t.guideId, t.detectedAt)]
);

export const payoutRequests = pgTable(
  'payout_requests',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    earnerId: text('earner_id')
      .references(() => profiles.id)
      .notNull(),
    amountCents: integer('amount_cents').notNull(),
    currency: text('currency').default('USD'),
    status: text('status').notNull().default('pending'), // pending | approved | paid | rejected
    stripeAccountRef: text('stripe_account_ref'),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
    processedAt: timestamp('processed_at', { withTimezone: true }),
  },
  (t) => [index('payout_requests_earner_id_idx').on(t.earnerId)]
);

export const lawyerInquiries = pgTable(
  'lawyer_inquiries',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    seekerId: text('seeker_id')
      .references(() => profiles.id)
      .notNull(),
    lawyerId: text('lawyer_id').references(() => profiles.id),
    corridor: text('corridor'),
    subject: text('subject'),
    message: text('message').notNull(),
    status: text('status').notNull().default('open'), // open | accepted | declined | closed
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [
    index('lawyer_inquiries_lawyer_id_idx').on(t.lawyerId),
    index('lawyer_inquiries_seeker_id_idx').on(t.seekerId),
  ]
);

export const verificationSubmissions = pgTable(
  'verification_submissions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    earnerId: text('earner_id')
      .references(() => profiles.id)
      .notNull(),
    linkedinUrl: text('linkedin_url'),
    cvDocumentUrl: text('cv_document_url'),
    calendlyUrl: text('calendly_url'),
    bio: text('bio'),
    documentUrls: jsonb('document_urls'),
    status: text('status').notNull().default('pending'), // pending | approved | rejected
    reviewerNotes: text('reviewer_notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [index('verification_submissions_earner_id_idx').on(t.earnerId)]
);

export const conversations = pgTable(
  'conversations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    participantA: text('participant_a')
      .references(() => profiles.id)
      .notNull(),
    participantB: text('participant_b')
      .references(() => profiles.id)
      .notNull(),
    subject: text('subject'),
    blueprintId: uuid('blueprint_id').references(() => intakeBlueprints.id),
    contextLabel: text('context_label'),
    lastMessageAt: timestamp('last_message_at', { withTimezone: true }).defaultNow(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [
    index('conversations_participant_a_idx').on(t.participantA),
    index('conversations_participant_b_idx').on(t.participantB),
    index('conversations_blueprint_id_idx').on(t.blueprintId),
    uniqueIndex('conversations_pair_uidx').on(t.participantA, t.participantB),
  ]
);

export const chatMessages = pgTable(
  'chat_messages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    conversationId: uuid('conversation_id')
      .references(() => conversations.id)
      .notNull(),
    senderId: text('sender_id')
      .references(() => profiles.id)
      .notNull(),
    body: text('body').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [index('chat_messages_conversation_id_idx').on(t.conversationId)]
);

export const waitlist = pgTable(
  'waitlist',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    email: text('email').notNull().unique(),
    fullName: text('full_name'),
    role: text('role').notNull(), // 'seeker' | 'earner' | 'legal_partner'
    targetRole: text('target_role'),
    targetCompany: text('target_company'),
    corridorId: text('corridor_id'),
    originCountry: text('origin_country'),
    destinationCountry: text('destination_country'),
    visaCategory: text('visa_category'),
    firmName: text('firm_name'),
    barNumber: text('bar_number'),
    jurisdiction: text('jurisdiction'),
    status: text('status').notNull().default('pending'), // pending | invited | redeemed
    inviteCode: text('invite_code'),
    invitedAt: timestamp('invited_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [
    index('waitlist_role_idx').on(t.role),
    index('waitlist_created_at_idx').on(t.createdAt),
  ]
);

export const sales = pgTable(
  'sales',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    seekerId: text('seeker_id')
      .references(() => profiles.id)
      .notNull(),
    earnerId: text('earner_id'),
    blueprintId: text('blueprint_id').notNull(),
    blueprintTitle: text('blueprint_title'),
    amount: numeric('amount', { precision: 10, scale: 2 }).notNull().default('0.00'),
    currency: text('currency').default('USD'),
    provider: text('provider').notNull(), // paddle | stripe | sandbox
    providerTransactionId: text('provider_transaction_id').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [
    index('sales_seeker_id_idx').on(t.seekerId),
    index('sales_earner_id_idx').on(t.earnerId),
    uniqueIndex('sales_provider_tx_uidx').on(t.provider, t.providerTransactionId),
  ]
);

export const entitlements = pgTable(
  'entitlements',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    seekerId: text('seeker_id')
      .references(() => profiles.id)
      .notNull(),
    blueprintId: text('blueprint_id').notNull(),
    saleId: uuid('sale_id').references(() => sales.id),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [uniqueIndex('entitlements_seeker_blueprint_uidx').on(t.seekerId, t.blueprintId)]
);

export const blueprintWorkspaces = pgTable(
  'blueprint_workspaces',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    seekerId: text('seeker_id')
      .references(() => profiles.id)
      .notNull(),
    blueprintId: text('blueprint_id').notNull(),
    notes: text('notes'),
    checklist: jsonb('checklist').default([]),
    aiSummary: text('ai_summary'),
    aiChat: jsonb('ai_chat').default([]),
    folderLabel: text('folder_label'),
    extras: jsonb('extras').default({}),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [
    uniqueIndex('blueprint_workspaces_seeker_blueprint_uidx').on(t.seekerId, t.blueprintId),
    index('blueprint_workspaces_seeker_id_idx').on(t.seekerId),
  ]
);

export const escrow = pgTable(
  'escrow',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    publicId: text('public_id').notNull().unique(),
    guideId: text('guide_id').notNull(),
    seekerId: text('seeker_id').notNull(),
    amountCents: integer('amount_cents').notNull(),
    earnerPayoutCents: integer('earner_payout_cents').notNull(),
    platformFeeCents: integer('platform_fee_cents').notNull(),
    status: text('status').notNull().default('held_in_escrow'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
    releasedAt: timestamp('released_at', { withTimezone: true }),
  },
  (t) => [
    index('escrow_seeker_id_idx').on(t.seekerId),
    index('escrow_guide_id_idx').on(t.guideId),
  ]
);

export const processedWebhookEvents = pgTable('processed_webhook_events', {
  id: text('id').primaryKey(),
  provider: text('provider').notNull(),
  eventType: text('event_type'),
  processedAt: timestamp('processed_at', { withTimezone: true }).defaultNow(),
});

export const adminAuditLog = pgTable(
  'admin_audit_log',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    actorEmail: text('actor_email').notNull(),
    action: text('action').notNull(),
    targetType: text('target_type'),
    targetId: text('target_id'),
    metadata: jsonb('metadata').default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [index('admin_audit_log_created_at_idx').on(t.createdAt)]
);

export const subscriptionUsage = pgTable(
  'subscription_usage',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id')
      .references(() => profiles.id)
      .notNull(),
    periodStart: timestamp('period_start', { withTimezone: true }).notNull(),
    periodEnd: timestamp('period_end', { withTimezone: true }).notNull(),
    blueprintUnlocksUsed: integer('blueprint_unlocks_used').notNull().default(0),
    insiderSessionsUsed: integer('insider_sessions_used').notNull().default(0),
    tokensUsed: integer('tokens_used').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [
    uniqueIndex('subscription_usage_user_period_uidx').on(t.userId, t.periodStart),
    index('subscription_usage_user_id_idx').on(t.userId),
  ]
);

export const earnerPayoutLedger = pgTable(
  'earner_payout_ledger',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    earnerId: text('earner_id')
      .references(() => profiles.id)
      .notNull(),
    sourceType: text('source_type').notNull(), // blueprint | insider_session | consultation | guarantee_topup
    sourceId: text('source_id'),
    saleId: uuid('sale_id').references(() => sales.id),
    chargedCents: integer('charged_cents').notNull().default(0),
    earnerRateBps: integer('earner_rate_bps').notNull(),
    earnerAmountCents: integer('earner_amount_cents').notNull(),
    monthTransactionNumber: integer('month_transaction_number').notNull(),
    calendarMonth: text('calendar_month').notNull(), // YYYY-MM
    eligibleAt: timestamp('eligible_at', { withTimezone: true }).notNull(),
    stripeTransferId: text('stripe_transfer_id'),
    status: text('status').notNull().default('pending_hold'), // pending_hold | eligible | transferred | carried | void
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [
    index('earner_payout_ledger_earner_id_idx').on(t.earnerId),
    index('earner_payout_ledger_month_idx').on(t.earnerId, t.calendarMonth),
    index('earner_payout_ledger_status_idx').on(t.status),
  ]
);

export const notifications = pgTable(
  'notifications',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id')
      .references(() => profiles.id)
      .notNull(),
    type: text('type').notNull(),
    title: text('title').notNull(),
    body: text('body'),
    read: boolean('read').default(false),
    metadata: jsonb('metadata').default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [index('notifications_user_id_idx').on(t.userId)]
);
