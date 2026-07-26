import { 
  doc, 
  getDoc, 
  setDoc, 
  updateDoc, 
  collection, 
  getDocs, 
  query, 
  where, 
  addDoc,
  onSnapshot,
  db,
  auth
} from './firebaseClient'; // Points to our Firebase Client
import { isAdminEmail } from './admin';
import { getApiUrl } from './api-config';

// --- TYPES & SCHEMAS ---

export type VettedStatus = 'not_requested' | 'pending' | 'approved' | 'rejected';

export interface Profile {
  id: string; // User's authenticated UID
  created_at: string;
  email: string;
  account_type: 'seeker' | 'earner'; // Strictly constrained role
  current_company?: string | null;
  profile_verified: boolean;
  badge_visible?: boolean;
  vetted_status?: VettedStatus;
  success_score: number; // 0 to 100
  isFirstTimeOnboarding?: boolean;
  subscription_status?: 'free' | 'plus_subscriber';
}

export interface IntakeBlueprint {
  blueprint_id: string;
  guide_id: string; // Foreign key referencing profile.id
  role_title: string;
  company_name: string;
  destination_country: string;
  blueprint_document_url?: string;
  blueprint_status: 'active' | 'archived' | 'pending';
  category?: string;
  experience_min?: number;
  experience_max?: number;
  token_price?: number;
  quality?: string;
  downloads?: number;
}

export interface Engagement {
  engagement_id: string;
  seeker_id: string; // Foreign key referencing profiles.id
  earner_id: string; // Foreign key referencing profiles.id
  seeker_name?: string;
  origin?: string;
  destination?: string;
  scheduling_url: string;
  booking_type: string;
  milestone_status: 'application_submitted' | 'cv_passed_screener' | 'interview_secured' | 'offer_extended';
  review_stars?: number | null; // 1-5
  review_text_feedback?: string | null;
  gross_booking?: number;
  created_at: string;
  source?: 'calendly' | 'manual' | 'meet' | 'webhook';
}

export interface VerificationRequest {
  id: string;
  uid: string;
  email?: string;
  track: string;
  proof_url: string;
  proof_name: string;
  notes: string;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
  reviewed_at?: string | null;
  reviewer_note?: string | null;
}

export interface SaleEvent {
  id: string;
  seeker_id: string;
  earner_id: string;
  blueprint_id: string;
  blueprint_title: string;
  amount: number;
  currency: string;
  provider: 'paddle' | 'stripe' | 'sandbox';
  provider_transaction_id?: string;
  created_at: string;
}

export interface WaitlistEntry {
  email: string;
  full_name?: string;
  role: 'seeker' | 'earner';
  target_role?: string;
  target_company?: string;
  created_at?: string;
}

// --- PROFILES REPOSITORY ---

export async function fetchProfile(uid: string): Promise<Profile | null> {
  try {
    const docRef = doc(db, 'users', uid);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      const data = docSnap.data();
      return {
        id: data.uid || docSnap.id,
        created_at: data.created_at || new Date().toISOString(),
        email: data.email || '',
        account_type: data.role || data.account_type || 'seeker',
        current_company: data.current_company || data.onboardingData?.company || null,
        profile_verified: data.profile_verified || false,
        badge_visible: data.badge_visible ?? data.profile_verified ?? false,
        vetted_status: data.vetted_status || (data.profile_verified ? 'approved' : 'not_requested'),
        success_score: data.success_score ?? 100,
        isFirstTimeOnboarding: data.isFirstTimeOnboarding ?? false,
        subscription_status: data.subscription_status || 'free',
      } as Profile;
    }
    return null;
  } catch (error) {
    console.error('Failed to fetch user profile from Firebase:', error);
    throw new Error('Database connection failed. Please try again later.');
  }
}

export async function saveProfile(profile: Profile): Promise<void> {
  try {
    const docRef = doc(db, 'users', profile.id);
    await setDoc(docRef, {
      uid: profile.id,
      email: profile.email,
      role: profile.account_type,
      account_type: profile.account_type,
      created_at: profile.created_at,
      current_company: profile.current_company || null,
      profile_verified: profile.profile_verified,
      badge_visible: profile.badge_visible ?? profile.profile_verified,
      vetted_status: profile.vetted_status || (profile.profile_verified ? 'approved' : 'not_requested'),
      success_score: profile.success_score,
      subscription_status: profile.subscription_status || 'free',
      isFirstTimeOnboarding: false,
    }, { merge: true });
  } catch (error) {
    console.error('Failed to save user profile in Firebase:', error);
    throw new Error('Could not save user profile to database.');
  }
}

