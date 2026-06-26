import { Header } from "./components/Header";
import { Hero } from "./components/Hero";
import { PartnerLogos } from "./components/PartnerLogos";
import { InteractiveSandbox } from "./components/InteractiveSandbox";
import { Features } from "./components/Features";
import { BlueprintStack } from "./components/BlueprintStack";
import { Stats } from "./components/Stats";
import { Steps } from "./components/Steps";
import { Pricing } from "./components/Pricing";
import { Footer } from "./components/Footer";
import { Dashboard } from "./components/Dashboard/Dashboard";
import { Onboarding } from "./components/Onboarding/Onboarding";
import { InfoPage } from "./components/InfoPage";
import { SmoothScroll } from "./components/ui/SmoothScroll";
import { AuthModal } from "./components/Auth/AuthModal";
import { useEffect, useState } from "react";
import { auth, db, handleFirestoreError, OperationType } from "./lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";

export const navigate = (url: string) => {
  window.history.pushState({}, '', url);
  window.dispatchEvent(new Event('pushstate'));
};

export default function App() {
  const [isReady, setIsReady] = useState(false);
  const [path, setPath] = useState(window.location.pathname.replace(/\/$/, ""));
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    const handleAuthCheck = async () => {
      const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
        let activeUser = firebaseUser;
        
        // Fallback to local mock user if Firebase has no authenticated user but we have one stored locally
        if (!activeUser) {
          const localMockUserStr = localStorage.getItem('hidi_mock_user');
          if (localMockUserStr) {
            try {
              activeUser = JSON.parse(localMockUserStr);
            } catch (e) {
              console.error("Failed to parse local mock user", e);
            }
          }
        }

        if (activeUser) {
          setUser(activeUser);
          try {
            const profileDoc = await getDoc(doc(db, 'users', activeUser.uid));
            if (profileDoc.exists()) {
              const profile = profileDoc.data();
              localStorage.setItem('hidi_user_profile', JSON.stringify(profile));
            }
          } catch (err: any) {
            const isOffline = err?.message?.includes('offline') || err?.message?.includes('Could not reach Cloud Firestore backend');
            if (isOffline) {
              console.warn("Firestore is offline, continuing with local profile caching");
            } else {
              try {
                handleFirestoreError(err, OperationType.GET, `users/${activeUser.uid}`);
              } catch (thrownErr) {
                console.error("Failed to fetch profile", thrownErr);
              }
            }
            // If Firestore is offline or fails, make sure hidi_user_profile exists so we don't block access
            const existingProfile = localStorage.getItem('hidi_user_profile');
            if (!existingProfile) {
              const tempProfile = {
                uid: activeUser.uid,
                email: activeUser.email || 'user@example.com',
                role: 'seeker',
                fullName: activeUser.displayName || 'HIDI User',
                isFirstTimeOnboarding: false
              };
              localStorage.setItem('hidi_user_profile', JSON.stringify(tempProfile));
            }
          }
        } else {
          setUser(null);
          localStorage.removeItem('hidi_user_profile');
        }
        setIsReady(true);
      });

      return unsubscribe;
    };

    let unsubFn: any;
    handleAuthCheck().then(unsub => {
      unsubFn = unsub;
    });

    return () => {
      if (unsubFn) unsubFn();
    };
  }, []);

  useEffect(() => {
    const handleLocationChange = () => {
      setPath(window.location.pathname.replace(/\/$/, ""));
    };

    window.addEventListener('pushstate', handleLocationChange);
    window.addEventListener('popstate', handleLocationChange);
    
    return () => {
      window.removeEventListener('pushstate', handleLocationChange);
      window.removeEventListener('popstate', handleLocationChange);
    };
  }, []);

  if (!isReady) return null;

  if (path === '/dashboard' || path === '/seeker/dashboard') {
    return <Dashboard />;
  }

  if (path === '/onboarding' || path === '/seeker/onboarding' || path === '/earner/onboarding') {
    return <Onboarding />;
  }

  if (
    path === '/info' || path.startsWith('/info/') ||
    path === '/privacy' || path.startsWith('/privacy/') ||
    path === '/terms' || path.startsWith('/terms/') ||
    path === '/support' || path.startsWith('/support/') ||
    path === '/security' || path.startsWith('/security/')
  ) {
    return <InfoPage />;
  }

  const isAuthModalOpen = path === '/auth' || path === '/signup' || path === '/login';
  const initialAuthMode = path === '/signup' ? 'signup' : 'login';
  const searchParams = new URLSearchParams(window.location.search);
  const initialRole = searchParams.get('role') === 'earner' ? 'earner' : 'seeker';

  return (
    <SmoothScroll>
      <div className="min-h-screen flex flex-col bg-[#F8F9FA] font-sans selection:bg-[#1ABC9C]/20 selection:text-[#0F2934] text-[#0F2934]">
        <Header />
        <main className="flex-1 flex flex-col pt-16">
          <Hero />
          <PartnerLogos />
          <InteractiveSandbox />
          <Features />
          <BlueprintStack />
          <Stats />
          <Steps />
          <Pricing />
        </main>
        <Footer />
        <AuthModal 
          isOpen={isAuthModalOpen} 
          onClose={() => navigate("/")} 
          initialMode={initialAuthMode}
          initialRole={initialRole}
        />
      </div>
    </SmoothScroll>
  );
}
