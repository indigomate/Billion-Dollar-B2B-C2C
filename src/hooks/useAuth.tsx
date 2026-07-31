import React, { createContext, useContext, useEffect, useState } from "react";
import { 
  supabase, 
  isSupabaseConfigured, 
  mapSupabaseUser, 
  db, 
  doc, 
  getDoc, 
  setDoc,
  handleFirestoreError, 
  OperationType,
  signOut as supabaseSignOut,
  auth,
  onAuthStateChanged
} from "../lib/supabaseClient";

export interface UserProfile {
  uid: string;
  email: string;
  role: "seeker" | "earner" | "legal_partner";
  fullName: string;
  isFirstTimeOnboarding: boolean;
  onboardingData?: any;
  [key: string]: any;
}

interface AuthContextType {
  user: any | null;
  profile: UserProfile | null;
  loading: boolean;
  isReady: boolean;
  isAuthPending: boolean;
  setAuthPending: (pending: boolean) => void;
  signOut: () => Promise<void>;
  updateProfile: (updates: Partial<UserProfile>) => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<any | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isReady, setIsReady] = useState(false);
  const [isAuthPending, setAuthPending] = useState(false);

  // Sync profile logic
  const syncProfile = async (userObj: any) => {
    if (!userObj) {
      setUser(null);
      setProfile(null);
      localStorage.removeItem("hidi_user_profile");
      return;
    }

    setUser(userObj);

    if (userObj && (userObj.uid === "admin_judy" || userObj.uid === "admin_tj" || userObj.uid.startsWith("admin_"))) {
      const adminProfile: UserProfile = {
        uid: userObj.uid,
        email: userObj.email || (userObj.uid === "admin_tj" ? "tjsgamerspro1@gmail.com" : "judymissi@gmail.com"),
        role: "seeker",
        fullName: userObj.displayName || (userObj.uid === "admin_tj" ? "TJ Administrator" : "Judy Administrator"),
        isFirstTimeOnboarding: false
      };
      setProfile(adminProfile);
      localStorage.setItem("hidi_user_profile", JSON.stringify(adminProfile));
      return;
    }

    try {
      const profileDoc = await getDoc(doc(db, "users", userObj.uid));
      if (profileDoc.exists()) {
        const profileData = profileDoc.data() as UserProfile;
        setProfile(profileData);
        localStorage.setItem("hidi_user_profile", JSON.stringify(profileData));
      } else {
        // If the profile does not exist in the database, automatically initialize a default profile
        const defaultProfile: UserProfile = {
          uid: userObj.uid,
          email: userObj.email || "user@example.com",
          role: "seeker",
          fullName: userObj.displayName || "HIDI User",
          isFirstTimeOnboarding: true
        };
        await setDoc(doc(db, "users", userObj.uid), defaultProfile);
        setProfile(defaultProfile);
        localStorage.setItem("hidi_user_profile", JSON.stringify(defaultProfile));
      }
    } catch (err: any) {
      const isOffline = 
        err?.message?.includes("offline") || 
        err?.message?.includes("Could not reach Cloud Firestore backend");
      
      if (isOffline) {
        console.warn("Firestore is offline, continuing with local profile caching");
      } else {
        try {
          handleFirestoreError(err, OperationType.GET, `users/${userObj.uid}`);
        } catch (thrownErr) {
          console.error("Failed to fetch profile", thrownErr);
        }
      }

      // Check if we have a locally cached profile
      const existingProfileStr = localStorage.getItem("hidi_user_profile");
      if (existingProfileStr) {
        try {
          const parsed = JSON.parse(existingProfileStr);
          if (parsed.uid === userObj.uid) {
            setProfile(parsed);
            return;
          }
        } catch (e) {
          console.error("Failed to parse cached profile", e);
        }
      }

      // If no valid profile is cached or matched, create a temporary fallback
      const tempProfile: UserProfile = {
        uid: userObj.uid,
        email: userObj.email || "user@example.com",
        role: "seeker",
        fullName: userObj.displayName || "HIDI User",
        isFirstTimeOnboarding: false
      };
      setProfile(tempProfile);
      localStorage.setItem("hidi_user_profile", JSON.stringify(tempProfile));
    }
  };

  const refreshProfile = async () => {
    if (user) {
      await syncProfile(user);
    }
  };

  const updateProfile = async (updates: Partial<UserProfile>) => {
    if (!user) return;
    
    const updatedProfile = {
      ...(profile || {}),
      ...updates,
      uid: user.uid,
      email: user.email || profile?.email || ""
    } as UserProfile;

    setProfile(updatedProfile);
    localStorage.setItem("hidi_user_profile", JSON.stringify(updatedProfile));

    try {
      await setDoc(doc(db, "users", user.uid), updatedProfile, { merge: true });
    } catch (err) {
      console.error("Failed to update profile in database:", err);
      try {
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
      } catch (e) {
        // Suppress or handle appropriately
      }
    }
  };

  const signOut = async () => {
    try {
      await supabaseSignOut(auth);
    } catch (e) {
      console.error("Failed to sign out from Firebase", e);
    }
    // Clean up local user profile, tier, and session cache thoroughly
    localStorage.removeItem("hidi_mock_user");
    localStorage.removeItem("hidi_user_profile");
    localStorage.removeItem("hidi_user_tier");
    
    // Purge any rate limiting or token state
    Object.keys(localStorage).forEach((key) => {
      if (key.startsWith("hidi_")) {
        localStorage.removeItem(key);
      }
    });

    setUser(null);
    setProfile(null);
    
    // Dispatch events for mock sync
    window.dispatchEvent(new Event("hidi_auth_change"));
  };

  useEffect(() => {
    let unsubscribeFn = () => {};

    const initializeAuth = async () => {
      // 1. Listen to real Firebase Auth changes
      const unsubscribeFirebase = onAuthStateChanged(auth, async (fbUser) => {
        let activeUser: any = null;
        if (fbUser) {
          activeUser = mapSupabaseUser(fbUser);
        } else {
          const cachedMockStr = localStorage.getItem("hidi_mock_user");
          if (cachedMockStr) {
            try {
              activeUser = JSON.parse(cachedMockStr);
            } catch (e) {
              console.error("Failed to parse cached mock user", e);
            }
          }
        }

        await syncProfile(activeUser);
        setLoading(false);
        setIsReady(true);
      });

      // 2. Also listen to auth events for manual/offline logins or state syncing
      const handleMockAuthChange = async () => {
        let updatedUser: any = null;
        if (auth.currentUser) {
          updatedUser = mapSupabaseUser(auth.currentUser);
        } else {
          const cachedMockStr = localStorage.getItem("hidi_mock_user");
          if (cachedMockStr) {
            try {
              updatedUser = JSON.parse(cachedMockStr);
            } catch (e) {
              console.error("Failed to parse cached mock user", e);
            }
          }
        }
        await syncProfile(updatedUser);
      };

      window.addEventListener("hidi_auth_change", handleMockAuthChange);
      window.addEventListener("storage", handleMockAuthChange);

      unsubscribeFn = () => {
        unsubscribeFirebase();
        window.removeEventListener("hidi_auth_change", handleMockAuthChange);
        window.removeEventListener("storage", handleMockAuthChange);
      };
    };

    initializeAuth();

    return () => {
      unsubscribeFn();
    };
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        isReady,
        isAuthPending,
        setAuthPending,
        signOut,
        updateProfile,
        refreshProfile
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