function mapBlueprintDoc(id: string, data: Record<string, any>): IntakeBlueprint {
  return {
    blueprint_id: id,
    guide_id: data.guide_id || data.userId || '',
    role_title: data.role_title || data.name || '',
    company_name: data.company_name || '',
    destination_country: data.destination_country || '',
    blueprint_document_url: data.blueprint_document_url || data.document_url || '',
    blueprint_status: data.blueprint_status || 'active',
    category: data.category || data.industry_track || '',
    experience_min: typeof data.experience_min === 'number' ? data.experience_min : 0,
    experience_max: typeof data.experience_max === 'number' ? data.experience_max : 20,
    token_price: typeof data.token_price === 'number' ? data.token_price : Number(data.token_price) || 0,
    quality: data.quality || 'Verified',
    downloads: typeof data.downloads === 'number' ? data.downloads : 0,
  };
}

// --- INTAKES & BLUEPRINTS REPOSITORY ---

export async function fetchAllActiveBlueprints(): Promise<IntakeBlueprint[]> {
  try {
    const blueprintsCol = collection(db, 'blueprints');
    const q = query(blueprintsCol, where('blueprint_status', '==', 'active'));
    const snapshot = await getDocs(q);
    
    return snapshot.docs.map(d => mapBlueprintDoc(d.id, d.data()));
  } catch (error) {
    console.error('Failed to fetch active blueprints from Firebase:', error);
    throw new Error('Database failed to retrieve blueprint catalog.');
  }
}

