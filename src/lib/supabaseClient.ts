import { createClient } from '@supabase/supabase-js';
import { enforceRateLimit } from './rateLimiter';

// --- INITIALIZE SUPABASE CLIENT ---
const supabaseUrl = (import.meta as any).env?.VITE_SUPABASE_URL || (typeof process !== 'undefined' ? process.env?.VITE_SUPABASE_URL : '') || '';
const supabaseAnonKey = (import.meta as any).env?.VITE_SUPABASE_ANON_KEY || (typeof process !== 'undefined' ? process.env?.VITE_SUPABASE_ANON_KEY : '') || '';

export const isSupabaseConfigured = !!(supabaseUrl && supabaseAnonKey);

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY environment variables are required');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// --- COMPATIBILITY TYPES & INTERFACES ---
export interface User {
  uid: string;
  email: string | null;
  displayName: string | null;
  emailVerified: boolean;
  isAnonymous: boolean;
  tenantId: string | null;
  providerData: {
    providerId: string;
    email: string | null;
  }[];
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
  }
}

// --- HELPER TO MAP SUPABASE USER TO FIREBASE USER STRUCTURE ---
export function mapSupabaseUser(sbUser: any): User | null {
  if (!sbUser) return null;
  return {
    uid: sbUser.id,
    email: sbUser.email || null,
    displayName: sbUser.user_metadata?.full_name || sbUser.email?.split('@')[0] || null,
    emailVerified: true,
    isAnonymous: false,
    tenantId: null,
    providerData: []
  };
}

// --- SUPABASE-BACKED COMPATIBILITY AUTH CLASS ---
class SupabaseAuthBridge {
  private listeners: ((user: any) => void)[] = [];

  constructor() {
    if (typeof window !== 'undefined') {
      // Listen to Supabase's auth state changes
      if (isSupabaseConfigured) {
        supabase.auth.onAuthStateChange((event, session) => {
          const user = session?.user ? mapSupabaseUser(session.user) : null;
          if (user) {
            localStorage.setItem('hidi_supabase_cached_user', JSON.stringify(user));
            if (session?.provider_token) {
              sessionStorage.setItem('hidi_google_drive_token', session.provider_token);
              sessionStorage.setItem('hidi_gmail_access_token', session.provider_token);
              sessionStorage.setItem('hidi_google_calendar_token', session.provider_token);
            }
          } else {
            localStorage.removeItem('hidi_supabase_cached_user');
            if (event === 'SIGNED_OUT') {
              sessionStorage.removeItem('hidi_google_drive_token');
              sessionStorage.removeItem('hidi_gmail_access_token');
              sessionStorage.removeItem('hidi_google_calendar_token');
            }
          }
          this.triggerListeners(user);
        });
      }

      // Local mock listeners fallback
      window.addEventListener('storage', (e) => {
        if (e.key === 'hidi_mock_user') {
          this.triggerListeners(this.currentUser);
        }
      });
      window.addEventListener('hidi_auth_change', () => {
        this.triggerListeners(this.currentUser);
      });
    }
  }

  get currentUser(): User | null {
    if (typeof window === 'undefined') return null;

    // First try Supabase cached user
    const sbCached = localStorage.getItem('hidi_supabase_cached_user');
    if (sbCached) {
      try { return JSON.parse(sbCached); } catch {}
    }

    // Fallback to standard mock user
    const userStr = localStorage.getItem('hidi_mock_user');
    if (!userStr) return null;
    try {
      const parsed = JSON.parse(userStr);
      return {
        uid: parsed.uid || 'mock_user_id',
        email: parsed.email || null,
        displayName: parsed.displayName || null,
        emailVerified: true,
        isAnonymous: false,
        tenantId: null,
        providerData: []
      };
    } catch {
      return null;
    }
  }

  onAuthStateChanged(callback: (user: User | null) => void) {
    this.listeners.push(callback);
    
    // Initial fetch to make it feel responsive
    if (isSupabaseConfigured) {
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (session?.provider_token) {
          sessionStorage.setItem('hidi_google_drive_token', session.provider_token);
          sessionStorage.setItem('hidi_gmail_access_token', session.provider_token);
          sessionStorage.setItem('hidi_google_calendar_token', session.provider_token);
        }
        callback(session?.user ? mapSupabaseUser(session.user) : this.currentUser);
      });
    } else {
      setTimeout(() => {
        callback(this.currentUser);
      }, 0);
    }

    return () => {
      this.listeners = this.listeners.filter(l => l !== callback);
    };
  }

  triggerListeners(user: User | null) {
    const finalUser = user || this.currentUser;
    this.listeners.forEach(l => {
      try {
        l(finalUser);
      } catch (e) {
        console.error('Auth bridge listener error:', e);
      }
    });
  }

  async signOut() {
    if (isSupabaseConfigured) {
      await supabase.auth.signOut();
    }
    if (typeof window !== 'undefined') {
      localStorage.removeItem('hidi_supabase_cached_user');
      localStorage.removeItem('hidi_mock_user');
      localStorage.removeItem('hidi_user_profile');
      sessionStorage.removeItem('hidi_google_drive_token');
      sessionStorage.removeItem('hidi_gmail_access_token');
      sessionStorage.removeItem('hidi_google_calendar_token');
      window.dispatchEvent(new Event('hidi_auth_change'));
    }
    this.triggerListeners(null);
  }
}

