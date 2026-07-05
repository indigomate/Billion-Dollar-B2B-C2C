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
  db
} from './supabaseClient';
import { getSupabase } from './supabase.ts';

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
  const supabase = getSupabase() as any;
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', uid)
        .maybeSingle();
      
      if (error) {
        console.error('Supabase fetchProfile error:', error);
        throw error;
      }
      
      if (data) {
        return {
          id: data.id,
          created_at: data.created_at || new Date().toISOString(),
          email: data.email || '',
          account_type: data.account_type || 'seeker',
          current_company: data.current_company || null,
          profile_verified: data.profile_verified ?? false,
          success_score: data.success_score ?? 100,
          isFirstTimeOnboarding: data.is_first_time_onboarding ?? false,
        };
      }
      return null;
    } catch (err) {
      console.error('Supabase fetchProfile failed, falling back to local/default:', err);
    }
  }

  // --- Firestore Fallback ---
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
    console.error('Failed to fetch user profile:', error);
    throw new Error('Database connection failed. Please try again later.');
  }
}

export async function saveProfile(profile: Profile): Promise<void> {
  const supabase = getSupabase() as any;
  if (supabase) {
    try {
      const { error } = await supabase
        .from('profiles')
        .upsert({
          id: profile.id,
          email: profile.email,
          account_type: profile.account_type,
          current_company: profile.current_company || null,
          profile_verified: profile.profile_verified,
          success_score: profile.success_score,
          created_at: profile.created_at,
          is_first_time_onboarding: profile.isFirstTimeOnboarding ?? false,
        });

      if (error) {
        console.error('Supabase saveProfile error:', error);
        throw error;
      }
      return;
    } catch (err) {
      console.error('Supabase saveProfile failed, saving to local state:', err);
    }
  }

  // --- Firestore Fallback ---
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
    console.error('Failed to save user profile:', error);
    throw new Error('Could not save user profile to database.');
  }
}

// --- INTANES & BLUEPRINTS REPOSITORY ---

export async function fetchAllActiveBlueprints(): Promise<IntakeBlueprint[]> {
  const supabase = getSupabase() as any;
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('intake_blueprints')
        .select('*')
        .eq('blueprint_status', 'active');

      if (error) {
        console.error('Supabase fetchAllActiveBlueprints error:', error);
        throw error;
      }

      return (data || []).map((row: any) => ({
        blueprint_id: row.blueprint_id,
        guide_id: row.guide_id,
        role_title: row.role_title,
        company_name: row.company_name,
        destination_country: row.destination_country,
        blueprint_document_url: row.blueprint_document_url || '',
        blueprint_status: row.blueprint_status || 'active',
      }));
    } catch (err) {
      console.error('Supabase fetch blueprints failed, falling back:', err);
    }
  }

  // --- Firestore Fallback ---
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
    console.error('Failed to fetch active blueprints:', error);
    throw new Error('Database failed to retrieve blueprint catalog.');
  }
}

export async function uploadBlueprint(blueprint: Omit<IntakeBlueprint, 'blueprint_id'>): Promise<string> {
  const supabase = getSupabase() as any;
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('intake_blueprints')
        .insert({
          guide_id: blueprint.guide_id,
          role_title: blueprint.role_title,
          company_name: blueprint.company_name,
          destination_country: blueprint.destination_country,
          blueprint_document_url: blueprint.blueprint_document_url || '',
          blueprint_status: 'active',
        })
        .select('blueprint_id')
        .single();

      if (error) {
        console.error('Supabase uploadBlueprint error:', error);
        throw error;
      }

      return data?.blueprint_id || '';
    } catch (err) {
      console.error('Supabase uploadBlueprint failed, falling back:', err);
    }
  }

  // --- Firestore Fallback ---
  try {
    const blueprintsCol = collection(db, 'blueprints');
    const docRef = await addDoc(blueprintsCol, {
      ...blueprint,
      blueprint_status: 'active',
    });
    return docRef.id;
  } catch (error) {
    console.error('Failed to upload blueprint:', error);
    throw new Error('Database exception during blueprint uploads.');
  }
}

// --- ENGAGEMENTS & THE FREELANCE LOOP REPOSITORY ---