export async function fetchBlueprintsByGuide(guideId: string): Promise<IntakeBlueprint[]> {
  try {
    const blueprintsCol = collection(db, 'blueprints');
    const q = query(blueprintsCol, where('guide_id', '==', guideId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(d => mapBlueprintDoc(d.id, d.data()));
  } catch (error) {
    console.error('Failed to fetch guide blueprints from Firebase:', error);
    throw new Error('Database failed to retrieve your blueprints.');
  }
}

export async function uploadBlueprint(blueprint: Omit<IntakeBlueprint, 'blueprint_id'>): Promise<string> {
  try {
    const blueprintsCol = collection(db, 'blueprints');
    const payload = {
      guide_id: blueprint.guide_id,
      userId: blueprint.guide_id,
      role_title: blueprint.role_title,
      name: blueprint.role_title,
      company_name: blueprint.company_name || '',
      destination_country: blueprint.destination_country || '',
      blueprint_document_url: blueprint.blueprint_document_url || '',
      blueprint_status: blueprint.blueprint_status || 'active',
      category: blueprint.category || '',
      experience_min: blueprint.experience_min ?? 0,
      experience_max: blueprint.experience_max ?? 20,
      token_price: blueprint.token_price ?? 0,
      quality: blueprint.quality || 'Verified',
      downloads: blueprint.downloads ?? 0,
    };
    const docRef = await addDoc(blueprintsCol, payload);
    return docRef.id;
  } catch (error) {
    console.error('Failed to upload blueprint in Firebase:', error);
    throw new Error('Database exception during blueprint uploads.');
  }
}

// --- ENGAGEMENTS & THE FREELANCE LOOP REPOSITORY ---

export async function fetchEngagementsByRole(userId: string, role: 'seeker' | 'earner'): Promise<Engagement[]> {
  try {
    const engagementsCol = collection(db, 'engagements');
    const fieldToFilter = role === 'seeker' ? 'seeker_id' : 'earner_id';
    const q = query(engagementsCol, where(fieldToFilter, '==', userId));
    const snapshot = await getDocs(q);

    return snapshot.docs.map(docSnap => {
      const data = docSnap.data();
      return {
        engagement_id: docSnap.id,
        seeker_id: data.seeker_id || '',
        earner_id: data.earner_id || '',
        seeker_name: data.seeker_name || '',
        origin: data.origin || '',
        destination: data.destination || '',
        scheduling_url: data.scheduling_url || '',
        booking_type: data.booking_type || '',
        milestone_status: data.milestone_status || 'application_submitted',
        review_stars: data.review_stars || null,
        review_text_feedback: data.review_text_feedback || null,
        gross_booking: typeof data.gross_booking === 'number' ? data.gross_booking : Number(data.gross_booking) || 0,
        created_at: data.created_at || new Date().toISOString(),
        source: data.source || 'manual',
      } as Engagement;
    });
  } catch (error) {
    console.error(`Failed to fetch engagements for ${role} from Firebase:`, error);
    throw new Error('Engagement logs currently inaccessible.');
  }
}

export function subscribeEngagementsByRole(
  userId: string,
  role: 'seeker' | 'earner',
  onUpdate: (engagements: Engagement[]) => void
): () => void {
  try {
    const engagementsCol = collection(db, 'engagements');
    const fieldToFilter = role === 'seeker' ? 'seeker_id' : 'earner_id';
    const q = query(engagementsCol, where(fieldToFilter, '==', userId));
    return onSnapshot(q, (snapshot) => {
      const rows = snapshot.docs.map(docSnap => {
        const data = docSnap.data();
        return {
          engagement_id: docSnap.id,
          seeker_id: data.seeker_id || '',
          earner_id: data.earner_id || '',
          seeker_name: data.seeker_name || '',
          origin: data.origin || '',
          destination: data.destination || '',
          scheduling_url: data.scheduling_url || '',
          booking_type: data.booking_type || '',
          milestone_status: data.milestone_status || 'application_submitted',
          review_stars: data.review_stars || null,
          review_text_feedback: data.review_text_feedback || null,
          gross_booking: typeof data.gross_booking === 'number' ? data.gross_booking : Number(data.gross_booking) || 0,
          created_at: data.created_at || new Date().toISOString(),
          source: data.source || 'manual',
        } as Engagement;
      });
      rows.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      onUpdate(rows);
    }, (error) => {
      console.warn('Real-time engagements subscription failed:', error);
      fetchEngagementsByRole(userId, role).then(onUpdate).catch(() => onUpdate([]));
    });
  } catch (error) {
    console.error('Failed to set up engagements listener:', error);
    return () => {};
  }
}

export async function recordEngagement(engagement: Omit<Engagement, 'engagement_id'>): Promise<string> {
  try {
    const engagementsCol = collection(db, 'engagements');
    const docRef = await addDoc(engagementsCol, {
      ...engagement,
      created_at: engagement.created_at || new Date().toISOString()
    });
    return docRef.id;
  } catch (error) {
    console.error('Failed to schedule engagement in Firebase:', error);
    throw new Error('Database failure during scheduling sequence.');
  }
}

export async function updateMilestoneAndFeedback(
  engagementId: string, 
  milestone_status: Engagement['milestone_status'],
  stars?: number | null,
  feedback?: string | null
): Promise<void> {
  try {
    const docRef = doc(db, 'engagements', engagementId);
    await updateDoc(docRef, {
      milestone_status,
      ...(stars !== undefined && { review_stars: stars }),
      ...(feedback !== undefined && { review_text_feedback: feedback })
    });
  } catch (error) {
    console.error('Failed to update engagement details in Firebase:', error);
    throw new Error('Unable to commit milestone changes.');
  }
}

// --- DIAGNOSTICS & SYSTEM CONNECTION STATE ---

export interface DbConnectionDiagnostics {
  isConfigured: boolean;
  lastUsedSource: 'firebase' | 'firestore_local';
  lastError: string | null;
}

export const dbDiagnostics: DbConnectionDiagnostics = {
  isConfigured: true,
  lastUsedSource: 'firebase',
  lastError: null,
};

export function getDbDiagnostics(): DbConnectionDiagnostics {
  return dbDiagnostics;
}

// --- LOCAL STORAGE RESILIENCY HELPERS ---

export function getLocalWaitlistEntries(): WaitlistEntry[] {
  try {
    if (typeof window === 'undefined') return [];
    const raw = localStorage.getItem('pending_waitlist_signups');
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    console.error('Failed to parse local waitlist entries:', e);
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
  } catch (e) {
    console.error('Failed to parse joined waitlist entries:', e);
    return [];
  }
}

export function addJoinedWaitlistEntry(entry: WaitlistEntry): void {
  try {
    if (typeof window === 'undefined') return;
    const joined = getJoinedWaitlistEntries();
    if (!joined.some(e => e.email.toLowerCase() === entry.email.toLowerCase())) {
      joined.push(entry);
      localStorage.setItem('joined_waitlist_signups', JSON.stringify(joined));
    }
  } catch (e) {
    console.error('Failed to save joined waitlist entry:', e);
  }
}

// Helper to wrap a promise with a timeout
function withTimeout<T>(promise: Promise<T>, ms: number, errorMessage = "Operation timed out"): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(errorMessage));
    }, ms);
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