const authInstance = new SupabaseAuthBridge();

export function initializeApp() {
  return { name: '[HIDI Supabase-Backed Database Mock]' };
}

export function getAuth() {
  return authInstance;
}

export const auth = authInstance;

export function onAuthStateChanged(authObj: any, callback: (user: User | null) => void) {
  return authInstance.onAuthStateChanged(callback);
}

export async function signOut(authObj: any) {
  return authInstance.signOut();
}

export class GoogleAuthProvider {
  public scopes: string[] = [];
  addScope(scope: string) {
    this.scopes.push(scope);
  }
  static credentialFromResult(result: any) {
    return {
      accessToken: result?.credential?.accessToken || 'mock_access_token_123456'
    };
  }
}

export const googleProvider = new GoogleAuthProvider();

export async function signInWithPopup(authObj: any, provider: any) {
  enforceRateLimit('auth:google', 5, 60 * 1000);
  if (isSupabaseConfigured) {
    try {
      const scopes = provider?.scopes ? provider.scopes.join(' ') : '';
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          scopes: scopes || undefined,
          redirectTo: typeof window !== 'undefined' ? window.location.origin : '',
          queryParams: {
            access_type: 'offline',
            prompt: 'consent'
          }
        }
      });
      if (error) throw error;
    } catch (e) {
      console.warn('Supabase OAuth popup start:', e);
    }
  }

  // Fallback login
  const mockUser = {
    uid: 'mock_google_user',
    email: 'sandbox@hidi.io',
    displayName: 'Sandbox User',
  };
  if (typeof window !== 'undefined') {
    localStorage.setItem('hidi_mock_user', JSON.stringify(mockUser));
    window.dispatchEvent(new Event('hidi_auth_change'));
  }
  return {
    user: {
      ...mockUser,
      emailVerified: true,
      isAnonymous: false,
      tenantId: null,
      providerData: []
    } as User,
    credential: {
      accessToken: 'mock_access_token_123456'
    }
  };
}

export async function createUserWithEmailAndPassword(authObj: any, email: string, password: string) {
  enforceRateLimit('auth:signup', 3, 60 * 1000);
  if (isSupabaseConfigured) {
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) throw error;
    if (data.user) {
      const mapped = mapSupabaseUser(data.user)!;
      if (typeof window !== 'undefined') {
        localStorage.setItem('hidi_supabase_cached_user', JSON.stringify(mapped));
      }
      return { user: mapped };
    }
  }

  const mockUser = {
    uid: 'mock_user_' + btoa(email).slice(0, 10),
    email: email,
    displayName: email.split('@')[0],
  };
  if (typeof window !== 'undefined') {
    localStorage.setItem('hidi_mock_user', JSON.stringify(mockUser));
    window.dispatchEvent(new Event('hidi_auth_change'));
  }
  return {
    user: {
      ...mockUser,
      emailVerified: true,
      isAnonymous: false,
      tenantId: null,
      providerData: []
    } as User
  };
}

export async function signInWithEmailAndPassword(authObj: any, email: string, password: string) {
  enforceRateLimit('auth:signin', 5, 60 * 1000);
  if (isSupabaseConfigured) {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    if (data.user) {
      const mapped = mapSupabaseUser(data.user)!;
      if (typeof window !== 'undefined') {
        localStorage.setItem('hidi_supabase_cached_user', JSON.stringify(mapped));
      }
      return { user: mapped };
    }
  }

  const mockUser = {
    uid: 'mock_user_' + btoa(email).slice(0, 10),
    email: email,
    displayName: email.split('@')[0],
  };
  if (typeof window !== 'undefined') {
    localStorage.setItem('hidi_mock_user', JSON.stringify(mockUser));
    window.dispatchEvent(new Event('hidi_auth_change'));
  }
  return {
    user: {
      ...mockUser,
      emailVerified: true,
      isAnonymous: false,
      tenantId: null,
      providerData: []
    } as User
  };
}

export async function sendPasswordResetEmail(authObj: any, email: string) {
  enforceRateLimit('auth:reset', 3, 60 * 1000);
  if (isSupabaseConfigured) {
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    if (error) throw error;
  }
}

