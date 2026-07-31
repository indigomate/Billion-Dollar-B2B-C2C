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
} from './supabaseClient'; // Points to our Firebase Client
import { getApiUrl } from './api-config';

// --- TYPES & SCHEMAS ---

export interface Profile {
  id: string; // User's authenticated UID
  created_at: string;
  email: string;
  account_type: 'seeker' | 'earner'; // Strictly constrained role
  current_company?: string | null;
  profile_verified: boolean;
  success_score: number; // 0 to 100
  isFirstTimeOnboarding?: boolean;
}

export interface IntakeBlueprint {
  blueprint_id: string;
  guide_id: string; // Foreign key referencing profile.id
  role_title: string;
  company_name: string;
  destination_country: string;
  blueprint_document_url?: string;
  blueprint_status: 'active' | 'archived' | 'pending';
}

export interface Engagement {
  engagement_id: string;
  seeker_id: string; // Foreign key referencing profiles.id
  earner_id: string; // Foreign key referencing profiles.id
  scheduling_url: string;
  booking_type: string;
  milestone_status: 'application_submitted' | 'cv_passed_screener' | 'interview_secured' | 'offer_extended';
  review_stars?: number | null; // 1-5
  review_text_feedback?: string | null;
  created_at: string;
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

// --- PROFILES REPOSITORY ---

export async function fetchProfile(uid: string): Promise<Profile | null> {
  try {
    const docRef = doc(db, 'users', uid);
    const docSnap = await withTimeout(
      retryWithBackoff(() => getDoc(docRef), 3, 1000, `Fetch Profile ${uid}`),
      5000,
      'Fetch profile timed out'
    );
    if (docSnap.exists()) {
      const data = docSnap.data();
      return {
        id: data.uid || docSnap.id,
        created_at: data.created_at || new Date().toISOString(),
        email: data.email || '',
        account_type: data.role || data.account_type || 'seeker',
        current_company: data.current_company || data.onboardingData?.company || null,
        profile_verified: data.profile_verified || false,
        success_score: data.success_score ?? 100,
        isFirstTimeOnboarding: data.isFirstTimeOnboarding ?? false,
      } as Profile;
    }
    return null;
  } catch (error) {
    console.error('Failed to fetch user profile from Firebase:', error);
    return null;
  }
}

export async function saveProfile(profile: Profile): Promise<void> {
  try {
    const docRef = doc(db, 'users', profile.id);
    await withTimeout(
      retryWithBackoff(
        () => setDoc(docRef, {
          uid: profile.id,
          email: profile.email,
          role: profile.account_type,
          account_type: profile.account_type,
          created_at: profile.created_at,
          current_company: profile.current_company || null,
          profile_verified: profile.profile_verified,
          success_score: profile.success_score,
          isFirstTimeOnboarding: false,
        }, { merge: true }),
        3,
        1000,
        `Save Profile ${profile.id}`
      ),
      5000,
      'Save profile timed out'
    );
  } catch (error) {
    console.error('Failed to save user profile in Firebase:', error);
    throw new Error('Could not save user profile to database.');
  }
}

// --- INTAKES & BLUEPRINTS REPOSITORY ---

export async function fetchAllActiveBlueprints(): Promise<IntakeBlueprint[]> {
  try {
    const blueprintsCol = collection(db, 'blueprints');
    const q = query(blueprintsCol, where('blueprint_status', '==', 'active'));
    const snapshot = await withTimeout(
      retryWithBackoff(() => getDocs(q), 3, 1000, 'Fetch Active Blueprints'),
      5000,
      'Fetch active blueprints timed out'
    );
    
    return snapshot.docs.map(doc => {
      const data = doc.data();
      return {
        blueprint_id: doc.id,
        guide_id: data.guide_id || '',
        role_title: data.role_title || '',
        company_name: data.company_name || '',
        destination_country: data.destination_country || '',
        blueprint_document_url: data.blueprint_document_url || '',
        blueprint_status: data.blueprint_status || 'active',
      } as IntakeBlueprint;
    });
  } catch (error) {
    console.error('Failed to fetch active blueprints from Firebase:', error);
    return [];
  }
}

export async function uploadBlueprint(blueprint: Omit<IntakeBlueprint, 'blueprint_id'>): Promise<string> {
  try {
    const blueprintsCol = collection(db, 'blueprints');
    const docRef = await withTimeout(
      retryWithBackoff(() => addDoc(blueprintsCol, {
        ...blueprint,
        blueprint_status: 'active',
      }), 3, 1000, 'Upload Blueprint'),
      5000,
      'Upload blueprint timed out'
    );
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
    const snapshot = await withTimeout(
      retryWithBackoff(() => getDocs(q), 3, 1000, `Fetch Engagements for ${userId}`),
      5000,
      'Fetch engagements timed out'
    );

    return snapshot.docs.map(doc => {
      const data = doc.data();
      return {
        engagement_id: doc.id,
        seeker_id: data.seeker_id || '',
        earner_id: data.earner_id || '',
        scheduling_url: data.scheduling_url || '',
        booking_type: data.booking_type || '',
        milestone_status: data.milestone_status || 'application_submitted',
        review_stars: data.review_stars || null,
        review_text_feedback: data.review_text_feedback || null,
        created_at: data.created_at || new Date().toISOString(),
      } as Engagement;
    });
  } catch (error) {
    console.error(`Failed to fetch engagements for ${role} from Firebase:`, error);
    return [];
  }
}

export async function recordEngagement(engagement: Omit<Engagement, 'engagement_id'>): Promise<string> {
  try {
    const engagementsCol = collection(db, 'engagements');
    const docRef = await withTimeout(
      retryWithBackoff(() => addDoc(engagementsCol, {
        ...engagement,
        created_at: new Date().toISOString()
      }), 3, 1000, 'Record Engagement'),
      5000,
      'Record engagement timed out'
    );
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
    await withTimeout(
      retryWithBackoff(() => updateDoc(docRef, {
        milestone_status,
        ...(stars !== undefined && { review_stars: stars }),
        ...(feedback !== undefined && { review_text_feedback: feedback })
      }), 3, 1000, `Update Engagement ${engagementId}`),
      5000,
      'Update engagement timed out'
    );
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
                  full_name: entry.full_name || '',
                  role: entry.role,
                  target_role: entry.target_role || '',
                  target_company: entry.target_company || '',
                  corridor_id: entry.corridor_id || '',
                  origin_country: entry.origin_country || '',
                  destination_country: entry.destination_country || '',
                  visa_category: entry.visa_category || '',
                  firm_name: entry.firm_name || '',
                  bar_number: entry.bar_number || '',
                  jurisdiction: entry.jurisdiction || '',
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
            5000,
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
  const entriesMap = new Map<string, WaitlistEntry>();

  // 1. Try fetching from backend API (PostgreSQL DB table)
  try {
    const res = await fetch(getApiUrl('/api/waitlist/entries'));
    if (res.ok) {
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
              created_at: e.createdAt || e.created_at || new Date().toISOString()
            });
          }
        });
      }
    }
  } catch (err) {
    console.warn('Backend API waitlist fetch notice:', err);
  }

  // 2. Try fetching from Firestore cloud collection
  try {
    const waitlistCol = collection(db, 'waitlist');
    const snapshot = await getDocs(waitlistCol);
    
    snapshot.docs.forEach(doc => {
      const data = doc.data();
      if (data.email) {
        entriesMap.set(data.email.toLowerCase(), {
          email: data.email || '',
          full_name: data.full_name || '',
          role: data.role || 'seeker',
          target_role: data.target_role || '',
          target_company: data.target_company || '',
          created_at: data.created_at || new Date().toISOString(),
        });
      }
    });
  } catch (error) {
    console.warn('Firestore waitlist fetch notice:', error);
  }

  // 3. Merge with local storage entries
  const localJoined = getJoinedWaitlistEntries();
  const localPending = getLocalWaitlistEntries();

  [...localJoined, ...localPending].forEach(p => {
    if (p.email && !entriesMap.has(p.email.toLowerCase())) {
      entriesMap.set(p.email.toLowerCase(), p);
    }
  });

  const merged = Array.from(entriesMap.values());
  return merged.sort((a, b) => {
    const dateA = a.created_at ? new Date(a.created_at).getTime() : 0;
    const dateB = b.created_at ? new Date(b.created_at).getTime() : 0;
    return dateB - dateA;
  });
}
