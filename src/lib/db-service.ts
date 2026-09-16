import type { PlaybookSection, ProgressBreakdown, WorkspaceTabId } from './workspace-types';
import type { BlueprintFieldErrors, BlueprintSubmission, BlueprintSubmissionInput } from './blueprint-submission';
import { getApiUrl, hidiFetch } from './api-config';
import { authBearerHeaders, requireBearerHeaders } from './auth-token';
import type { Route, RouteMatchLevel } from './route';

export interface Profile {
  id: string;
  created_at: string;
  email: string;
  account_type: 'seeker' | 'earner' | 'legal_partner';
  current_company?: string | null;
  profile_verified: boolean;
  success_score: number;
  isFirstTimeOnboarding?: boolean;
}

export interface IntakeBlueprint {
  blueprint_id: string;
  guide_id: string;
  guide_name?: string | null;
  role_title: string;
  company_name: string;
  destination_country: string;
  blueprint_document_url?: string;
  blueprint_status: 'active' | 'archived' | 'pending' | 'rejected';
  title?: string;
  description_text?: string | null;
  industry_track?: string;
  token_price?: string | number | null;
  created_at?: string;
  submitted_at?: string | null;
  reviewed_at?: string | null;
  /** Owner view includes proof_url; seeker view omits it. */
  submission?: Partial<BlueprintSubmission>;
  /** Only present for the owning earner. */
  reviewer_notes?: string | null;
  playbook_sections?: PlaybookSection[];
  /** How this listing relates to the viewer's selected route (seeker views only). */
  route_match?: RouteMatchLevel;
}

export type RouteScope = "route" | "all";

export type RouteScopedList<T> = {
  items: T[];
  /** "route" when the server narrowed to the seeker's route, "all" otherwise. */
  scope: RouteScope;
  seekerRoute: Route | null;
  /** Size of the unfiltered set, so the UI can say "12 more on other routes". */
  totalAllRoutes: number | null;
};

export interface BlueprintEarner {
  id: string;
  full_name: string;
  company?: string | null;
  verified: boolean;
  success_score: number;
  visa_route?: string | null;
  current_country?: string | null;
}

export interface BlueprintDetail extends IntakeBlueprint {
  owned: boolean;
  earner: BlueprintEarner;
  document_url?: string;
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
  due_date?: string | null;
}

export interface AiChatMessage {
  role: 'user' | 'assistant';
  content: string;
  at: string;
}

export interface BlueprintWorkspaceData {
  notes: string;
  checklist: ChecklistItem[];
  ai_summary: string | null;
  ai_chat: AiChatMessage[];
  folder_label: string | null;
  extras: WorkspaceExtras;
  progress_percent: number;
  progress_breakdown?: ProgressBreakdown;
  updated_at?: string;
}

export type ApplicationStatus =
  | 'not_started'
  | 'preparing'
  | 'applied'
  | 'interviewing'
  | 'offer'
  | 'closed';

export interface WorkspaceDeadline {
  id: string;
  title: string;
  due_date: string;
  done: boolean;
  track?: 'application' | 'legal' | 'interview';
}

export interface WorkspaceContact {
  id: string;
  name: string;
  role: string;
  email: string;
  notes: string;
}

export interface WorkspaceDocLink {
  id: string;
  label: string;
  url: string;
  category?: 'cv' | 'cover_letter' | 'legal' | 'offer' | 'other';
}

export interface WorkspaceActivity {
  at: string;
  type: string;
  message: string;
}

export interface EarnerGuidanceItem {
  id: string;
  message: string;
  pipeline_stage?: string | null;
  at: string;
  from_earner_id: string;
}

export interface WorkspaceExtras {
  application_status: ApplicationStatus;
  deadlines: WorkspaceDeadline[];
  contacts: WorkspaceContact[];
  document_links: WorkspaceDocLink[];
  activity: WorkspaceActivity[];
  engagement_id: string | null;
  cv_draft: string;
  match_score: number | null;
  match_reasons: string[];
  earner_guidance: EarnerGuidanceItem[];
  guidance_read_ids: string[];
  last_active_tab: WorkspaceTabId | string | null;
  coach_marks_dismissed: boolean;
  match_computed_at: string | null;
  onboarding_hash: string | null;
  work_auth_status?: 'unknown' | 'eu_citizen' | 'authorized' | 'needs_permit';
  legal_checklist?: { id: string; label: string; done: boolean; doc_type?: string }[];
  legal_milestone?: 'not_started' | 'assessing' | 'docs_gathered' | 'filed' | 'approved';
  counsel_inquiry_id?: string | null;
  legal_disclaimer_ack_at?: string | null;
  playbook_sections_done?: string[];
  pinned_notes?: string[];
}

export interface BlueprintContext {
  blueprint: BlueprintDetail & { document_url?: string };
  workspace: BlueprintWorkspaceData;
  engagement: {
    engagement_id: string;
    pipeline_stage: string;
    milestone_status?: string | null;
    status?: string | null;
    created_at?: string;
  } | null;
  match: { score: number | null; reasons: string[] };
}

export interface WorkspaceSummary {
  blueprint_id: string;
  progress_percent: number;
  application_status: ApplicationStatus;
  folder_label: string | null;
  next_deadline: WorkspaceDeadline | null;
  updated_at?: string;
  last_active_tab?: string | null;
  unread_guidance_count?: number;
  pipeline_stage?: string | null;
}

export const PIPELINE_STAGES = [
  'corridor_match',
  'one_on_one_call',
  'blueprint_ready',
  'application_submitted',
  'interviewing',
  'offer',
  'visa_filed',
  'visa_approved',
] as const;

export type PipelineStage = (typeof PIPELINE_STAGES)[number];

export interface Engagement {
  engagement_id: string;
  seeker_id: string;
  earner_id: string;
  seeker_name?: string | null;
  earner_name?: string | null;
  earner_company?: string | null;
  blueprint_id?: string | null;
  scheduling_url: string;
  booking_type: string;
  milestone_status: string;
  pipeline_stage?: PipelineStage | string;
  status?: string;
  review_stars?: number | null;
  review_text_feedback?: string | null;
  created_at: string;
  escrow_status?: string | null;
  escrow_amount_cents?: number;
  escrow_public_id?: string;
}

export interface WaitlistEntry {
  email: string;
  full_name?: string;
  role: 'seeker' | 'earner' | 'legal_partner';
  target_role?: string;
  target_company?: string;
  corridor_id?: string;
  origin_country?: string;
  destination_country?: string;
  visa_category?: string;
  firm_name?: string;
  bar_number?: string;
  jurisdiction?: string;
  created_at?: string;
}

export interface DbConnectionDiagnostics {
  isConfigured: boolean;
  lastUsedSource: 'api_postgres' | 'firestore_local' | 'firebase';
  lastError: string | null;
}

export const dbDiagnostics: DbConnectionDiagnostics = {
  isConfigured: true,
  lastUsedSource: 'api_postgres',
  lastError: null,
};

export function getDbDiagnostics(): DbConnectionDiagnostics {
  return dbDiagnostics;
}

async function authHeaders(json = true): Promise<Record<string, string>> {
  return authBearerHeaders(json);
}

export async function requireAuthHeaders(json = true): Promise<Record<string, string>> {
  return requireBearerHeaders(json);
}

