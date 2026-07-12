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
        success_score: data.success_score ?? 100,
        isFirstTimeOnboarding: data.isFirstTimeOnboarding ?? false,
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
      success_score: profile.success_score,
      isFirstTimeOnboarding: false,
    }, { merge: true });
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
    const snapshot = await getDocs(q);
    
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
    throw new Error('Database failed to retrieve blueprint catalog.');
  }
}

export async function uploadBlueprint(blueprint: Omit<IntakeBlueprint, 'blueprint_id'>): Promise<string> {
  try {
    const blueprintsCol = collection(db, 'blueprints');
    const docRef = await addDoc(blueprintsCol, {
      ...blueprint,
      blueprint_status: 'active',
    });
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
    throw new Error('Engagement logs currently inaccessible.');
  }
}

export async function recordEngagement(engagement: Omit<Engagement, 'engagement_id'>): Promise<string> {
  try {
    const engagementsCol = collection(db, 'engagements');
    const docRef = await addDoc(engagementsCol, {
      ...engagement,
      created_at: new Date().toISOString()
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

// --- WAITLIST REPOSITORY ---

export async function getWaitlistCounts(): Promise<{ seekerCount: number; earnerCount: number }> {
  try {
    if (!auth.currentUser) {
      // Return default/cached counts to preserve privacy & prevent unauthenticated permission errors
      return { seekerCount: 842, earnerCount: 759 };
    }
    const waitlistCol = collection(db, 'waitlist');
    const snapshot = await getDocs(waitlistCol);
    let realSeekers = 0;
    let realEarners = 0;
    snapshot.docs.forEach(doc => {
      const data = doc.data();
      if (data.role === 'earner') {
        realEarners++;
      } else {
        realSeekers++;
      }
    });
    return {
      seekerCount: Math.min(1000, 842 + realSeekers),
      earnerCount: Math.min(1000, 759 + realEarners),
    };
  } catch (error) {
    console.info('Waitlist counts read-access restricted for public users. Using default counts.');
    return { seekerCount: 842, earnerCount: 759 };
  }
}

export function subscribeWaitlistCounts(
  onUpdate: (counts: { seekerCount: number; earnerCount: number }) => void
): () => void {
  try {
    if (!auth.currentUser) {
      // For public users, provide default/cached counts and don't trigger firestore snapshot listener
      onUpdate({ seekerCount: 842, earnerCount: 759 });
      return () => {};
    }

    const waitlistCol = collection(db, 'waitlist');
    return onSnapshot(waitlistCol, (snapshot) => {
      let realSeekers = 0;
      let realEarners = 0;
      snapshot.docs.forEach(doc => {
        const data = doc.data();
        if (data.role === 'earner') {
          realEarners++;
        } else {
          realSeekers++;
        }
      });
      onUpdate({
        seekerCount: Math.min(1000, 842 + realSeekers),
        earnerCount: Math.min(1000, 759 + realEarners)
      });
    }, (error) => {
      console.info('Real-time waitlist updates restricted for current session role:', error.message);
      onUpdate({ seekerCount: 842, earnerCount: 759 });
    });
  } catch (error) {
    console.info('Failed to set up waitlist listener:', error);
    onUpdate({ seekerCount: 842, earnerCount: 759 });
    return () => {};
  }
}

export async function joinWaitlist(entry: WaitlistEntry): Promise<void> {
  try {
    // Generate a secure, predictable document ID based on their email
    // This allows us to check for duplicates using a direct getDoc() which is fully allowed by rules,
    // avoiding collection-wide query leaks.
    const docId = btoa(entry.email.toLowerCase()).replace(/=/g, "").slice(0, 60);
    const docRef = doc(db, 'waitlist', docId);

    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      throw new Error('You are already on the waitlist! We will notify you soon.');
    }

    // Enforce 1000 seeker and 1000 earner maximum logic
    const { seekerCount, earnerCount } = await getWaitlistCounts();
    if (entry.role === 'seeker' && seekerCount >= 1000) {
      throw new Error('The seeker waitlist is currently fully saturated at 1,000 members. No more spots are available.');
    }
    if (entry.role === 'earner' && earnerCount >= 1000) {
      throw new Error('The earner waitlist is currently fully saturated at 1,000 members. No more spots are available.');
    }

    await setDoc(docRef, {
      ...entry,
      created_at: new Date().toISOString()
    });
  } catch (error: any) {
    console.error('Failed to join waitlist in Firebase:', error);
    throw error;
  }
}

export async function getWaitlistEntries(): Promise<WaitlistEntry[]> {
  try {
    const waitlistCol = collection(db, 'waitlist');
    const snapshot = await getDocs(waitlistCol);
    
    // Sort descending by created_at client side for better presentation if needed
    const entries = snapshot.docs.map(doc => {
      const data = doc.data();
      return {
        email: data.email || '',
        full_name: data.full_name || '',
        role: data.role || 'seeker',
        target_role: data.target_role || '',
        target_company: data.target_company || '',
        created_at: data.created_at,
      } as WaitlistEntry;
    });

    return entries.sort((a, b) => {
      const dateA = a.created_at ? new Date(a.created_at).getTime() : 0;
      const dateB = b.created_at ? new Date(b.created_at).getTime() : 0;
      return dateB - dateA;
    });
  } catch (error) {
    console.error('Failed to fetch waitlist from Firebase:', error);
    return [];
  }
}