// Helper function to retry asynchronous operations with exponential backoff and detailed logging
async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  retries = 3,
  delay = 1000,
  contextName = "Operation"
): Promise<T> {
  let lastError: any;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      console.log(`[RETRY SYSTEM] Attempt ${attempt}/${retries} for '${contextName}'...`);
      return await fn();
    } catch (err: any) {
      lastError = err;
      console.error(
        `[RETRY SYSTEM] Attempt ${attempt}/${retries} failed for '${contextName}'. Error details:`,
        err?.message || err
      );
      if (attempt < retries) {
        const backoffDelay = delay * Math.pow(2, attempt - 1);
        console.log(`[RETRY SYSTEM] Waiting ${backoffDelay}ms before next attempt for '${contextName}'...`);
        await new Promise((resolve) => setTimeout(resolve, backoffDelay));
      }
    }
  }
  console.error(`[RETRY SYSTEM] All ${retries} attempts failed for '${contextName}'.`);
  throw lastError;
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

    console.log(`[HIDI BACKGROUND SYNC] Found ${pending.length} offline waitlist entries. Checking sync status...`);
    let hasChanges = false;

    for (let i = 0; i < pending.length; i++) {
      const entry = pending[i];
      const sanitizedEmail = entry.email.trim().toLowerCase();
      
      // 1. Sync to Database if not already done
      if (!entry.syncedToDb) {
        try {
          const docId = btoa(sanitizedEmail).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "").slice(0, 60);
          const docRef = doc(db, 'waitlist', docId);
          
          await withTimeout(
            retryWithBackoff(
              async () => {
                await setDoc(docRef, {
                  email: sanitizedEmail,
                  full_name: entry.full_name,
                  role: entry.role,
                  target_role: entry.target_role,
                  target_company: entry.target_company,
                  created_at: entry.created_at || new Date().toISOString()
                });
              },
              3,
              1000,
              `Firestore Sync for ${sanitizedEmail}`
            ),
            5000,
            "Firestore sync timed out"
          );
          
          entry.syncedToDb = true;
          hasChanges = true;
          console.log(`[HIDI BACKGROUND SYNC] Successfully synced database record for ${sanitizedEmail}`);
        } catch (dbErr: any) {
          console.warn(`[HIDI BACKGROUND SYNC] Database sync failed for ${sanitizedEmail}, will retry later. Details:`, dbErr?.message || dbErr);
        }
      }

      // 2. Dispatch Welcome Email if DB is synced but email not sent yet
      if (entry.syncedToDb && !entry.emailSent) {
        try {
          await withTimeout(
            retryWithBackoff(
              async () => {
                const response = await fetch(getApiUrl('/api/waitlist/welcome'), {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json'
                  },
                  body: JSON.stringify({
                    email: entry.email,
                    full_name: entry.full_name,
                    role: entry.role,
                    target_role: entry.target_role,
                    target_company: entry.target_company
                  })
                });
                if (!response.ok) {
                  const text = await response.text();
                  throw new Error(`Server responded with ${response.status}: ${text || response.statusText}`);
                }
              },
              3,
              1000,
              `Email API Sync for ${sanitizedEmail}`
            ),
            15000,
            "Email API sync timed out"
          );
          
          entry.emailSent = true;
          hasChanges = true;
          console.log(`[HIDI BACKGROUND SYNC] Successfully synced welcome email dispatch for ${sanitizedEmail}`);
        } catch (emailErr: any) {
          console.warn(`[HIDI BACKGROUND SYNC] Email sync failed for ${sanitizedEmail}, will retry later. Details:`, emailErr?.message || emailErr);
        }
      }

      // Save progressive states so we don't lose status if tab is closed or reloaded mid-sync
      if (hasChanges) {
        saveLocalWaitlistEntries(pending);
      }
    }

    // Filter out completely synced entries
    const remaining = pending.filter(entry => !entry.syncedToDb || !entry.emailSent);
    saveLocalWaitlistEntries(remaining);
  } catch (err) {
    console.error('[HIDI BACKGROUND SYNC] Unhandled exception during sync loop:', err);
  }
}

