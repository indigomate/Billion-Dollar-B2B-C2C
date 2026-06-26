import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, ArrowRight, User, Briefcase, CheckCircle2 } from 'lucide-react';
import { navigate } from '../../App';
import { auth, db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { signInWithPopup, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: 'login' | 'signup';
  initialRole?: 'seeker' | 'earner';
}

export function AuthModal({ isOpen, onClose, initialMode = 'login', initialRole = 'seeker' }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [role, setRole] = useState<'seeker' | 'earner'>(initialRole);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    setRole(initialRole);
  }, [initialRole]);

  const handleGoogleSubmit = async () => {
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      const user = result.user;
      
      const profileDoc = await getDoc(doc(db, 'users', user.uid));
      if (profileDoc.exists()) {
        const profile = profileDoc.data();
        localStorage.setItem('hidi_user_profile', JSON.stringify(profile));
        onClose();
        navigate(`/dashboard?role=${profile.role}`);
      } else {
        // Sync minimal profile to server now, onboarding will fill the rest
        await setDoc(doc(db, 'users', user.uid), {
          uid: user.uid,
          email: user.email,
          fullName: user.displayName || 'New User',
          role: role,
          accountType: role,
          isFirstTimeOnboarding: true,
          created_at: new Date().toISOString()
        }, { merge: true });

        // Navigation will handle onboarding flow which creates the profile
        navigate(`/onboarding?role=${role}&step=1&email=${encodeURIComponent(user.email || '')}`);
      }
    } catch (err: any) {
      console.error(err);
      // Fallback for network-request-failed or offline mode: do a mock session
      const isOffline = err.message?.includes('network-request-failed') || err.message?.includes('offline') || err.code?.includes('network-request-failed');
      if (isOffline) {
        const mockUid = 'mock_google_user';
        const mockUser = {
          uid: mockUid,
          email: 'sandbox@hidi.io',
          displayName: 'Sandbox User'
        };
        localStorage.setItem('hidi_mock_user', JSON.stringify(mockUser));
        
        const profile = {
          uid: mockUid,
          email: mockUser.email,
          fullName: mockUser.displayName,
          role: role,
          accountType: role,
          isFirstTimeOnboarding: true,
          created_at: new Date().toISOString()
        };
        localStorage.setItem('hidi_user_profile', JSON.stringify(profile));
        onClose();
        navigate(`/onboarding?role=${role}&step=1&email=sandbox%40hidi.io`);
      } else {
        try {
          // Wrap with standard FirestoreErrorInfo
          handleFirestoreError(err, OperationType.WRITE, `users/${auth.currentUser?.uid || 'unknown'}`);
        } catch (thrownErr) {
          console.error("Google authentication wrapped firestore error", thrownErr);
        }
        alert(err.message || "Authentication failed");
      }
    }
  };

  const handleCredentialSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      alert("Please enter both email and password.");
      return;
    }
    try {
      const mockUid = 'mock_' + btoa(email).slice(0, 10);
      const mockUser = {
        uid: mockUid,
        email: email,
        displayName: name || email.split('@')[0],
      };
      
      localStorage.setItem('hidi_mock_user', JSON.stringify(mockUser));
      
      // Check if a profile already exists locally or in Firestore
      let existingProfile: any = null;
      try {
        const profileDoc = await getDoc(doc(db, 'users', mockUid));
        if (profileDoc.exists()) {
          existingProfile = profileDoc.data();
        }
      } catch (err) {
        console.warn("Firestore fetch failed, checking local storage", err);
      }
      
      if (!existingProfile) {
        const localProfileStr = localStorage.getItem('hidi_user_profile');
        if (localProfileStr) {
          try {
            const localProfile = JSON.parse(localProfileStr);
            if (localProfile && localProfile.uid === mockUid) {
              existingProfile = localProfile;
            }
          } catch (e) {
            console.error("Local profile parse failed", e);
          }
        }
      }

      if (existingProfile) {
        localStorage.setItem('hidi_user_profile', JSON.stringify(existingProfile));
        onClose();
        navigate(`/dashboard?role=${existingProfile.role || existingProfile.account_type || 'seeker'}`);
      } else {
        const profile = {
          uid: mockUid,
          email: email,
          fullName: name || email.split('@')[0],
          role: role,
          accountType: role,
          isFirstTimeOnboarding: true,
          created_at: new Date().toISOString()
        };
        
        try {
          await setDoc(doc(db, 'users', mockUid), profile, { merge: true });
        } catch (err) {
          console.warn("Failed to save user profile to firestore, continuing locally", err);
        }
        
        localStorage.setItem('hidi_user_profile', JSON.stringify(profile));
        onClose();
        navigate(`/onboarding?role=${role}&step=1&email=${encodeURIComponent(email)}`);
      }
    } catch (err: any) {
      console.error(err);
      alert(err.message || "Credential authentication failed");
    }
  };

  const modalVariants = {
    hidden: { opacity: 0, scale: 0.95, y: 20 },
    visible: { opacity: 1, scale: 1, y: 0, transition: { type: 'spring', damping: 25, stiffness: 300 } },
    exit: { opacity: 0, scale: 0.95, y: 20, transition: { duration: 0.2 } }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-gray-900/40 backdrop-blur-sm"
          />
          
          <motion.div
            variants={modalVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="w-full max-w-4xl bg-white rounded-3xl shadow-2xl relative z-10 overflow-hidden flex flex-col md:flex-row min-h-[600px]"
          >
            <button 
              onClick={onClose}
              className="absolute top-4 right-4 w-10 h-10 bg-gray-100 hover:bg-gray-200 rounded-full flex items-center justify-center text-gray-600 transition-colors z-20 md:text-white md:bg-white/20 md:hover:bg-white/30"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Content Side */}
            <div className="w-full md:w-1/2 p-8 md:p-12 flex flex-col justify-center">
              <div className="mb-8">
                <div className="flex items-center gap-2 mb-6 cursor-pointer" onClick={() => navigate("/")}>
                  <div className="flex flex-col gap-0.5">
                    <div className="w-5 h-1 bg-gray-900"></div>
                    <div className="w-4 h-1 bg-gray-100"></div>
                    <div className="w-3 h-1 bg-gray-900"></div>
                  </div>
                  <span className="text-gray-900 font-extrabold uppercase tracking-widest text-xl">HIDI</span>
                </div>
                
                <h2 className="text-3xl font-bold tracking-tight text-gray-900 mb-2">
                  {mode === 'login' ? 'Welcome back' : 'Create an account'}
                </h2>
                <p className="text-sm font-medium text-gray-500">
                  {mode === 'login' 
                    ? 'Enter your details to access your workspace.' 
                    : 'Start accelerating your job allocation journey.'}
                </p>
              </div>

              {mode === 'signup' && (
                <div className="flex p-1 bg-gray-100/50 rounded-xl mb-8">
                  <button
                    type="button"
                    onClick={() => setRole('seeker')}
                    className={`flex-1 py-2.5 px-4 text-xs font-bold uppercase tracking-wider rounded-lg transition-all ${
                      role === 'seeker' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-900'
                    }`}
                  >
                    Job Seeker
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('earner')}
                    className={`flex-1 py-2.5 px-4 text-xs font-bold uppercase tracking-wider rounded-lg transition-all ${
                      role === 'earner' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-900'
                    }`}
                  >
                    Paid Guide
                  </button>
                </div>
              )}

              <form onSubmit={handleCredentialSubmit} className="space-y-4">
                {mode === 'signup' && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Full Name</label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. John Doe"
                      className="w-full bg-gray-50 border border-gray-200 focus:border-gray-800 rounded-xl px-4 py-3 text-xs font-medium text-gray-900 focus:outline-hidden"
                    />
                  </div>
                )}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Email Address</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g. candidate@hidi.io"
                    className="w-full bg-gray-50 border border-gray-200 focus:border-gray-800 rounded-xl px-4 py-3 text-xs font-medium text-gray-900 focus:outline-hidden"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Password</label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-gray-50 border border-gray-200 focus:border-gray-800 rounded-xl px-4 py-3 text-xs font-medium text-gray-900 focus:outline-hidden"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full bg-gray-900 text-white hover:bg-gray-800 py-3 rounded-xl font-semibold text-xs uppercase tracking-wider transition-colors"
                >
                  {mode === 'login' ? 'Sign In' : 'Create Account'}
                </button>
              </form>

              <div className="relative flex py-4 items-center">
                <div className="flex-grow border-t border-gray-100"></div>
                <span className="flex-shrink mx-4 text-gray-400 text-xs font-medium uppercase tracking-widest">or</span>
                <div className="flex-grow border-t border-gray-100"></div>
              </div>

              <button 
                type="button"
                onClick={handleGoogleSubmit}
                className="w-full bg-white border border-gray-200 text-gray-900 font-semibold flex items-center justify-center gap-3 py-3 px-6 rounded-xl hover:bg-gray-50 transition-colors shadow-xs text-xs uppercase tracking-wider"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24">
                  <path
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    fill="#4285F4"
                  />
                  <path
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    fill="#34A853"
                  />
                  <path
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    fill="#FBBC05"
                  />
                  <path
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    fill="#EA4335"
                  />
                </svg>
                {mode === 'login' ? 'Sign In with Google' : 'Sign Up with Google'}
              </button>

              <div className="mt-8 text-center">
                <p className="text-sm font-medium text-gray-500">
                  {mode === 'login' ? "Don't have an account?" : "Already have an account?"}{' '}
                  <button 
                    onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}
                    className="text-gray-900 font-bold hover:text-[#107A65] transition-colors"
                  >
                    {mode === 'login' ? "Sign up" : "Log in"}
                  </button>
                </p>
              </div>
            </div>

            {/* Visual Side */}
            <div className="hidden md:flex w-1/2 bg-[#0F2934] p-12 flex-col justify-between relative overflow-hidden">
              {/* Background Accents */}
              <div className="absolute top-0 right-0 w-96 h-96 bg-[#1ABC9C]/10 rounded-full blur-3xl translate-x-1/3 -translate-y-1/3 pointer-events-none" />
              <div className="absolute bottom-0 left-0 w-96 h-96 bg-[#107A65]/20 rounded-full blur-3xl -translate-x-1/3 translate-y-1/3 pointer-events-none" />

              <div className="relative z-10 w-full mb-10">
                {/* Visual Graphic Representation */}
                <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-8 backdrop-blur-md">
                  <Briefcase className="w-8 h-8 text-[#1ABC9C]" />
                </div>
                <h3 className="text-3xl font-display font-semibold text-white tracking-tight leading-tight mb-4">
                  {role === 'seeker' 
                    ? "Unlock global job allocation blueprints." 
                    : "Monetize your job placement strategy."}
                </h3>
                <p className="text-white/60 font-medium leading-relaxed max-w-sm">
                  {role === 'seeker'
                    ? "Skip the guesswork. Access verified CV formats and interview guides from candidates who successfully landed the role."
                    : "Share your exact placement materials, help candidates prepare, and earn tokens securely in our zero-leak escrow."}
                </p>
              </div>

              <div className="relative z-10 space-y-4">
                {[
                  "Verified CV Blueprints",
                  "Direct 1-on-1 Guidance",
                  "Zero-Leak Privacy",
                ].map((feature, idx) => (
                   <div key={idx} className="flex items-center gap-3">
                     <CheckCircle2 className="w-5 h-5 text-[#1ABC9C]" />
                     <span className="text-white/80 font-medium text-sm">{feature}</span>
                   </div>
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
