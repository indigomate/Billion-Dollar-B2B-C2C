import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  signInWithPopup as fbSignInWithPopup, 
  GoogleAuthProvider as fbGoogleAuthProvider, 
  signOut as fbSignOut, 
  onAuthStateChanged as fbOnAuthStateChanged,
  createUserWithEmailAndPassword as fbCreateUserWithEmailAndPassword,
  signInWithEmailAndPassword as fbSignInWithEmailAndPassword,
  sendPasswordResetEmail as fbSendPasswordResetEmail
} from 'firebase/auth';
import { 
  getFirestore, 
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  doc as fbDoc, 
  getDoc as fbGetDoc, 
  getDocFromServer as fbGetDocFromServer,
  setDoc as fbSetDoc, 
  updateDoc as fbUpdateDoc, 
  deleteDoc as fbDeleteDoc, 
  collection as fbCollection, 
  getDocs as fbGetDocs, 
  query as fbQuery, 
  where as fbWhere, 
  addDoc as fbAddDoc, 
  onSnapshot as fbOnSnapshot,
  orderBy as fbOrderBy,
  limit as fbLimit,
  DocumentReference,
  CollectionReference
} from 'firebase/firestore';
import {
  getStorage as fbGetStorage,
  ref as fbStorageRef,
  uploadBytes as fbUploadBytes,
  getDownloadURL as fbGetDownloadURL
} from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';

// Initialize the real Firebase App and services
const app = initializeApp(firebaseConfig);

// Force connection to the default/standard database as requested by the user, with local offline persistence
export let db: any;
try {
  db = initializeFirestore(app, {
    localCache: persistentLocalCache({
      tabManager: persistentMultipleTabManager()
    })
  });
} catch (error) {
  console.warn("Failed to initialize Firestore with persistent local cache, falling back to default:", error);
  db = getFirestore(app);
}

export const auth = getAuth(app);
export const storage = fbGetStorage(app);

// Re-export standard Firestore functions
export { 
  fbDoc as doc, 
  fbGetDoc as getDoc, 
  fbGetDocFromServer as getDocFromServer,
  fbSetDoc as setDoc, 
  fbUpdateDoc as updateDoc, 
  fbDeleteDoc as deleteDoc, 
  fbCollection as collection, 
  fbGetDocs as getDocs, 
  fbQuery as query, 
  fbWhere as where, 
  fbAddDoc as addDoc, 
  fbOnSnapshot as onSnapshot,
  fbOrderBy as orderBy,
  fbLimit as limit,
  DocumentReference,
  CollectionReference
};

// Re-export Storage helpers
export {
  fbStorageRef as storageRef,
  fbUploadBytes as uploadBytes,
  fbGetDownloadURL as getDownloadURL
};

// Re-export standard Auth functions and classes
export { 
  fbSignInWithPopup as signInWithPopup, 
  fbGoogleAuthProvider as GoogleAuthProvider, 
  fbSignOut as signOut, 
  fbOnAuthStateChanged as onAuthStateChanged,
  fbCreateUserWithEmailAndPassword as createUserWithEmailAndPassword,
  fbSignInWithEmailAndPassword as signInWithEmailAndPassword,
  fbSendPasswordResetEmail as sendPasswordResetEmail
};

// Re-create the User interface to match existing code expectations
export interface User {
  uid: string;
  email: string | null;
  displayName: string | null;
  emailVerified: boolean;
  isAnonymous: boolean;
  tenantId: string | null;
  providerData: any[];
}

export const googleProvider = new fbGoogleAuthProvider();

// Custom types/enums for compatibility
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
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  console.error('Firestore operation failed:', { operationType, path, error });
  throw error;
}

export function mapAuthUser(user: any) {
  if (!user) return null;
  return {
    uid: user.uid || user.id,
    email: user.email || null,
    displayName: user.displayName || user.user_metadata?.full_name || null,
    emailVerified: true,
    isAnonymous: false,
    tenantId: null,
    providerData: []
  };
}