export async function fetchEngagementsByRole(userId: string, role: 'seeker' | 'earner'): Promise<Engagement[]> {
  const supabase = getSupabase() as any;
  if (supabase) {
    try {
      const filterField = role === 'seeker' ? 'seeker_id' : 'earner_id';
      const { data, error } = await supabase
        .from('engagements')
        .select('*')
        .eq(filterField, userId);

      if (error) {
        console.error('Supabase fetchEngagementsByRole error:', error);
        throw error;
      }

      return (data || []).map((row: any) => ({
        engagement_id: row.engagement_id,
        seeker_id: row.seeker_id,
        earner_id: row.earner_id,
        scheduling_url: row.scheduling_url,
        booking_type: row.booking_type,
        milestone_status: row.milestone_status || 'application_submitted',
        review_stars: row.review_stars || null,
        review_text_feedback: row.review_text_feedback || null,
        created_at: row.created_at || new Date().toISOString(),
      }));
    } catch (err) {
      console.error('Supabase fetch engagements failed, falling back:', err);
    }
  }

  // --- Firestore Fallback ---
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
    console.error(`Failed to fetch engagements for ${role}:`, error);
    throw new Error('Engagement logs currently inaccessible.');
  }
}

export async function recordEngagement(engagement: Omit<Engagement, 'engagement_id'>): Promise<string> {
  const supabase = getSupabase() as any;
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('engagements')
        .insert({
          seeker_id: engagement.seeker_id,
          earner_id: engagement.earner_id,
          scheduling_url: engagement.scheduling_url,
          booking_type: engagement.booking_type,
          milestone_status: engagement.milestone_status || 'application_submitted',
        })
        .select('engagement_id')
        .single();

      if (error) {
        console.error('Supabase recordEngagement error:', error);
        throw error;
      }

      return data?.engagement_id || '';
    } catch (err) {
      console.error('Supabase recordEngagement failed, falling back:', err);
    }
  }

  // --- Firestore Fallback ---
  try {
    const engagementsCol = collection(db, 'engagements');
    const docRef = await addDoc(engagementsCol, {
      ...engagement,
      created_at: new Date().toISOString()
    });
    return docRef.id;
  } catch (error) {
    console.error('Failed to schedule engagement:', error);
    throw new Error('Database failure during scheduling sequence.');
  }
}

export async function updateMilestoneAndFeedback(
  engagementId: string, 
  milestone_status: Engagement['milestone_status'],
  stars?: number | null,
  feedback?: string | null
): Promise<void> {
  const supabase = getSupabase() as any;
  if (supabase) {
    try {
      const updateData: any = { milestone_status };
      if (stars !== undefined) updateData.review_stars = stars;
      if (feedback !== undefined) updateData.review_text_feedback = feedback;

      const { error } = await supabase
        .from('engagements')
        .update(updateData)
        .eq('engagement_id', engagementId);

      if (error) {
        console.error('Supabase updateMilestoneAndFeedback error:', error);
        throw error;
      }
      return;
    } catch (err) {
      console.error('Supabase update milestone failed, falling back:', err);
    }
  }

  // --- Firestore Fallback ---
  try {
    const docRef = doc(db, 'engagements', engagementId);
    await updateDoc(docRef, {
      milestone_status,
      ...(stars !== undefined && { review_stars: stars }),
      ...(feedback !== undefined && { review_text_feedback: feedback })
    });
  } catch (error) {
    console.error('Failed to update engagement details:', error);
    throw new Error('Unable to commit milestone changes.');
  }
}

export interface DbConnectionDiagnostics {
  isConfigured: boolean;
  lastUsedSource: 'supabase' | 'firestore_local';
  lastError: string | null;
}

export const dbDiagnostics: DbConnectionDiagnostics = {
  isConfigured: !!getSupabase(),
  lastUsedSource: getSupabase() ? 'supabase' : 'firestore_local',
  lastError: getSupabase() ? null : 'Supabase credentials are not configured in your application environment. Check your .env file or platform settings for VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.',
};

