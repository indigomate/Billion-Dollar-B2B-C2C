import { pgTable, uuid, text, boolean, integer, timestamp, numeric, pgEnum, bigint } from 'drizzle-orm/pg-core';

export const subStatusEnum = pgEnum('sub_status', ['free', 'plus_subscriber']);

export const profiles = pgTable('profiles', {
  id: text('id').primaryKey(), // Firebase UID
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  email: text('email').notNull().unique(),
  fullName: text('full_name').notNull(),
  accountType: text('account_type').notNull(), // 'seeker' | 'earner'
  currentCompany: text('current_company'),
  profileVerified: boolean('profile_verified').default(false),
  successScore: integer('success_score').default(100),
  subscriptionStatus: subStatusEnum('subscription_status').default('free'),
  badgeVisible: boolean('badge_visible').default(false),
  maximumVideoBytes: bigint('maximum_video_bytes', { mode: 'number' }).default(52428800),
  charLimitMultiplier: integer('char_limit_multiplier').default(1),
});

export const intakeBlueprints = pgTable('intake_blueprints', {
  id: uuid('id').defaultRandom().primaryKey(),
  earnerId: text('earner_id').references(() => profiles.id).notNull(),
  title: text('title').notNull(),
  descriptionText: text('description_text'),
  industryTrack: text('industry_track').notNull(),
  targetCountry: text('target_country').notNull(),
  sponsorshipRequired: boolean('sponsorship_required').default(false),
  documentUrl: text('document_url'),
  isAnonymized: boolean('is_anonymized').default(true),
  tokenPrice: numeric('token_price', { precision: 10, scale: 2 }).default('0.00'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
});

export const engagements = pgTable('engagements', {
  id: uuid('id').defaultRandom().primaryKey(),
  seekerId: text('seeker_id').references(() => profiles.id).notNull(),
  earnerId: text('earner_id').references(() => profiles.id).notNull(),
  blueprintId: uuid('blueprint_id').references(() => intakeBlueprints.id),
  status: text('status').default('pending'), // 'pending', 'active', 'completed', 'disputed'
  escrowAmount: numeric('escrow_amount', { precision: 10, scale: 2 }).default('0.00'),
  reviewStars: integer('review_stars'),
  reviewTextFeedback: text('review_text_feedback'),
  grossBooking: numeric('gross_booking', { precision: 10, scale: 2 }).default('0.00'),
  transactionFee: numeric('transaction_fee', { precision: 10, scale: 2 }).default('0.00'),
  platformTakeRate: numeric('platform_take_rate', { precision: 10, scale: 2 }).default('0.00'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
});

export const waitlist = pgTable('waitlist', {
  id: uuid('id').defaultRandom().primaryKey(),
  email: text('email').notNull().unique(),
  fullName: text('full_name'),
  role: text('role').notNull(), // 'seeker' | 'earner'
  targetRole: text('target_role'),
  targetCompany: text('target_company'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
});