// --- WAITLIST REPOSITORY ---

const BASE_SEEKERS = 184;
const BASE_EARNERS = 142;

export async function getWaitlistCounts(): Promise<{ seekerCount: number; earnerCount: number }> {
  let dbSeekers = 0;
  let dbEarners = 0;

  const isAdmin = isAdminEmail(auth.currentUser?.email);

  if (isAdmin) {
    try {
      const waitlistCol = collection(db, 'waitlist');
      const snapshot = await getDocs(waitlistCol);
      
      snapshot.docs.forEach(doc => {
        const data = doc.data();
        if (data.role === 'earner') {
          dbEarners++;
        } else {
          dbSeekers++;
        }
      });
    } catch (error) {
      console.warn('Failed to query remote waitlist counts, using base only:', error);
    }
  }

  // Include any local offline pending registrations
  const pending = getLocalWaitlistEntries();
  pending.forEach(entry => {
    if (entry.role === 'earner') {
      dbEarners++;
    } else {
      dbSeekers++;
    }
  });

  return {
    seekerCount: BASE_SEEKERS + dbSeekers,
    earnerCount: BASE_EARNERS + dbEarners,
  };
}

export function subscribeWaitlistCounts(
  onUpdate: (counts: { seekerCount: number; earnerCount: number }) => void
): () => void {
  const isAdmin = isAdminEmail(auth.currentUser?.email);

  if (!isAdmin) {
    // If not an admin, immediately trigger counts callback with static counts + local pending and return dummy unsubscribe
    getWaitlistCounts().then(onUpdate);
    return () => {};
  }

  try {
    const waitlistCol = collection(db, 'waitlist');
    return onSnapshot(waitlistCol, (snapshot) => {
      let dbSeekers = 0;
      let dbEarners = 0;
      
      snapshot.docs.forEach(doc => {
        const data = doc.data();
        if (data.role === 'earner') {
          dbEarners++;
        } else {
          dbSeekers++;
        }
      });

      // Merge offline pending counts
      const pending = getLocalWaitlistEntries();
      pending.forEach(entry => {
        if (entry.role === 'earner') {
          dbEarners++;
        } else {
          dbSeekers++;
        }
      });

      onUpdate({
        seekerCount: BASE_SEEKERS + dbSeekers,
        earnerCount: BASE_EARNERS + dbEarners
      });
    }, (error) => {
      console.warn('Real-time waitlist subscription failed, falling back to static count updates:', error);
      getWaitlistCounts().then(onUpdate);
    });
  } catch (error) {
    console.error('Failed to set up waitlist listener:', error);
    getWaitlistCounts().then(onUpdate);
    return () => {};
  }
}

export async function joinWaitlist(entry: WaitlistEntry): Promise<void> {
  const sanitizedEmail = entry.email.trim().toLowerCase();
  
  // Predictable unique document ID
  const docId = btoa(sanitizedEmail).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "").slice(0, 60);
  const docRef = doc(db, 'waitlist', docId);

  // Check locally if they already signed up
  const localJoined = getJoinedWaitlistEntries();
  const localPending = getLocalWaitlistEntries();
  
  const alreadyOnWaitlist = 
    localJoined.some(e => e.email.toLowerCase() === sanitizedEmail) ||
    localPending.some(e => e.email.toLowerCase() === sanitizedEmail);

  if (alreadyOnWaitlist) {
    throw new Error('You are already on the waitlist! We will notify you soon.');
  }

  // Try checking the remote Firestore too with a quick 2-second timeout
  try {
    const docSnap = await withTimeout(getDoc(docRef), 2000, "Firestore duplicate check timed out");
    if (docSnap.exists()) {
      addJoinedWaitlistEntry(entry);
      throw new Error('You are already on the waitlist! We will notify you soon.');
    }
  } catch (error: any) {
    if (error.message && error.message.includes('already on the waitlist')) {
      throw error;
    }
    console.warn("Could not check duplicate status on remote Firestore (relying on offline checks):", error);
  }

  // Get current capacity limits (1000 threshold)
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
    emailSent: false
  };

  // Add immediately to local storage pending list and joined list!
  const pending = getLocalWaitlistEntries() as PendingWaitlistEntry[];
  if (!pending.some(e => e.email.toLowerCase() === sanitizedEmail)) {
    pending.push(fullEntry);
    saveLocalWaitlistEntries(pending);
  }
  addJoinedWaitlistEntry(fullEntry);

  // Trigger background sync asynchronously (without awaiting it)
  // This guarantees sub-millisecond, zero-wait UI resolution for the user!
  syncPendingWaitlist().catch(err => {
    console.warn("[HIDI BACKGROUND SYNC] Instant background sync trigger failed/scheduled for later:", err);
  });
}

