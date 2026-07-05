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
  auth
} from "../lib/supabaseClient";

export interface UserProfile {
  uid: string;
  email: string;
  role: "seeker" | "earner";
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

  // Sync profile logic
  const syncProfile = async (userObj: any) => {
    if (!userObj) {
      setUser(null);
      setProfile(null);
      localStorage.removeItem("hidi_user_profile");
      return;
    }

    setUser(userObj);

    try {
      const profileDoc = await getDoc(doc(db, "users", userObj.uid));
      if (profileDoc.exists()) {
        const profileData = profileDoc.data() as UserProfile;
        setProfile(profileData);
        localStorage.setItem("hidi_user_profile", JSON.stringify(profileData));
      } else {
        throw new Error("Profile does not exist in db");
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
    if (isSupabaseConfigured) {
      try {
        await supabaseSignOut(auth);
      } catch (e) {
        console.error("Failed to sign out from Supabase", e);
      }
    }
    // Clean up local mock user and cache
    localStorage.removeItem("hidi_mock_user");
    localStorage.removeItem("hidi_user_profile");
    setUser(null);
    setProfile(null);
    
    // Dispatch events for mock sync
    window.dispatchEvent(new Event("hidi_auth_change"));
  };

  useEffect(() => {
    let unsubscribeFn = () => {};

    const initializeAuth = async () => {
      let activeUser: any = null;

      if (isSupabaseConfigured) {
        try {
          const { data: { session } } = await supabase.auth.getSession();
          if (session?.user) {
            activeUser = mapSupabaseUser(session.user);
          }
        } catch (e) {
          console.error("Failed to fetch Supabase session", e);
        }
      }

      // Fallback to local mock user
      if (!activeUser) {
        const localMockUserStr = localStorage.getItem("hidi_mock_user");
        if (localMockUserStr) {
          try {
            activeUser = JSON.parse(localMockUserStr);
          } catch (e) {
            console.error("Failed to parse local mock user", e);
          }
        }
      }

      await syncProfile(activeUser);
      setIsReady(false); // Ensure ready is only set after we initialized
      setLoading(false);
      setIsReady(true);

      // Listen to auth state changes
      if (isSupabaseConfigured) {
        const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
          let updatedUser: any = null;
          if (session?.user) {
            updatedUser = mapSupabaseUser(session.user);
          } else {
            const localMockUserStr = localStorage.getItem("hidi_mock_user");
            if (localMockUserStr) {
              try {
                updatedUser = JSON.parse(localMockUserStr);
              } catch (e) {}
            }
          }
          await syncProfile(updatedUser);
        });

        unsubscribeFn = () => {
          subscription.unsubscribe();
        };
      } else {
        const handleMockAuthChange = async () => {
          let updatedUser: any = null;
          const localMockUserStr = localStorage.getItem("hidi_mock_user");
          if (localMockUserStr) {
            try {
              updatedUser = JSON.parse(localMockUserStr);
            } catch (e) {}
          }
          await syncProfile(updatedUser);
        };

        window.addEventListener("hidi_auth_change", handleMockAuthChange);
        window.addEventListener("storage", handleMockAuthChange);

        unsubscribeFn = () => {
          window.removeEventListener("hidi_auth_change", handleMockAuthChange);
          window.removeEventListener("storage", handleMockAuthChange);
        };
      }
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