export function getDbDiagnostics(): DbConnectionDiagnostics {
  const supabase = getSupabase();
  dbDiagnostics.isConfigured = !!supabase;
  if (supabase) {
    dbDiagnostics.lastUsedSource = 'supabase';
    dbDiagnostics.lastError = null;
  } else {
    dbDiagnostics.lastUsedSource = 'firestore_local';
    dbDiagnostics.lastError = 'Supabase credentials are not configured in your application environment. Check your .env file or platform settings for VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.';
  }
  return dbDiagnostics;
}

export async function joinWaitlist(entry: WaitlistEntry): Promise<void> {
  const supabase = getSupabase() as any;
  if (supabase) {
    try {
      const { error } = await supabase
        .from('waitlist')
        .insert({
          email: entry.email,
          full_name: entry.full_name || null,
          role: entry.role,
          target_role: entry.target_role || null,
          target_company: entry.target_company || null,
        });
      if (error) {
        if (error.code === '23505') {
          dbDiagnostics.lastUsedSource = 'supabase';
          dbDiagnostics.lastError = null;
          throw new Error('You are already on the waitlist! We will notify you soon.');
        }
        console.warn('Supabase joinWaitlist warning:', error);
        throw error;
      }
      dbDiagnostics.lastUsedSource = 'supabase';
      dbDiagnostics.lastError = null;
      return;
    } catch (err: any) {
      if (err.message?.includes('already on the waitlist')) throw err;
      dbDiagnostics.lastUsedSource = 'firestore_local';
      dbDiagnostics.lastError = err.message || String(err);
      console.warn('Supabase joinWaitlist warning, falling back:', err);
    }
  } else {
    dbDiagnostics.lastUsedSource = 'firestore_local';
    dbDiagnostics.lastError = 'VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY environment variables are missing.';
  }

  // --- Firestore Fallback ---
  try {
    const waitlistCol = collection(db, 'waitlist');
    // Simple check for duplicate email in Firestore (not atomic but good enough for fallback)
    const q = query(waitlistCol, where('email', '==', entry.email));
    const snapshot = await getDocs(q);
    if (!snapshot.empty) {
      throw new Error('You are already on the waitlist! We will notify you soon.');
    }

    await addDoc(waitlistCol, {
      ...entry,
      created_at: new Date().toISOString()
    });
  } catch (error) {
    console.error('Failed to join waitlist:', error);
    throw error;
  }
}

export async function getWaitlistEntries(): Promise<WaitlistEntry[]> {
  const supabase = getSupabase() as any;
  if (supabase) {
    try {
      console.log('Initiating Supabase waitlist fetch...');
      const { data, error } = await supabase
        .from('waitlist')
        .select('id, email, full_name, role, target_role, target_company, created_at')
        .order('created_at', { ascending: false });

      console.log('Raw Supabase waitlist fetch response:', { data, error });

      if (error) {
        console.error('Supabase client returned an error during fetch:', {
          message: error.message,
          details: error.details,
          hint: error.hint,
          code: error.code,
        });
        throw error;
      }

      dbDiagnostics.lastUsedSource = 'supabase';
      dbDiagnostics.lastError = null;
      return (data || []).map((row: any) => ({
        email: row.email,
        full_name: row.full_name || '',
        role: row.role || 'seeker',
        target_role: row.target_role || '',
        target_company: row.target_company || '',
        created_at: row.created_at,
      }));
    } catch (err: any) {
      dbDiagnostics.lastUsedSource = 'firestore_local';
      dbDiagnostics.lastError = err.message || String(err);
      console.error('Supabase fetch waitlist failed, falling back to local/Firestore storage:', err);
    }
  } else {
    dbDiagnostics.lastUsedSource = 'firestore_local';
    dbDiagnostics.lastError = 'VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY environment variables are missing.';
  }

  // Fallback to Firestore
  try {
    const waitlistCol = collection(db, 'waitlist');
    const snapshot = await getDocs(waitlistCol);
    return snapshot.docs.map(doc => {
      const data = doc.data();
      return {
        email: data.email || '',
        full_name: data.full_name || '',
        role: data.role || 'seeker',
        target_role: data.target_role || '',
        target_company: data.target_company || '',
        created_at: data.created_at,
      };
    });
  } catch (error) {
    console.error('Failed to fetch waitlist:', error);
    return [];
  }
}