export async function getWaitlistEntries(): Promise<WaitlistEntry[]> {
  try {
    const waitlistCol = collection(db, 'waitlist');
    const snapshot = await getDocs(waitlistCol);
    
    const dbEntries = snapshot.docs.map(docSnap => {
      const data = docSnap.data();
      return {
        email: data.email || '',
        full_name: data.full_name || '',
        role: data.role || 'seeker',
        target_role: data.target_role || '',
        target_company: data.target_company || '',
        created_at: data.created_at,
      } as WaitlistEntry;
    });

    // Merge with local pending entries that aren't synced yet
    const pending = getLocalWaitlistEntries();
    const merged = [...dbEntries];
    
    pending.forEach(p => {
      if (!merged.some(m => m.email.toLowerCase() === p.email.toLowerCase())) {
        merged.push(p);
      }
    });

    return merged.sort((a, b) => {
      const dateA = a.created_at ? new Date(a.created_at).getTime() : 0;
      const dateB = b.created_at ? new Date(b.created_at).getTime() : 0;
      return dateB - dateA;
    });
  } catch (error) {
    console.error('Failed to fetch waitlist from Firebase, loading local storage entries instead:', error);
    const local = [...getJoinedWaitlistEntries(), ...getLocalWaitlistEntries()];
    return local.sort((a, b) => {
      const dateA = a.created_at ? new Date(a.created_at).getTime() : 0;
      const dateB = b.created_at ? new Date(b.created_at).getTime() : 0;
      return dateB - dateA;
    });
  }
}

// --- VERIFICATION REQUESTS ---

function mapVerificationDoc(id: string, data: Record<string, any>): VerificationRequest {
  return {
    id,
    uid: data.uid || '',
    email: data.email || '',
    track: data.track || '',
    proof_url: data.proof_url || '',
    proof_name: data.proof_name || '',
    notes: data.notes || '',
    status: data.status || 'pending',
    created_at: data.created_at || new Date().toISOString(),
    reviewed_at: data.reviewed_at || null,
    reviewer_note: data.reviewer_note || null,
  };
}

export async function submitVerificationRequest(input: {
  uid: string;
  email?: string;
  track: string;
  proof_url: string;
  proof_name: string;
  notes: string;
}): Promise<string> {
  try {
    const colRef = collection(db, 'verification_requests');
    const docRef = await addDoc(colRef, {
      uid: input.uid,
      email: input.email || '',
      track: input.track,
      proof_url: input.proof_url,
      proof_name: input.proof_name,
      notes: input.notes,
      status: 'pending',
      created_at: new Date().toISOString(),
      reviewed_at: null,
      reviewer_note: null,
    });

    // Owners may only move into pending — badge/subscription fields stay server/admin gated
    const userRef = doc(db, 'users', input.uid);
    await setDoc(userRef, {
      vetted_status: 'pending',
    }, { merge: true });

    return docRef.id;
  } catch (error) {
    console.error('Failed to submit verification request:', error);
    throw new Error('Could not submit verification request.');
  }
}

export async function fetchMyVerificationRequest(uid: string): Promise<VerificationRequest | null> {
  try {
    const colRef = collection(db, 'verification_requests');
    const q = query(colRef, where('uid', '==', uid));
    const snapshot = await getDocs(q);
    if (snapshot.empty) return null;
    const sorted = snapshot.docs
      .map(d => mapVerificationDoc(d.id, d.data()))
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    return sorted[0];
  } catch (error) {
    console.error('Failed to fetch verification request:', error);
    return null;
  }
}

export async function fetchPendingVerificationRequests(): Promise<VerificationRequest[]> {
  try {
    const colRef = collection(db, 'verification_requests');
    const q = query(colRef, where('status', '==', 'pending'));
    const snapshot = await getDocs(q);
    return snapshot.docs
      .map(d => mapVerificationDoc(d.id, d.data()))
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  } catch (error) {
    console.error('Failed to fetch pending verification requests:', error);
    throw new Error('Could not load verification queue.');
  }
}