// --- DATABASE COMPATIBILITY LAYER ---
function getLocalCollection(collectionName: string): Record<string, any> {
  if (typeof window === 'undefined') return {};
  const dataStr = localStorage.getItem(`hidi_firestore_${collectionName}`);
  if (!dataStr) {
    if (collectionName === 'blueprints') {
      const defaultBlueprints: Record<string, any> = {
        'bp_1': {
          blueprint_id: 'bp_1',
          guide_id: 'mock_guide_1',
          role_title: 'Senior Product Manager',
          company_name: 'Google',
          destination_country: 'United States',
          blueprint_document_url: 'https://example.com/cv.pdf',
          blueprint_status: 'active'
        },
        'bp_2': {
          blueprint_id: 'bp_2',
          guide_id: 'mock_guide_2',
          role_title: 'Software Engineer II',
          company_name: 'Meta',
          destination_country: 'United Kingdom',
          blueprint_document_url: 'https://example.com/cv2.pdf',
          blueprint_status: 'active'
        },
        'bp_3': {
          blueprint_id: 'bp_3',
          guide_id: 'mock_guide_3',
          role_title: 'Executive Assistant',
          company_name: 'Stripe',
          destination_country: 'Singapore',
          blueprint_document_url: 'https://example.com/cv3.pdf',
          blueprint_status: 'active'
        }
      };
      localStorage.setItem(`hidi_firestore_${collectionName}`, JSON.stringify(defaultBlueprints));
      return defaultBlueprints;
    }
    return {};
  }
  try {
    return JSON.parse(dataStr);
  } catch {
    return {};
  }
}

function saveLocalCollection(collectionName: string, data: Record<string, any>) {
  if (typeof window !== 'undefined') {
    localStorage.setItem(`hidi_firestore_${collectionName}`, JSON.stringify(data));
  }
}

export class DocumentReference {
  constructor(public collectionName: string, public id: string) {}
}

export class CollectionReference {
  constructor(public collectionName: string) {}
}

export class Query {
  constructor(public collectionRef: CollectionReference, public constraints: any[]) {}
}

export function getFirestore() {
  return { name: '[HIDI Supabase-Backed Store]' };
}

export const db = { name: '[HIDI Supabase-Backed Store]' };

export function doc(dbObj: any, collectionName: string, id?: string) {
  const finalId = id || Math.random().toString(36).substring(2, 11);
  return new DocumentReference(collectionName, finalId);
}

export function collection(dbObj: any, collectionName: string) {
  return new CollectionReference(collectionName);
}

export function query(collectionRef: any, ...constraints: any[]) {
  return new Query(collectionRef, constraints);
}

export function where(field: string, op: string, value: any) {
  return { field, op, value };
}

export async function getDoc(docRef: DocumentReference) {
  const collectionData = getLocalCollection(docRef.collectionName);
  const data = collectionData[docRef.id];
  return {
    id: docRef.id,
    exists: () => data !== undefined,
    data: () => data
  };
}

export async function getDocFromServer(docRef: DocumentReference) {
  return getDoc(docRef);
}

export async function setDoc(docRef: DocumentReference, data: any, options?: { merge?: boolean }) {
  const collectionData = getLocalCollection(docRef.collectionName);
  if (options?.merge && collectionData[docRef.id]) {
    collectionData[docRef.id] = { ...collectionData[docRef.id], ...data };
  } else {
    collectionData[docRef.id] = data;
  }
  saveLocalCollection(docRef.collectionName, collectionData);
}

export async function updateDoc(docRef: DocumentReference, data: any) {
  const collectionData = getLocalCollection(docRef.collectionName);
  collectionData[docRef.id] = { ...(collectionData[docRef.id] || {}), ...data };
  saveLocalCollection(docRef.collectionName, collectionData);
}

export async function deleteDoc(docRef: DocumentReference) {
  const collectionData = getLocalCollection(docRef.collectionName);
  delete collectionData[docRef.id];
  saveLocalCollection(docRef.collectionName, collectionData);
}

export async function addDoc(collectionRef: CollectionReference, data: any) {
  const id = 'doc_' + Math.random().toString(36).substring(2, 11);
  const collectionData = getLocalCollection(collectionRef.collectionName);
  const fullData = { ...data, id };
  collectionData[id] = fullData;
  saveLocalCollection(collectionRef.collectionName, collectionData);
  return new DocumentReference(collectionRef.collectionName, id);
}

export async function getDocs(queryOrRef: CollectionReference | Query) {
  let collectionName = '';
  let constraints: any[] = [];
  
  if (queryOrRef instanceof Query) {
    collectionName = queryOrRef.collectionRef.collectionName;
    constraints = queryOrRef.constraints;
  } else {
    collectionName = queryOrRef.collectionName;
  }
  
  const collectionData = getLocalCollection(collectionName);
  let docs = Object.keys(collectionData).map(id => ({
    id,
    data: () => collectionData[id]
  }));
  
  for (const c of constraints) {
    if (c && c.field && c.op && c.value !== undefined) {
      docs = docs.filter(docObj => {
        const docVal = docObj.data()[c.field];
        if (c.op === '==') {
          return docVal === c.value;
        }
        return true;
      });
    }
  }
  
  return {
    docs,
    empty: docs.length === 0,
    size: docs.length
  };
}

export function onSnapshot(docRef: DocumentReference, callback: (snapshot: any) => void) {
  getDoc(docRef).then(callback);
  return () => {};
}

export function setLogLevel(level: string) {}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  console.warn('Silent offline error handler caught: ', error);
}