function withTimeout<T>(promise: Promise<T>, ms: number, errorMessage = 'Operation timed out'): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(errorMessage)), ms);
    promise.then(
      (res) => {
        clearTimeout(timer);
        resolve(res);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export async function fetchProfile(uid: string): Promise<Profile | null> {
  try {
    const res = await hidiFetch(getApiUrl('/api/account/me'), { headers: await requireAuthHeaders(false) });
    if (!res.ok) return null;
    const data = await res.json();
    if (data.uid && data.uid !== uid) return null;
    return {
      id: data.uid,
      created_at: new Date().toISOString(),
      email: data.email || '',
      account_type: data.role || 'seeker',
      current_company: data.current_company || null,
      profile_verified: Boolean(data.profile_verified),
      success_score: data.success_score ?? 100,
      isFirstTimeOnboarding: data.isFirstTimeOnboarding ?? false,
    };
  } catch (error) {
    console.error('Failed to fetch profile:', error);
    dbDiagnostics.lastError = String(error);
    return null;
  }
}

export async function saveProfile(profile: Profile): Promise<void> {
  const res = await hidiFetch(getApiUrl('/api/account/me'), {
    method: 'PATCH',
    headers: await requireAuthHeaders(),
    body: JSON.stringify({
      email: profile.email,
      role: profile.account_type,
      current_company: profile.current_company,
      isFirstTimeOnboarding: false,
    }),
  });
  if (!res.ok) {
    throw new Error('Could not save user profile to database.');
  }
}

export async function fetchAllActiveBlueprints(scope: RouteScope = "route"): Promise<IntakeBlueprint[]> {
  const result = await fetchActiveBlueprintsScoped(scope);
  return result.items;
}

/**
 * Marketplace listing. Signed-in seekers get their route by default; pass
 * `scope: "all"` to see every destination. Anonymous callers always get all.
 */
export async function fetchActiveBlueprintsScoped(scope: RouteScope = "route"): Promise<RouteScopedList<IntakeBlueprint>> {
  const empty: RouteScopedList<IntakeBlueprint> = { items: [], scope: "all", seekerRoute: null, totalAllRoutes: null };
  try {
    const res = await hidiFetch(getApiUrl(`/api/marketplace/blueprints?limit=100&scope=${scope}`), {
      headers: await authBearerHeaders(),
    });
    if (!res.ok) return empty;
    const data = await res.json();
    return {
      items: Array.isArray(data.blueprints) ? data.blueprints : [],
      scope: data.scope === "route" ? "route" : "all",
      seekerRoute: data.seeker_route ?? null,
      totalAllRoutes: typeof data.total_all_routes === "number" ? data.total_all_routes : null,
    };
  } catch (error) {
    console.error('Failed to fetch blueprints:', error);
    return empty;
  }
}

export async function fetchBlueprintDetail(blueprintId: string): Promise<BlueprintDetail | null> {
  const res = await hidiFetch(getApiUrl(`/api/marketplace/blueprints/${blueprintId}`), {
    headers: await requireAuthHeaders(false),
  });
  if (!res.ok) return null;
  return res.json();
}

export async function fetchBlueprintWorkspace(blueprintId: string): Promise<BlueprintWorkspaceData | null> {
  const res = await hidiFetch(getApiUrl(`/api/marketplace/blueprints/${blueprintId}/workspace`), {
    headers: await requireAuthHeaders(false),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data?.error || 'Failed to load workspace');
  }
  const data = await res.json();
  return data.workspace ?? null;
}

export async function fetchBlueprintContext(blueprintId: string): Promise<BlueprintContext | null> {
  const res = await hidiFetch(getApiUrl(`/api/marketplace/blueprints/${blueprintId}/context`), {
    headers: await requireAuthHeaders(false),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data?.error || 'Failed to load blueprint workspace');
  }
  return res.json();
}

export async function fetchWorkspaceSummaries(): Promise<WorkspaceSummary[]> {
  const res = await hidiFetch(getApiUrl('/api/marketplace/workspaces/summary'), {
    headers: await requireAuthHeaders(false),
  });
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data.summaries) ? data.summaries : [];
}

export async function updateBlueprintWorkspace(
  blueprintId: string,
  patch: Partial<
    Pick<BlueprintWorkspaceData, 'notes' | 'checklist' | 'folder_label'> & {
      extras: Partial<WorkspaceExtras>;
    }
  >
): Promise<BlueprintWorkspaceData> {
  const res = await hidiFetch(getApiUrl(`/api/marketplace/blueprints/${blueprintId}/workspace`), {
    method: 'PATCH',
    headers: await requireAuthHeaders(),
    body: JSON.stringify(patch),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data?.error || 'Failed to save workspace');
  }
  const data = await res.json();
  return data.workspace;
}

export async function askBlueprintAi(
  blueprintId: string,
  action:
    | 'summary'
    | 'chat'
    | 'cv_review'
    | 'interview_prep'
    | 'playbook_extract'
    | 'legal_prep'
    | 'offer_review',
  message?: string,
  cvDraft?: string
): Promise<{ text: string; workspace: BlueprintWorkspaceData; provider?: string }> {
  const res = await hidiFetch(getApiUrl(`/api/marketplace/blueprints/${blueprintId}/ai`), {
    method: 'POST',
    headers: await requireAuthHeaders(),
    body: JSON.stringify({ action, message, cv_draft: cvDraft }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data?.error || 'AI request failed');
  }
  return res.json();
}

export interface EarnerBuyerSummary {
  sale_id: string;
  seeker_id: string;
  seeker_name: string;
  seeker_email: string | null;
  blueprint_id: string;
  blueprint_title: string;
  destination_country: string;
  amount: string | number;
  purchased_at: string;
  progress_percent: number;
  application_status: ApplicationStatus;
  workspace_opened: boolean;
  pipeline_stage: string;
  engagement_id: string | null;
  cv_draft_length: number;
  guidance_count: number;
  last_guidance_at: string | null;
  last_activity: string | null;
}

export interface EarnerBlueprintPerformance {
  blueprint_id: string;
  title: string;
  destination_country: string;
  status: string;
  price: number;
  views: number;
  saves: number;
  sales: number;
  gross_cents: number;
  workspaces_opened: number;
  conversion_pct: number | null;
  last_sale_at: string | null;
  created_at: string | null;
}

export interface EarnerPerformance {
  blueprints: EarnerBlueprintPerformance[];
  months: { month: string; grossCents: number; sales: number }[];
}

export async function fetchEarnerPerformance(): Promise<EarnerPerformance> {
  const res = await hidiFetch(getApiUrl('/api/marketplace/earner/performance'), {
    headers: await requireAuthHeaders(false),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to load performance');
  }
  return res.json();
}

/** Fire-and-forget: a seeker opened a listing. */
export async function recordBlueprintView(blueprintId: string): Promise<void> {
  try {
    await hidiFetch(getApiUrl(`/api/marketplace/blueprints/${blueprintId}/view`), {
      method: 'POST',
      headers: await authBearerHeaders(false),
    });
  } catch {
    /* analytics only */
  }
}

export interface HidiNotification {
  id: string;
  type: string;
  title: string;
  body: string | null;
  read: boolean;
  metadata: Record<string, unknown>;
  created_at: string;
}

export async function fetchNotifications(limit = 20): Promise<{
  unread_count: number;
  notifications: HidiNotification[];
}> {
  const res = await hidiFetch(getApiUrl(`/api/account/notifications?limit=${limit}`), {
    headers: await requireAuthHeaders(false),
  });
  if (!res.ok) throw new Error('Failed to load notifications');
  return res.json();
}

export async function markNotificationsRead(ids?: string[]): Promise<void> {
  const res = await hidiFetch(getApiUrl('/api/account/notifications/read'), {
    method: 'POST',
    headers: await requireAuthHeaders(),
    body: JSON.stringify(ids ? { ids } : {}),
  });
  if (!res.ok) throw new Error('Failed to update notifications');
}

/** Earner decision on a consultation booking. Declines refund wallet holds automatically. */
export async function decideConsultation(
  engagementId: string,
  decision: 'accepted' | 'declined',
  reason?: string
): Promise<{ engagement_id: string; status: string; refund?: 'wallet' | 'manual' | 'none' }> {
  const res = await hidiFetch(getApiUrl(`/api/marketplace/engagements/${engagementId}`), {
    method: 'PATCH',
    headers: await requireAuthHeaders(),
    body: JSON.stringify({ status: decision, reason }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `Could not ${decision === 'accepted' ? 'accept' : 'decline'} booking`);
  }
  return res.json();
}

export async function updateConsultationAvailability(input: {
  accepting_bookings?: boolean;
  consultation_rate_cents?: number | null;
  scheduling_url?: string | null;
}): Promise<void> {
  const res = await hidiFetch(getApiUrl('/api/account/me'), {
    method: 'PATCH',
    headers: await requireAuthHeaders(),
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Could not save availability');
  }
}

export interface EarnerBuyerDetail {
  seeker: { id: string; full_name: string; email: string | null };
  blueprint: {
    id: string;
    title: string | null;
    role_title: string;
    target_country: string;
    company_name: string;
  };
  workspace: BlueprintWorkspaceData;
  engagement: {
    id: string;
    pipeline_stage: string;
    status: string | null;
    created_at: string;
  } | null;
  pipeline_stages: string[];
}

export async function fetchEarnerBuyers(): Promise<{
  buyers: EarnerBuyerSummary[];
  pipeline_stages: string[];
}> {
  const res = await hidiFetch(getApiUrl('/api/marketplace/earner/buyers'), {
    headers: await requireAuthHeaders(false),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data?.error || 'Failed to load buyers');
  }
  return res.json();
}

export async function fetchEarnerBuyerDetail(
  seekerId: string,
  blueprintId: string
): Promise<EarnerBuyerDetail> {
  const res = await fetch(
    getApiUrl(`/api/marketplace/earner/buyers/${seekerId}/${blueprintId}`),
    { headers: await requireAuthHeaders(false) }
  );
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data?.error || 'Failed to load buyer detail');
  }
  return res.json();
}

export async function pushEarnerGuidance(opts: {
  seeker_id: string;
  blueprint_id: string;
  message: string;
  pipeline_stage?: string;
  checklist_item?: string;
}): Promise<{ guidance: EarnerGuidanceItem; workspace: BlueprintWorkspaceData }> {
  const res = await hidiFetch(getApiUrl('/api/marketplace/earner/guidance'), {
    method: 'POST',
    headers: await requireAuthHeaders(),
    body: JSON.stringify(opts),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data?.error || 'Failed to send guidance');
  }
  return res.json();
}

/** Server rejected the submission; `fieldErrors` mirrors validateBlueprintSubmission. */
export class BlueprintSubmissionError extends Error {
  fieldErrors: BlueprintFieldErrors;
  constructor(message: string, fieldErrors: BlueprintFieldErrors) {
    super(message);
    this.name = 'BlueprintSubmissionError';
    this.fieldErrors = fieldErrors;
  }
}

async function sendBlueprint(path: string, method: 'POST' | 'PUT', input: BlueprintSubmissionInput): Promise<IntakeBlueprint> {
  const res = await hidiFetch(getApiUrl(path), {
    method,
    headers: await requireAuthHeaders(),
    body: JSON.stringify({
      title: input.role_title,
      role_title: input.role_title,
      company_name: input.company_name,
      destination_country: input.destination_country,
      blueprint_document_url: input.blueprint_document_url,
      description_text: input.description_text,
      industry_track: input.industry_track,
      token_price: input.token_price,
      submission: input.submission,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new BlueprintSubmissionError(
      data?.error || 'Could not submit the blueprint.',
      (data?.field_errors as BlueprintFieldErrors) || {}
    );
  }
  return data as IntakeBlueprint;
}

/** New blueprint → review queue. Resolves with the pending listing. */
export function submitBlueprint(input: BlueprintSubmissionInput): Promise<IntakeBlueprint> {
  return sendBlueprint('/api/marketplace/blueprints', 'POST', input);
}

/** Edit a pending / needs-changes blueprint; it re-enters the review queue. */
export function resubmitBlueprint(blueprintId: string, input: BlueprintSubmissionInput): Promise<IntakeBlueprint> {
  return sendBlueprint(`/api/marketplace/blueprints/${blueprintId}`, 'PUT', input);
}

export async function fetchEngagementsByRole(userId: string, role: 'seeker' | 'earner'): Promise<Engagement[]> {
  try {
    const res = await hidiFetch(getApiUrl(`/api/marketplace/engagements?role=${role}&limit=100`), {
      headers: await requireAuthHeaders(false),
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data.engagements) ? data.engagements : [];
  } catch (error) {
    console.error(`Failed to fetch engagements for ${role}:`, error);
    return [];
  }
}

export async function recordEngagement(payload: {
  earner_id: string;
  blueprint_id?: string;
  scheduling_url?: string;
  booking_type?: string;
  payment_method?: 'wallet' | 'none';
  amount_cents?: number;
}): Promise<Engagement> {
  const res = await hidiFetch(getApiUrl('/api/marketplace/engagements'), {
    method: 'POST',
    headers: await requireAuthHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || 'Database failure during scheduling sequence.');
  }
  return res.json();
}

export async function startConsultationCheckout(payload: {
  earner_id: string;
  blueprint_id?: string;
  booking_type?: string;
  sandbox?: boolean;
}): Promise<{ checkoutUrl?: string; mode?: string; engagement_id?: string }> {
  const res = await hidiFetch(getApiUrl('/api/marketplace/engagements/checkout'), {
    method: 'POST',
    headers: await requireAuthHeaders(),
    body: JSON.stringify(payload),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || 'Failed to start consultation checkout');
  return body;
}

export async function advanceEngagementPipeline(
  engagementId: string,
  pipeline_stage: PipelineStage
): Promise<void> {
  const res = await hidiFetch(getApiUrl(`/api/marketplace/engagements/${engagementId}`), {
    method: 'PATCH',
    headers: await requireAuthHeaders(),
    body: JSON.stringify({ pipeline_stage }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || 'Unable to advance pipeline stage.');
  }
}

export async function submitEngagementReview(
  engagementId: string,
  stars: number,
  feedback?: string
): Promise<void> {
  const res = await hidiFetch(getApiUrl(`/api/marketplace/engagements/${engagementId}`), {
    method: 'PATCH',
    headers: await requireAuthHeaders(),
    body: JSON.stringify({
      review_stars: stars,
      review_text_feedback: feedback || null,
    }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || 'Unable to submit review.');
  }
}

export async function updateMilestoneAndFeedback(
  engagementId: string,
  milestone_status: string,
  stars?: number | null,
  feedback?: string | null,
  pipeline_stage?: string
): Promise<void> {
  const res = await hidiFetch(getApiUrl(`/api/marketplace/engagements/${engagementId}`), {
    method: 'PATCH',
    headers: await requireAuthHeaders(),
    body: JSON.stringify({
      milestone_status,
      pipeline_stage,
      review_stars: stars,
      review_text_feedback: feedback,
    }),
  });
  if (!res.ok) {
    throw new Error('Unable to commit milestone changes.');
  }
}

export async function fetchMyBlueprints(): Promise<IntakeBlueprint[]> {
  const res = await hidiFetch(getApiUrl('/api/marketplace/blueprints?mine=1&limit=100'), {
    headers: await requireAuthHeaders(false),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || 'Failed to load your blueprints');
  }
  const data = await res.json();
  return Array.isArray(data.blueprints) ? data.blueprints : [];
}

export async function archiveMyBlueprint(blueprintId: string): Promise<void> {
  const res = await hidiFetch(getApiUrl(`/api/marketplace/blueprints/${blueprintId}/archive`), {
    method: 'PATCH',
    headers: await requireAuthHeaders(),
  });
  if (!res.ok) throw new Error('Failed to archive blueprint');
}

export async function fetchSavedBlueprints(): Promise<{ blueprint_id: string; created_at?: string }[]> {
  try {
    const res = await hidiFetch(getApiUrl('/api/marketplace/saved'), {
      headers: await requireAuthHeaders(false),
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data.saved) ? data.saved : [];
  } catch {
    return [];
  }
}

export async function saveBlueprintBookmark(blueprintId: string): Promise<void> {
  const res = await hidiFetch(getApiUrl('/api/marketplace/saved'), {
    method: 'POST',
    headers: await requireAuthHeaders(),
    body: JSON.stringify({ blueprint_id: blueprintId }),
  });
  if (!res.ok) throw new Error('Failed to save blueprint');
}

export async function unsaveBlueprintBookmark(blueprintId: string): Promise<void> {
  const res = await hidiFetch(getApiUrl(`/api/marketplace/saved/${blueprintId}`), {
    method: 'DELETE',
    headers: await requireAuthHeaders(false),
  });
  if (!res.ok) throw new Error('Failed to unsave blueprint');
}

export async function fetchEntitlements(): Promise<{ blueprint_id: string; created_at?: string }[]> {
  try {
    const res = await hidiFetch(getApiUrl('/api/marketplace/entitlements'), {
      headers: await requireAuthHeaders(false),
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data.entitlements) ? data.entitlements : [];
  } catch {
    return [];
  }
}

export async function topUpWallet(
  pack: 'starter' | 'blueprint' | 'standard' | 'power' = 'starter',
  opts?: { sandbox?: boolean }
): Promise<{
  balance?: number;
  balance_tokens?: number;
  credited?: number;
  credited_tokens?: number;
  mode?: string;
  checkoutUrl?: string;
}> {
  const res = await hidiFetch(getApiUrl('/api/wallet/topup'), {
    method: 'POST',
    headers: await requireAuthHeaders(),
    body: JSON.stringify({ pack, sandbox: opts?.sandbox === true }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body.error || 'Top-up failed');
  }
  return body;
}

export async function purchaseWithWallet(opts: {
  blueprintId: string;
  blueprintTitle?: string;
  earnerId?: string;
}): Promise<{ ok: boolean; balance_tokens?: number; blueprintId: string }> {
  const res = await hidiFetch(getApiUrl('/api/wallet/purchase'), {
    method: 'POST',
    headers: await requireAuthHeaders(),
    body: JSON.stringify(opts),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || 'Wallet purchase failed');
  return body;
}

export async function fetchWallet(): Promise<{
  balance_cents?: number;
  balance: number;
  purchased_balance?: number;
  unlocked_blueprints: string[];
  plan_id?: string;
  plan_name?: string;
  price_cents?: number;
  included_tokens?: number;
  tokens_used?: number;
  remaining_included?: number;
  spendable?: number;
  unlimited_tokens?: boolean;
  period_start?: string;
  period_end?: string;
  blueprint_unlocks_included?: number;
  blueprint_unlocks_remaining?: number;
  insider_sessions_included?: number;
  insider_sessions_remaining?: number;
}> {
  const res = await hidiFetch(getApiUrl('/api/wallet'), { headers: await requireAuthHeaders(false) });
  if (!res.ok) throw new Error('Failed to load wallet');
  return res.json();
}

export async function fetchWalletLedger(): Promise<
  {
    id: string;
    entry_type: string;
    amount_cents: number;
    amount: number;
    description?: string;
    created_at?: string;
    reference_type?: string;
  }[]
> {
  const res = await hidiFetch(getApiUrl('/api/wallet/ledger'), { headers: await requireAuthHeaders(false) });
  if (!res.ok) throw new Error('Failed to load ledger');
  const data = await res.json();
  return Array.isArray(data.entries) ? data.entries : [];
}

export async function fetchEarningsSummary(): Promise<{
  gross_cents: number;
  held_cents: number;
  available_cents: number;
  platform_fee_cents: number;
  sales_count: number;
}> {
  const res = await hidiFetch(getApiUrl('/api/marketplace/earnings'), {
    headers: await requireAuthHeaders(false),
  });
  if (!res.ok) throw new Error('Failed to load earnings');
  return res.json();
}

export async function fetchSpendingSummary(): Promise<{
  total_spent_cents: number;
  wallet_balance_cents: number;
  in_escrow_cents: number;
  unlocked_count: number;
  consultation_count: number;
  active_pipeline_count: number;
  saved_count: number;
}> {
  const res = await hidiFetch(getApiUrl('/api/marketplace/spending'), {
    headers: await requireAuthHeaders(false),
  });
  if (!res.ok) throw new Error('Failed to load spending summary');
  return res.json();
}

export async function fetchPayoutSummary(): Promise<{
  available_cents: number;
  held_cents: number;
  paid_out_cents: number;
  pending_payout_cents: number;
  available: number;
  gross_cents: number;
  sales_count: number;
  connect_ready: boolean;
}> {
  const res = await hidiFetch(getApiUrl('/api/payouts/summary'), { headers: await requireAuthHeaders(false) });
  if (!res.ok) throw new Error('Failed to load payout summary');
  return res.json();
}

export async function fetchPayouts(): Promise<
  { id: string; amount_cents: number; amount: number; status: string; created_at?: string }[]
> {
  const res = await hidiFetch(getApiUrl('/api/payouts'), { headers: await requireAuthHeaders(false) });
  if (!res.ok) throw new Error('Failed to load payouts');
  const data = await res.json();
  return Array.isArray(data.payouts) ? data.payouts : [];
}

export async function requestPayout(amountCents: number, notes?: string): Promise<void> {
  const res = await hidiFetch(getApiUrl('/api/payouts/request'), {
    method: 'POST',
    headers: await requireAuthHeaders(),
    body: JSON.stringify({ amount_cents: amountCents, notes }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || 'Failed to request payout');
  }
}

export async function fetchInquiries(): Promise<{
  inquiries: {
    id: string;
    seeker_id: string;
    lawyer_id?: string | null;
    corridor?: string | null;
    subject?: string | null;
    message: string;
    status: string;
    created_at?: string;
  }[];
  open_count: number;
}> {
  const res = await hidiFetch(getApiUrl('/api/inquiries'), { headers: await requireAuthHeaders(false) });
  if (!res.ok) throw new Error('Failed to load inquiries');
  return res.json();
}

export async function createInquiry(payload: {
  message: string;
  corridor?: string;
  subject?: string;
  lawyer_id?: string;
  blueprint_id?: string;
}): Promise<{ id: string }> {
  const res = await hidiFetch(getApiUrl('/api/inquiries'), {
    method: 'POST',
    headers: await requireAuthHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to create inquiry');
  return res.json();
}

export async function fetchLegalPartners(corridor?: string): Promise<
  {
    id: string;
    full_name: string;
    firm_name?: string | null;
    jurisdiction?: string | null;
    corridors?: string[];
    profile_verified?: boolean;
    bio?: string | null;
  }[]
> {
  const q = corridor ? `?corridor=${encodeURIComponent(corridor)}` : '';
  const res = await hidiFetch(getApiUrl(`/api/inquiries/lawyers${q}`), {
    headers: await requireAuthHeaders(false),
  });
  if (!res.ok) throw new Error('Failed to load legal partners');
  const data = await res.json();
  return Array.isArray(data.lawyers) ? data.lawyers : [];
}

export async function startProductCheckout(opts: {
  blueprintId: string;
  blueprintTitle?: string;
  amount?: number;
  earnerId?: string;
  productType: 'blueprint' | 'plus' | 'insider_session' | 'subscription';
  successUrl?: string;
  cancelUrl?: string;
}): Promise<{ checkoutUrl?: string | null; url?: string; mode?: string; sessionId?: string }> {
  const token = await requireAuthHeaders();
  const res = await hidiFetch(getApiUrl('/api/billing/checkout'), {
    method: 'POST',
    headers: token,
    body: JSON.stringify(opts),
  });
  const body = await res.json().catch(() => ({}));
  if (body.mode === 'allotment') {
    return body;
  }
  if (body.mode === 'sandbox' && !body.checkoutUrl && !body.url) {
    const sandboxRes = await hidiFetch(getApiUrl('/api/billing/confirm-sandbox'), {
      method: 'POST',
      headers: token,
      body: JSON.stringify({
        blueprintId: opts.blueprintId,
        blueprintTitle: opts.blueprintTitle,
        amount: opts.amount,
        earnerId: opts.earnerId,
        productType: opts.productType,
        plan_id: opts.productType === 'subscription' ? opts.blueprintId : undefined,
        transactionId: `sandbox_${Date.now()}`,
      }),
    });
    if (!sandboxRes.ok) throw new Error('Sandbox checkout failed');
    return { mode: 'sandbox', ...(await sandboxRes.json().catch(() => ({}))) };
  }
  if (!res.ok) {
    throw new Error(body.error || 'Checkout failed');
  }
  return body;
}

export async function updateInquiryStatus(
  id: string,
  status: 'open' | 'accepted' | 'declined' | 'closed'
): Promise<void> {
  const res = await hidiFetch(getApiUrl(`/api/inquiries/${id}`), {
    method: 'PATCH',
    headers: await requireAuthHeaders(),
    body: JSON.stringify({ status }),
  });
  if (!res.ok) throw new Error('Failed to update inquiry');
}

export async function fetchVerification(): Promise<{
  submission: {
    id: string;
    linkedin_url?: string | null;
    cv_document_url?: string | null;
    calendly_url?: string | null;
    bio?: string | null;
    status: string;
  } | null;
  profile_verified?: boolean;
  badge_visible?: boolean;
}> {
  const res = await hidiFetch(getApiUrl('/api/verification'), { headers: await requireAuthHeaders(false) });
  if (!res.ok) throw new Error('Failed to load verification');
  return res.json();
}

export async function submitVerification(payload: {
  linkedin_url?: string;
  cv_document_url?: string;
  calendly_url?: string;
  bio?: string;
}): Promise<void> {
  const res = await hidiFetch(getApiUrl('/api/verification'), {
    method: 'POST',
    headers: await requireAuthHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to submit verification');
}

export async function fetchBillingQuote(item: 'blueprint' | 'insider_session'): Promise<{
  quote: {
    chargeCents: number;
    listPriceCents: number;
    discountedPriceCents: number;
    coveredByAllotment: boolean;
    remainingIncluded: number;
    includedAllotment: number;
  };
  plan_id: string;
}> {
  const res = await hidiFetch(getApiUrl(`/api/billing/quote?item=${item}`), {
    headers: await requireAuthHeaders(false),
  });
  if (!res.ok) throw new Error('Failed to load price quote');
  return res.json();
}

export async function fetchBillingStatus(): Promise<{
  stripe?: boolean;
  paddle?: boolean;
  sandbox?: boolean;
  mode?: string;
  [key: string]: unknown;
}> {
  try {
    const res = await hidiFetch(getApiUrl('/api/billing/status'));
    if (!res.ok) return { sandbox: true };
    const data = await res.json();
    const stripe = Boolean(data?.providers?.stripe?.configured);
    const paddle = Boolean(data?.providers?.paddle?.configured);
    return {
      ...data,
      stripe,
      paddle,
      sandbox: !stripe && !paddle,
      mode: stripe || paddle ? 'live' : 'sandbox',
    };
  } catch {
    return { sandbox: true, mode: 'sandbox' };
  }
}

export type PublicEarner = {
  id: string;
  full_name: string;
  current_company?: string | null;
  profile_verified?: boolean;
  badge_visible?: boolean;
  success_score?: number;
  role_title?: string | null;
  current_country?: string | null;
  visa_route?: string | null;
  consultation_rate_cents?: number | null;
  scheduling_url?: string | null;
  accepting_bookings?: boolean;
  /** Routes this earner serves (own relocation + live blueprints). */
  routes?: (Route & { label: string })[];
  route_match?: RouteMatchLevel;
};

export async function fetchEarners(scope: RouteScope = "route"): Promise<PublicEarner[]> {
  return (await fetchEarnersScoped(scope)).items;
}

/** Mentor directory, narrowed to the seeker's route unless `scope: "all"`. */
export async function fetchEarnersScoped(scope: RouteScope = "route"): Promise<RouteScopedList<PublicEarner>> {
  const empty: RouteScopedList<PublicEarner> = { items: [], scope: "all", seekerRoute: null, totalAllRoutes: null };
  const res = await hidiFetch(getApiUrl(`/api/marketplace/earners?scope=${scope}`), {
    headers: await requireAuthHeaders(false),
  });
  if (!res.ok) return empty;
  const data = await res.json();
  return {
    items: Array.isArray(data.earners) ? data.earners : [],
    scope: data.scope === "route" ? "route" : "all",
    seekerRoute: data.seeker_route ?? null,
    totalAllRoutes: typeof data.total_all_routes === "number" ? data.total_all_routes : null,
  };
}

export type EarnerRouteDemand = Route & { label: string; seekers: number; exact: number };

/** Routes the signed-in earner serves, with how many seekers selected each. */
export async function fetchEarnerRoutes(): Promise<EarnerRouteDemand[]> {
  const res = await hidiFetch(getApiUrl('/api/marketplace/earner/routes'), {
    headers: await requireAuthHeaders(false),
  });
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data.routes) ? data.routes : [];
}

export async function fetchBlueprintMatches(limit = 5): Promise<{
  matches: {
    blueprint_id: string;
    guide_id: string;
    title: string;
    route_match?: RouteMatchLevel;
    role_title?: string | null;
    company_name?: string | null;
    destination_country?: string;
    match_score: number;
    reasons?: string[];
  }[];
  recommendations?: string[];
}> {
  const res = await hidiFetch(getApiUrl('/api/jobs/match'), {
    method: 'POST',
    headers: await requireAuthHeaders(),
    body: JSON.stringify({ limit }),
  });
  if (!res.ok) return { matches: [] };
  return res.json();
}

export interface ConnectStatus {
  linked: boolean;
  stripe_configured?: boolean;
  payouts_enabled: boolean;
  details_submitted: boolean;
  requirements: string[];
  disabled_reason?: string | null;
}

export async function fetchConnectStatus(): Promise<ConnectStatus> {
  const res = await hidiFetch(getApiUrl('/api/payouts/connect/status'), {
    headers: await requireAuthHeaders(false),
  });
  if (!res.ok) throw new Error('Failed to load Stripe Connect status');
  return res.json();
}

export async function startConnectOnboarding(): Promise<{ url: string }> {
  const res = await hidiFetch(getApiUrl('/api/payouts/connect/onboard'), {
    method: 'POST',
    headers: await requireAuthHeaders(),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || 'Connect onboarding failed');
  }
  return res.json();
}

export async function fetchConversations(): Promise<
  {
    id: string;
    subject?: string | null;
    last_message_at?: string;
    other_user: { id: string; full_name: string; role: string };
  }[]
> {
  const res = await hidiFetch(getApiUrl('/api/chat/conversations'), {
    headers: await requireAuthHeaders(false),
  });
  if (!res.ok) throw new Error('Failed to load conversations');
  const data = await res.json();
  return Array.isArray(data.conversations) ? data.conversations : [];
}

export async function startConversation(
  otherUserId: string,
  subject?: string,
  opts?: { blueprintId?: string; contextLabel?: string }
): Promise<{ id: string; blueprint_id?: string | null }> {
  const res = await hidiFetch(getApiUrl('/api/chat/conversations'), {
    method: 'POST',
    headers: await requireAuthHeaders(),
    body: JSON.stringify({
      other_user_id: otherUserId,
      subject,
      blueprint_id: opts?.blueprintId,
      context_label: opts?.contextLabel,
    }),
  });
  if (!res.ok) throw new Error('Failed to start conversation');
  return res.json();
}

export async function uploadSeekerDocument(opts: {
  blueprintId: string;
  filename: string;
  contentType: string;
  dataBase64: string;
  purpose?: string;
}): Promise<{ url: string; provider: string }> {
  const res = await hidiFetch(getApiUrl('/api/uploads'), {
    method: 'POST',
    headers: await requireAuthHeaders(),
    body: JSON.stringify({
      filename: opts.filename,
      contentType: opts.contentType,
      dataBase64: opts.dataBase64,
      blueprint_id: opts.blueprintId,
      purpose: opts.purpose,
    }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data?.error || 'Upload failed');
  }
  return res.json();
}

export async function exportWorkspaceFromServer(
  blueprintId: string,
  format: 'md' | 'json' = 'md'
): Promise<Blob | Record<string, unknown>> {
  const res = await fetch(
    getApiUrl(`/api/marketplace/blueprints/${blueprintId}/export?format=${format}`),
    { headers: await requireAuthHeaders(false) }
  );
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data?.error || 'Export failed');
  }
  if (format === 'json') return res.json();
  return res.blob();
}

export async function fetchMessages(
  conversationId: string
): Promise<{ id: string; sender_id: string; body: string; created_at?: string; mine: boolean }[]> {
  const res = await hidiFetch(getApiUrl(`/api/chat/conversations/${conversationId}/messages`), {
    headers: await requireAuthHeaders(false),
  });
  if (!res.ok) throw new Error('Failed to load messages');
  const data = await res.json();
  return Array.isArray(data.messages) ? data.messages : [];
}

export async function sendMessage(conversationId: string, body: string): Promise<void> {
  const res = await hidiFetch(getApiUrl(`/api/chat/conversations/${conversationId}/messages`), {
    method: 'POST',
    headers: await requireAuthHeaders(),
    body: JSON.stringify({ body }),
  });
  if (!res.ok) throw new Error('Failed to send message');
}

export async function fetchAdminPendingPayouts(): Promise<
  {
    id: string;
    earner_id: string;
    earner_name?: string | null;
    earner_email?: string | null;
    amount: number;
    status: string;
    created_at?: string;
    stripe_connect_account_id?: string | null;
  }[]
> {
  const res = await hidiFetch(getApiUrl('/api/payouts/admin/pending'), {
    headers: await requireAuthHeaders(false),
  });
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data.payouts) ? data.payouts : [];
}

export async function fetchAdminPayoutHistory(): Promise<
  {
    id: string;
    earner_id: string;
    earner_name?: string | null;
    earner_email?: string | null;
    amount: number;
    status: string;
    created_at?: string;
    stripe_connect_account_id?: string | null;
  }[]
> {
  const res = await hidiFetch(getApiUrl('/api/admin/payouts/history'), {
    headers: await requireAuthHeaders(false),
  });
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data.payouts) ? data.payouts : [];
}

export interface AdminOverviewStats {
  waitlist_total: number;
  waitlist_seekers: number;
  waitlist_earners: number;
  pending_verifications: number;
  pending_blueprints: number;
  pending_payouts: number;
  active_subscribers: number;
  open_engagements: number;
  revenue_7d: number;
  revenue_30d: number;
  recent_sales: {
    id: string;
    amount: number;
    blueprint_id: string;
    blueprint_title?: string | null;
    provider: string;
    seeker_id: string;
    seeker_email?: string | null;
    created_at?: string | Date | null;
  }[];
}

export interface AdminBlueprintReview {
  blueprint_id: string;
  title: string;
  role_title?: string | null;
  company_name?: string | null;
  destination_country: string;
  industry_track: string;
  description_text?: string | null;
  token_price?: string | number | null;
  blueprint_document_url?: string | null;
  document_text_chars: number;
  playbook_section_count: number;
  status: IntakeBlueprint['blueprint_status'];
  submission: Partial<BlueprintSubmission>;
  reviewer_notes?: string | null;
  submitted_at?: string | null;
  reviewed_at?: string | null;
  earner: {
    id: string;
    full_name?: string | null;
    email?: string | null;
    company?: string | null;
    verified: boolean;
    current_country?: string | null;
    role_title?: string | null;
    visa_route?: string | null;
  };
}

export async function fetchAdminBlueprints(status: 'pending' | 'all'): Promise<AdminBlueprintReview[]> {
  const res = await hidiFetch(getApiUrl(`/api/admin/blueprints?status=${status}`), {
    headers: await requireAuthHeaders(false),
  });
  if (!res.ok) throw new Error('Failed to load blueprint queue');
  const data = await res.json();
  return Array.isArray(data.blueprints) ? data.blueprints : [];
}

export async function reviewAdminBlueprint(
  blueprintId: string,
  decision: 'approved' | 'rejected',
  reviewerNotes?: string
): Promise<void> {
  const res = await hidiFetch(getApiUrl(`/api/admin/blueprints/${blueprintId}/review`), {
    method: 'PATCH',
    headers: await requireAuthHeaders(),
    body: JSON.stringify({ decision, reviewer_notes: reviewerNotes || '' }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || 'Review failed');
  }
}

export async function fetchAdminOverview(): Promise<AdminOverviewStats> {
  const res = await hidiFetch(getApiUrl('/api/admin/overview'), {
    headers: await requireAuthHeaders(false),
  });
  if (!res.ok) throw new Error('Failed to load admin overview');
  return res.json();
}

export interface AdminSaleRow {
  id: string;
  amount: number;
  blueprint_id: string;
  blueprint_title?: string | null;
  provider: string;
  seeker_id: string;
  seeker_email?: string | null;
  seeker_name?: string | null;
  created_at?: string | Date | null;
}

export async function fetchAdminSales(product?: string): Promise<AdminSaleRow[]> {
  const q = product ? `?product=${encodeURIComponent(product)}` : '';
  const res = await hidiFetch(getApiUrl(`/api/admin/sales${q}`), {
    headers: await requireAuthHeaders(false),
  });
  if (!res.ok) throw new Error('Failed to load sales');
  const data = await res.json();
  return data.sales || [];
}

export interface AdminSubscriptionRow {
  user_id: string;
  email: string;
  full_name: string;
  stripe_customer_id?: string | null;
  stripe_subscription_id?: string | null;
  subscription_period_end?: string | Date | null;
  entitlements_count: number;
  updated_at?: string | Date | null;
}

export async function fetchAdminSubscriptions(): Promise<AdminSubscriptionRow[]> {
  const res = await hidiFetch(getApiUrl('/api/admin/subscriptions'), {
    headers: await requireAuthHeaders(false),
  });
  if (!res.ok) throw new Error('Failed to load subscriptions');
  const data = await res.json();
  return data.subscriptions || [];
}

export async function adminUpdateSubscription(
  userId: string,
  status: 'free' | 'plus_subscriber' | string,
  plan?: string
): Promise<void> {
  const res = await hidiFetch(getApiUrl(`/api/admin/subscriptions/${userId}`), {
    method: 'PATCH',
    headers: await requireAuthHeaders(),
    body: JSON.stringify({ status, plan }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || 'Failed to update subscription');
  }
}

export async function adminSetCoreEarner(
  userId: string,
  opts: { isCoreEarner: boolean; monthlyGuaranteeAmountCents?: number | null }
): Promise<void> {
  const res = await hidiFetch(getApiUrl(`/api/admin/earners/${userId}/core`), {
    method: 'PATCH',
    headers: await requireAuthHeaders(),
    body: JSON.stringify({
      is_core_earner: opts.isCoreEarner,
      monthly_guarantee_amount_cents: opts.monthlyGuaranteeAmountCents,
    }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || 'Failed to update core earner');
  }
}

export interface AdminUserRow {
  id: string;
  email: string;
  full_name: string;
  account_type: string;
  subscription_status: string;
  subscription_plan?: string | null;
  is_core_earner?: boolean;
  monthly_guarantee_amount_cents?: number | null;
  unlocked_count: number;
  wallet_balance_cents: number;
  created_at?: string | Date | null;
}

export async function fetchAdminUsers(q = ''): Promise<AdminUserRow[]> {
  const res = await hidiFetch(getApiUrl(`/api/admin/users?q=${encodeURIComponent(q)}`), {
    headers: await requireAuthHeaders(false),
  });
  if (!res.ok) throw new Error('Failed to search users');
  const data = await res.json();
  return data.users || [];
}

export interface AdminEngagementRow {
  id: string;
  seeker_id: string;
  seeker_name?: string | null;
  seeker_email?: string | null;
  earner_id: string;
  earner_name?: string | null;
  earner_email?: string | null;
  booking_type?: string | null;
  pipeline_stage?: string | null;
  status?: string | null;
  scheduling_url?: string | null;
  sale_id?: string | null;
  gross_booking?: number;
  created_at?: string | Date | null;
  paid: boolean;
}

export async function fetchAdminEngagements(): Promise<AdminEngagementRow[]> {
  const res = await hidiFetch(getApiUrl('/api/admin/engagements'), {
    headers: await requireAuthHeaders(false),
  });
  if (!res.ok) throw new Error('Failed to load engagements');
  const data = await res.json();
  return data.engagements || [];
}

export async function createInsiderSessionCheckout(opts: {
  earnerId: string;
  schedulingUrl?: string;
}): Promise<{ checkoutUrl: string | null; mode: string; engagementId?: string }> {
  const res = await hidiFetch(getApiUrl('/api/billing/insider-session'), {
    method: 'POST',
    headers: await requireAuthHeaders(),
    body: JSON.stringify(opts),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || 'Failed to start insider session checkout');
  }
  return res.json();
}

export async function cancelPathwaySubscription(): Promise<void> {
  const res = await hidiFetch(getApiUrl('/api/billing/cancel-subscription'), {
    method: 'POST',
    headers: await requireAuthHeaders(),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || 'Failed to cancel subscription');
  }
}

export async function startPathwaySubscriptionCheckout(
  planId: string = 'pro'
): Promise<{ checkoutUrl: string | null; url?: string; mode: string }> {
  const headers = await requireAuthHeaders();
  const res = await hidiFetch(getApiUrl('/api/billing/checkout'), {
    method: 'POST',
    headers,
    body: JSON.stringify({
      plan_id: planId,
      productType: 'subscription',
      blueprintId: planId,
    }),
  });
  const body = await res.json().catch(() => ({}));
  if (body.mode === 'sandbox' && !body.checkoutUrl && !body.url) {
    const sandboxRes = await hidiFetch(getApiUrl('/api/billing/confirm-sandbox'), {
      method: 'POST',
      headers,
      body: JSON.stringify({
        productType: 'subscription',
        plan_id: planId,
        blueprintId: planId,
        transactionId: `sandbox_${Date.now()}`,
      }),
    });
    if (!sandboxRes.ok) throw new Error('Sandbox checkout failed');
    return { mode: 'sandbox', checkoutUrl: null, ...(await sandboxRes.json().catch(() => ({}))) };
  }
  if (!res.ok) {
    throw new Error(body.error || 'Failed to start subscription checkout');
  }
  return body;
}

export async function adminUpdatePayout(
  id: string,
  status: string,
  opts?: { notes?: string; force_transfer?: boolean }
): Promise<void> {
  const res = await hidiFetch(getApiUrl(`/api/payouts/admin/${id}`), {
    method: 'PATCH',
    headers: await requireAuthHeaders(),
    body: JSON.stringify({ status, ...opts }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || 'Failed to update payout');
  }
}

export function getLocalWaitlistEntries(): WaitlistEntry[] {
  try {
    if (typeof window === 'undefined') return [];
    const raw = localStorage.getItem('pending_waitlist_signups');
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveLocalWaitlistEntries(entries: WaitlistEntry[]): void {
  try {
    if (typeof window === 'undefined') return;
    localStorage.setItem('pending_waitlist_signups', JSON.stringify(entries));
  } catch (e) {
    console.error('Failed to save local waitlist entries:', e);
  }
}

export function getJoinedWaitlistEntries(): WaitlistEntry[] {
  try {
    if (typeof window === 'undefined') return [];
    const raw = localStorage.getItem('joined_waitlist_signups');
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function addJoinedWaitlistEntry(entry: WaitlistEntry): void {
  try {
    if (typeof window === 'undefined') return;
    const joined = getJoinedWaitlistEntries();
    if (!joined.some((e) => e.email.toLowerCase() === entry.email.toLowerCase())) {
      joined.push(entry);
      localStorage.setItem('joined_waitlist_signups', JSON.stringify(joined));
    }
  } catch (e) {
    console.error('Failed to save joined waitlist entry:', e);
  }
}

export interface PendingWaitlistEntry extends WaitlistEntry {
  syncedToDb?: boolean;
  emailSent?: boolean;
}

export async function syncPendingWaitlist(): Promise<void> {
  try {
    if (typeof window === 'undefined') return;
    const pending = getLocalWaitlistEntries() as PendingWaitlistEntry[];
    if (pending.length === 0) return;

    for (let i = 0; i < pending.length; i++) {
      const entry = pending[i];
      if (entry.syncedToDb && entry.emailSent) continue;
      try {
        const response = await withTimeout(
          hidiFetch(getApiUrl('/api/waitlist/join'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              email: entry.email,
              full_name: entry.full_name,
              role: entry.role,
              target_role: entry.target_role,
              target_company: entry.target_company,
              corridor_id: entry.corridor_id,
              origin_country: entry.origin_country,
              destination_country: entry.destination_country,
              visa_category: entry.visa_category,
              firm_name: entry.firm_name,
              bar_number: entry.bar_number,
              jurisdiction: entry.jurisdiction,
            }),
          }),
          8000,
          'Waitlist join API timed out'
        );
        if (!response.ok && response.status !== 409) {
          const text = await response.text();
          throw new Error(`Server responded with ${response.status}: ${text}`);
        }
        entry.syncedToDb = true;
        entry.emailSent = true;
        saveLocalWaitlistEntries(pending);
      } catch (err: any) {
        console.warn(`[HIDI BACKGROUND SYNC] join failed for ${entry.email}:`, err?.message || err);
      }
    }

    const remaining = pending.filter((entry) => !entry.syncedToDb || !entry.emailSent);
    saveLocalWaitlistEntries(remaining);
  } catch (err) {
    console.error('[HIDI BACKGROUND SYNC] Unhandled exception:', err);
  }
}

const BASE_SEEKERS = 184;
const BASE_EARNERS = 142;

export async function getWaitlistCounts(): Promise<{ seekerCount: number; earnerCount: number }> {
  try {
    const res = await hidiFetch(getApiUrl('/api/waitlist/counts'));
    if (res.ok) {
      const data = await res.json();
      let seekerCount = Number(data.seekerCount) || BASE_SEEKERS;
      let earnerCount = Number(data.earnerCount) || BASE_EARNERS;
      const pending = getLocalWaitlistEntries();
      pending.forEach((entry) => {
        if (entry.role === 'earner') earnerCount++;
        else seekerCount++;
      });
      return { seekerCount, earnerCount };
    }
  } catch (error) {
    console.warn('Failed to query waitlist counts:', error);
  }
  return { seekerCount: BASE_SEEKERS, earnerCount: BASE_EARNERS };
}

export function subscribeWaitlistCounts(
  onUpdate: (counts: { seekerCount: number; earnerCount: number }) => void
): () => void {
  let cancelled = false;
  const poll = async () => {
    if (cancelled) return;
    const counts = await getWaitlistCounts();
    if (!cancelled) onUpdate(counts);
  };
  poll();
  const interval = setInterval(poll, 30_000);
  return () => {
    cancelled = true;
    clearInterval(interval);
  };
}

export async function joinWaitlist(entry: WaitlistEntry): Promise<void> {
  const sanitizedEmail = entry.email.trim().toLowerCase();

  const localJoined = getJoinedWaitlistEntries();
  const localPending = getLocalWaitlistEntries();
  const alreadyOnWaitlist =
    localJoined.some((e) => e.email.toLowerCase() === sanitizedEmail) ||
    localPending.some((e) => e.email.toLowerCase() === sanitizedEmail);

  if (alreadyOnWaitlist) {
    throw new Error('You are already on the waitlist! We will notify you soon.');
  }

  const { seekerCount, earnerCount } = await getWaitlistCounts();
  if (entry.role === 'seeker' && seekerCount >= 1000) {
    throw new Error('The seeker waitlist is currently fully saturated at 1,000 members. No more spots are available.');
  }
  if (entry.role === 'earner' && earnerCount >= 1000) {
    throw new Error('The earner waitlist is currently fully saturated at 1,000 members. No more spots are available.');
  }

  const fullEntry: PendingWaitlistEntry = {
    ...entry,
    email: sanitizedEmail,
    created_at: entry.created_at || new Date().toISOString(),
    syncedToDb: false,
    emailSent: false,
  };

  const pending = getLocalWaitlistEntries() as PendingWaitlistEntry[];
  if (!pending.some((e) => e.email.toLowerCase() === sanitizedEmail)) {
    pending.push(fullEntry);
    saveLocalWaitlistEntries(pending);
  }
  addJoinedWaitlistEntry(fullEntry);

  try {
    const response = await hidiFetch(getApiUrl('/api/waitlist/join'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: sanitizedEmail,
        full_name: entry.full_name,
        role: entry.role,
        target_role: entry.target_role,
        target_company: entry.target_company,
        corridor_id: entry.corridor_id,
        origin_country: entry.origin_country,
        destination_country: entry.destination_country,
        visa_category: entry.visa_category,
        firm_name: entry.firm_name,
        bar_number: entry.bar_number,
        jurisdiction: entry.jurisdiction,
      }),
    });
    if (response.status === 409) {
      const body = await response.json().catch(() => ({}));
      throw new Error(body.error || 'Waitlist is full.');
    }
    if (response.ok || response.status === 201) {
      fullEntry.syncedToDb = true;
      fullEntry.emailSent = true;
      saveLocalWaitlistEntries(pending.filter((e) => e.email !== sanitizedEmail));
      return;
    }
  } catch (err: any) {
    if (err?.message?.includes('Waitlist is full') || err?.message?.includes('already on the waitlist')) {
      throw err;
    }
    console.warn('[WAITLIST] join API failed; queued for retry:', err);
  }

  syncPendingWaitlist().catch((err) => {
    console.warn('[HIDI BACKGROUND SYNC] scheduled retry failed:', err);
  });
}

export async function getWaitlistEntries(): Promise<WaitlistEntry[]> {
  const entriesMap = new Map<string, WaitlistEntry>();

  try {
    const res = await hidiFetch(getApiUrl('/api/waitlist/entries'), {
      headers: await requireAuthHeaders(false),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(
        res.status === 401 || res.status === 403
          ? 'Admin session expired. Sign out and sign in again.'
          : body.detail || body.error || 'Failed to load waitlist'
      );
    }
    const serverEntries = await res.json();
    if (Array.isArray(serverEntries)) {
      serverEntries.forEach((e: any) => {
        if (e.email) {
          entriesMap.set(e.email.toLowerCase(), {
            email: e.email,
            full_name: e.fullName || e.full_name || '',
            role: e.role || 'seeker',
            target_role: e.targetRole || e.target_role || '',
            target_company: e.targetCompany || e.target_company || '',
            corridor_id: e.corridorId || e.corridor_id,
            origin_country: e.originCountry || e.origin_country,
            destination_country: e.destinationCountry || e.destination_country,
            visa_category: e.visaCategory || e.visa_category,
            firm_name: e.firmName || e.firm_name,
            bar_number: e.barNumber || e.bar_number,
            jurisdiction: e.jurisdiction,
            created_at: e.createdAt || e.created_at || new Date().toISOString(),
          });
        }
      });
    }
  } catch (err: any) {
    if (err?.message?.includes('Admin session') || err?.message?.includes('Sign in required')) {
      throw err;
    }
    console.warn('Backend API waitlist fetch notice:', err);
  }

  const localJoined = getJoinedWaitlistEntries();
  const localPending = getLocalWaitlistEntries();
  [...localJoined, ...localPending].forEach((p) => {
    if (p.email && !entriesMap.has(p.email.toLowerCase())) {
      entriesMap.set(p.email.toLowerCase(), p);
    }
  });

  return Array.from(entriesMap.values()).sort((a, b) => {
    const dateA = a.created_at ? new Date(a.created_at).getTime() : 0;
    const dateB = b.created_at ? new Date(b.created_at).getTime() : 0;
    return dateB - dateA;
  });
}
