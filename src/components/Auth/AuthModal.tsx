import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Briefcase, CheckCircle2, Lock } from 'lucide-react';
import { navigate } from '../../App';
import { db, doc, getDoc, setDoc, auth, signInWithEmailAndPassword, createUserWithEmailAndPassword } from '../../lib/supabaseClient';
import { useAuth } from '../../hooks/useAuth';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: 'login' | 'signup';
  initialRole?: 'seeker' | 'earner';
}

export function AuthModal({ isOpen, onClose, initialMode = 'login', initialRole = 'seeker' }: AuthModalProps) {
  const { setAuthPending } = useAuth();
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

  const handleCredentialSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      alert("Please enter both email and password.");
      return;
    }

    // Restriction: Only allow sandbox login as requested
    const isSandboxUser = email.toLowerCase() === 'judymissi@gmail.com' || email.toLowerCase() === 'sandbox@hidi.io';
    
    if (!isSandboxUser) {
      alert("Public signup is currently closed. Please join our waitlist on the homepage.");
      onClose();
      navigate('/waitlist');
      return;
    }

    if (email.toLowerCase() === 'judymissi@gmail.com' && password !== 'Ju5td0it<judy05>') {
      alert("Invalid password for sandbox user.");
      return;
    }

    setAuthPending(true);
    try {
      // 1. Try real Firebase authentication first
      let activeUid = 'mock_' + btoa(email).slice(0, 10);
      let firebaseUser = null;
      try {
        const userCreds = await signInWithEmailAndPassword(auth, email, password);
        firebaseUser = userCreds.user;
        activeUid = firebaseUser.uid;
      } catch (signInErr: any) {
        // If user not found, try to register them
        if (signInErr.code === 'auth/user-not-found' || signInErr.code === 'auth/invalid-credential' || signInErr.code === 'auth/wrong-password') {
          try {
            const userCreds = await createUserWithEmailAndPassword(auth, email, password);
            firebaseUser = userCreds.user;
            activeUid = firebaseUser.uid;
          } catch (signUpErr: any) {
            console.warn("Firebase Auth signup failed, falling back to mock user:", signUpErr);
          }
        } else {
          console.warn("Firebase Auth signin failed, falling back to mock user:", signInErr);
        }
      }

      const userObject = firebaseUser ? {
        uid: firebaseUser.uid,
        email: firebaseUser.email,
        displayName: firebaseUser.displayName || name || email.split('@')[0],
      } : {
        uid: activeUid,
        email: email,
        displayName: name || email.split('@')[0],
      };

      // Set user locally and ALWAYS dispatch the auth change event to notify useAuth immediately
      localStorage.setItem('hidi_mock_user', JSON.stringify(userObject));
      window.dispatchEvent(new Event("hidi_auth_change"));
      
      // Check if a profile already exists locally or in Firestore
      let existingProfile: any = null;
      try {
        const profileDoc = await getDoc(doc(db, 'users', activeUid));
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
            if (localProfile && localProfile.uid === activeUid) {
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
        setAuthPending(false);
        navigate(`/dashboard?role=${existingProfile.role || existingProfile.account_type || 'seeker'}`);
      } else {
        const profile = {
          uid: activeUid,
          email: email,
          fullName: name || email.split('@')[0],
          role: role,
          accountType: role,
          isFirstTimeOnboarding: true,
          created_at: new Date().toISOString()
        };
        
        try {
          await setDoc(doc(db, 'users', activeUid), profile, { merge: true });
        } catch (err) {
          console.warn("Failed to save user profile to firestore, continuing locally", err);
        }
        
        localStorage.setItem('hidi_user_profile', JSON.stringify(profile));
        onClose();
        setAuthPending(false);
        navigate(`/onboarding?role=${role}&step=1&email=${encodeURIComponent(email)}`);
      }
    } catch (err: any) {
      setAuthPending(false);
      console.error(err);
      alert(err.message || "Credential authentication failed");
    }
  };

  const modalVariants = {
    hidden: { opacity: 0, scale: 0.95, y: 20 },
    visible: { opacity: 1, scale: 1, y: 0, transition: { type: 'spring' as const, damping: 25, stiffness: 300 } },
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
                  {mode === 'login' ? 'Admin Access' : 'Private Beta'}
                </h2>
                <p className="text-sm font-medium text-gray-500">
                  {mode === 'login' 
                    ? 'Authorized access only. Public login is currently restricted.' 
                    : 'Waitlist active. Please join the queue to get early access.'}
                </p>
              </div>

              {mode === 'signup' ? (
                <div className="space-y-6">
                  <div className="p-6 bg-emerald-50 rounded-2xl border border-emerald-100 flex flex-col items-center text-center gap-4">
                    <CheckCircle2 className="w-10 h-10 text-emerald-600" />
                    <div className="space-y-1">
                      <h4 className="font-bold text-emerald-900 uppercase tracking-wider text-xs">Join the Waitlist</h4>
                      <p className="text-xs text-emerald-700 leading-relaxed">
                        We are currently in a 14-day wait period. New seeker and earner accounts are restricted to waitlist priority.
                      </p>
                    </div>
                    <button
                      onClick={() => { onClose(); navigate('/waitlist'); }}
                      className="w-full bg-emerald-600 text-white py-3 rounded-xl font-bold text-xs uppercase tracking-widest hover:bg-emerald-700 transition-all shadow-sm"
                    >
                      Go to Waitlist
                    </button>
                  </div>
                  <div className="text-center">
                    <button 
                      onClick={() => setMode('login')}
                      className="text-xs font-bold text-gray-400 uppercase tracking-widest hover:text-gray-900 transition-colors"
                    >
                      Back to Login
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <form onSubmit={handleCredentialSubmit} className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Email Address</label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Authorized Email"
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
                      className="w-full bg-gray-900 text-white hover:bg-gray-800 py-3 rounded-xl font-semibold text-xs uppercase tracking-wider transition-colors flex items-center justify-center gap-2"
                    >
                      <Lock className="w-4 h-4" />
                      Secure Entry
                    </button>
                  </form>

                  <div className="mt-8 text-center">
                    <p className="text-sm font-medium text-gray-500">
                      Not authorized?{' '}
                      <button 
                        onClick={() => { onClose(); navigate('/waitlist'); }}
                        className="text-gray-900 font-bold hover:text-[#107A65] transition-colors"
                      >
                        Join Waitlist
                      </button>
                    </p>
                  </div>
                </>
              )}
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