export function subscribePendingVerificationRequests(
  onUpdate: (requests: VerificationRequest[]) => void
): () => void {
  try {
    const colRef = collection(db, 'verification_requests');
    const q = query(colRef, where('status', '==', 'pending'));
    return onSnapshot(q, (snapshot) => {
      const rows = snapshot.docs
        .map(d => mapVerificationDoc(d.id, d.data()))
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      onUpdate(rows);
    }, (error) => {
      console.warn('Verification queue subscription failed:', error);
      fetchPendingVerificationRequests().then(onUpdate).catch(() => onUpdate([]));
    });
  } catch (error) {
    console.error('Failed to subscribe to verification queue:', error);
    return () => {};
  }
}

export async function reviewVerificationRequest(
  requestId: string,
  uid: string,
  decision: 'approved' | 'rejected',
  reviewerNote?: string
): Promise<void> {
  try {
    const requestRef = doc(db, 'verification_requests', requestId);
    await updateDoc(requestRef, {
      status: decision,
      reviewed_at: new Date().toISOString(),
      reviewer_note: reviewerNote || null,
    });

    const userRef = doc(db, 'users', uid);
    await setDoc(userRef, {
      vetted_status: decision,
      profile_verified: decision === 'approved',
      badge_visible: decision === 'approved',
    }, { merge: true });
  } catch (error) {
    console.error('Failed to review verification request:', error);
    throw new Error('Could not update verification decision.');
  }
}

// --- SALES / PURCHASES ---

export async function recordSale(sale: Omit<SaleEvent, 'id' | 'created_at'> & { created_at?: string }): Promise<string> {
  // Client-side sales writes are forbidden by Firestore rules.
  // Entitlements must be granted via /api/billing/* after payment verification.
  throw new Error('Sales must be recorded server-side after verified payment.');
}

export async function unlockBlueprintPurchase(input: {
  seekerId: string;
  blueprintId: string;
}): Promise<void> {
  throw new Error('Blueprint unlocks must be granted server-side after verified payment.');
}

export async function fetchUnlockedBlueprints(uid: string): Promise<string[]> {
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return [];
    const unlocked = snap.data()?.unlocked_blueprints;
    return Array.isArray(unlocked) ? unlocked.map(String) : [];
  } catch (error) {
    console.error('Failed to load unlocked blueprints:', error);
    return [];
  }
}

export function subscribeSalesByEarner(
  earnerId: string,
  onUpdate: (sales: SaleEvent[]) => void
): () => void {
  try {
    const salesCol = collection(db, 'sales');
    const q = query(salesCol, where('earner_id', '==', earnerId));
    return onSnapshot(q, (snapshot) => {
      const rows = snapshot.docs.map(docSnap => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          seeker_id: data.seeker_id || '',
          earner_id: data.earner_id || '',
          blueprint_id: data.blueprint_id || '',
          blueprint_title: data.blueprint_title || '',
          amount: typeof data.amount === 'number' ? data.amount : Number(data.amount) || 0,
          currency: data.currency || 'USD',
          provider: data.provider || 'sandbox',
          provider_transaction_id: data.provider_transaction_id || '',
          created_at: data.created_at || new Date().toISOString(),
        } as SaleEvent;
      });
      rows.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      onUpdate(rows);
    }, (error) => {
      console.warn('Sales subscription failed:', error);
      onUpdate([]);
    });
  } catch (error) {
    console.error('Failed to subscribe to sales:', error);
    return () => {};
  }
}

/** Paginated active blueprints for marketplace scale */
export async function fetchAllActiveBlueprintsPaginated(pageSize = 50): Promise<IntakeBlueprint[]> {
  try {
    const blueprintsCol = collection(db, 'blueprints');
    const q = query(blueprintsCol, where('blueprint_status', '==', 'active'));
    const snapshot = await getDocs(q);
    const rows = snapshot.docs.map(d => mapBlueprintDoc(d.id, d.data()));
    return rows.slice(0, pageSize);
  } catch (error) {
    console.error('Failed to fetch active blueprints from Firebase:', error);
    throw new Error('Database failed to retrieve blueprint catalog.');
  }
}
