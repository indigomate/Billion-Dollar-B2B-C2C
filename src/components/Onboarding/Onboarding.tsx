import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { navigate } from '../../App';
import { 
  auth, 
  db, 
  handleFirestoreError, 
  OperationType,
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  sendPasswordResetEmail,
  signInWithPopup,
  GoogleAuthProvider,
  doc, 
  setDoc, 
  getDoc
} from '../../lib/supabaseClient';
import { useAuth } from '../../hooks/useAuth';
import { sanitizeString } from '../../lib/utils';
import { enforceRateLimit } from '../../lib/rateLimiter';
import { 
  Check, 
  ChevronRight, 
  Globe, 
  Briefcase, 
  Building2, 
  UserCircle, 
  Link2, 
  Calendar,
  Search,
  ArrowRight,
  ShieldCheck,
  Mail,
  Lock,
  SearchIcon,
  UploadCloud,
  X,
  Sparkles,
  Award,
  ArrowLeft,
  Navigation,
  Compass,
  AlertCircle,
  Twitter,
  Github,
  CheckCircle2
} from 'lucide-react';

// --- STYLED CUSTOM TOAST ---
function Toast({ message, duration = 3000, onClose }: { message: string, duration?: number, onClose: () => void }) {
  useEffect(() => {
    const t = setTimeout(onClose, duration);
    return () => clearTimeout(t);
  }, [duration, onClose]);

  return (
    <motion.div 
      initial={{ opacity: 0, y: -20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="fixed top-5 left-1/2 -translate-x-1/2 bg-gray-900 text-white px-5 py-3 rounded-2xl z-[200] font-sans font-medium text-xs  shadow-lg border border-white/10 flex items-center gap-3 w-[90%] max-w-md"
    >
      <div className="w-2.5 h-2.5 rounded-full bg-gray-100 animate-pulse shrink-0" />
      <span className="flex-1 text-left line-clamp-2 leading-snug">{message}</span>
      <button onClick={onClose} className="text-white/40 hover:text-white">
        <X className="w-3.5 h-3.5" />
      </button>
    </motion.div>
  );
}

type StepProps = {
  onNext: (data: any) => void;
  onBack?: () => void;
  data: any;
};

// --- AUTH & PATH SELECTION GATEWAY ---

const SignupView = ({ 
  onAuthComplete, 
  onEmailAndIdInit,
  triggerToast 
}: { 
  onAuthComplete: (role: 'seeker' | 'earner') => void;
  onEmailAndIdInit: (email: string, id: string) => void;
  triggerToast: (msg: string) => void;
}) => {
  const { setAuthPending } = useAuth();
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [resetSent, setResetSent] = useState(false);
  const [showResetForm, setShowResetForm] = useState(false);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((user) => {
      if (user) {
        onEmailAndIdInit(user.email || '', user.uid);
        setStep(2);
      }
    });
    return () => unsubscribe();
  }, []);

  // Google Login Method
  const handleGoogleSignIn = async () => {
    try {
      enforceRateLimit('auth_attempt', 5, 60 * 1000); // Max 5 attempts per minute
    } catch (limitErr: any) {
      setErrorMessage(limitErr.message);
      triggerToast(`❌ ${limitErr.message}`);
      return;
    }

    setIsProcessing(true);
    setAuthPending(true);
    setErrorMessage('');
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      const user = result.user;
      
      onEmailAndIdInit(user.email || '', user.uid);
      
      // Check if profile exists
      const profileDoc = await getDoc(doc(db, 'users', user.uid));
      if (profileDoc.exists()) {
        const profile = profileDoc.data();
        localStorage.setItem('hidi_user_profile', JSON.stringify(profile));
        triggerToast("🟢 Signed in via Google!");
        navigate(`/dashboard?role=${profile.role}`);
      } else {
        // First time Google user, needs to select role
        setStep(2);
      }
    } catch (err: any) {
      console.error("Google login failed:", err);
      setErrorMessage(err.message || 'Google sign in failed.');
    } finally {
      setIsProcessing(false);
      setAuthPending(false);
    }
  };

  // Password Recovery Reset Hook
  const handleForgotPassword = async () => {
    if (!email) {
      setErrorMessage("Please enter your email address to request restoral.");
      return;
    }

    try {
      enforceRateLimit('auth_attempt', 5, 60 * 1000);
    } catch (limitErr: any) {
      setErrorMessage(limitErr.message);
      triggerToast(`❌ ${limitErr.message}`);
      return;
    }

    setIsProcessing(true);
    setErrorMessage('');
    try {
      await sendPasswordResetEmail(auth, email);
      setResetSent(true);
      triggerToast(`📨 Recovery link successfully dispatched to ${email}!`);
      setShowResetForm(false);
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to trigger password recovery request.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleNext = async () => {
    try {
      enforceRateLimit('auth_attempt', 5, 60 * 1000);
    } catch (limitErr: any) {
      setErrorMessage(limitErr.message);
      triggerToast(`❌ ${limitErr.message}`);
      return;
    }

    setIsProcessing(true);
    setAuthPending(true);
    setErrorMessage('');

    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      const user = result.user;
      
      onEmailAndIdInit(user.email || '', user.uid);
      
      const profileDoc = await getDoc(doc(db, 'users', user.uid));
      if (profileDoc.exists()) {
        const profile = profileDoc.data();
        localStorage.setItem('hidi_user_profile', JSON.stringify(profile));
        triggerToast("🟢 Welcome back!");
        navigate(`/dashboard?role=${profile.role}`);
      } else {
        // No profile yet, go to role selection
        setStep(2);
      }
    } catch (err: any) {
      console.error("Google authentication failed:", err);
      setErrorMessage(err.message || 'Authentication issue. Try again.');
    } finally {
      setIsProcessing(false);
      setAuthPending(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-4">
      {/* Brand logo */}
      <div className="mb-10 flex items-center gap-2.5">
        <div className="flex flex-col gap-0.5">
          <div className="w-5 h-1.5 bg-gray-900 rounded-full"></div>
          <div className="w-4 h-1.5 bg-gray-100 rounded-full"></div>
        </div>
        <span className="text-gray-900 font-semibold text-2xl tracking-tight">HIDI</span>
      </div>

      <motion.div 
         initial={{ opacity: 0, y: 30 }}
         animate={{ opacity: 1, y: 0 }}
         className="max-w-xl w-full bg-white rounded-xl shadow-[0_30px_100px_rgba(11,37,48,0.06)] border border-gray-100 overflow-hidden"
      >
        <div className="p-7 sm:p-12">
          <div className="transition-all duration-300">
            {step === 1 ? (
              <div 
                key="step1"
                className="space-y-6"
              >
                <div className="text-center space-y-2">
                  <h1 className="text-2xl sm:text-3xl font-semibold text-gray-900 font-display uppercase tracking-tight">
                    {showResetForm ? "Restore Access" : authMode === 'login' ? "Professional Sign In" : "Register Credentials"}
                  </h1>
                  <p className="text-xs sm:text-sm font-medium text-gray-900/50 ">
                    {showResetForm ? "Request account password recovery" : "HIDI JOB PLACEMENT MARKETPLACE SYSTEM"}
                  </p>
                </div>

                {/* SECURE FIREBASE SYSTEM ACCESS BANNER */}
                <div className="p-4 bg-[#1ABC9C]/5 border border-[#1ABC9C]/10 rounded-2xl flex items-start gap-3.5 text-left">
                  <ShieldCheck className="w-5 h-5 text-[#1ABC9C] shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <h4 className="text-xs font-medium text-[#0F2934] tracking-normal">Secured by Firebase</h4>
                    <p className="text-[10px] font-medium text-gray-500 leading-relaxed uppercase tracking-wider">
                      Authorized network credentials only. Dynamic real-time rate limiting and Row Level Security are active.
                    </p>
                  </div>
                </div>

                {/* AUTH SELECT TENT PRESETS */}
                {!showResetForm && (
                  <div className="grid grid-cols-2 p-1 bg-gray-50 border border-gray-200/60 rounded-xl">
                    <button
                      type="button"
                      onClick={() => { setAuthMode('login'); setErrorMessage(''); }}
                      className={`py-2.5 text-sm font-medium text-gray-900 rounded-lg transition-all ${
                        authMode === 'login' ? 'bg-gray-900 text-white shadow-sm' : 'text-gray-500 hover:text-gray-900'
                      }`}
                    >
                      Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => { setAuthMode('register'); setErrorMessage(''); }}
                      className={`py-2.5 text-sm font-medium text-gray-900 rounded-lg transition-all ${
                        authMode === 'register' ? 'bg-gray-900 text-white shadow-sm' : 'text-gray-500 hover:text-gray-900'
                      }`}
                    >
                      Create Account
                    </button>
                  </div>
                )}

                {/* EMAIL & PASSWORD AUTH FIELDS */}
                {!showResetForm && (
                  <form onSubmit={async (e) => {
                    e.preventDefault();
                    if (!email || !password) {
                      setErrorMessage("Please fill in all credentials fields.");
                      return;
                    }

                    try {
                      enforceRateLimit('auth_attempt', 5, 60 * 1000);
                    } catch (limitErr: any) {
                      setErrorMessage(limitErr.message);
                      triggerToast(`❌ ${limitErr.message}`);
                      return;
                    }

                    setIsProcessing(true);
                    setAuthPending(true);
                    setErrorMessage('');
                    try {
                      let firebaseUser = null;
                      if (authMode === 'register') {
                        const userCreds = await createUserWithEmailAndPassword(auth, email, password);
                        firebaseUser = userCreds.user;
                      } else {
                        const userCreds = await signInWithEmailAndPassword(auth, email, password);
                        firebaseUser = userCreds.user;
                      }

                      if (!firebaseUser) {
                        throw new Error("Unable to establish a secure Firebase session.");
                      }

                      const activeUid = firebaseUser.uid;
                      
                      window.dispatchEvent(new Event("hidi_auth_change"));
                      onEmailAndIdInit(email, activeUid);
                      
                      // Check if a profile already exists in Firestore
                      try {
                        const profileDoc = await getDoc(doc(db, 'users', activeUid));
                        if (profileDoc.exists()) {
                          const profile = profileDoc.data();
                          localStorage.setItem('hidi_user_profile', JSON.stringify(profile));
                          triggerToast("🥳 Welcome Back!");
                          navigate(`/dashboard?role=${profile.role}`);
                          return;
                        }
                      } catch (err) {
                        console.warn("Firestore profile fetch failed", err);
                      }
                      
                      const localProfileStr = localStorage.getItem('hidi_user_profile');
                      if (localProfileStr) {
                        const localProfile = JSON.parse(localProfileStr);
                        if (localProfile && localProfile.uid === activeUid) {
                          triggerToast("🥳 Welcome Back (Cached)!");
                          navigate(`/dashboard?role=${localProfile.role}`);
                          return;
                        }
                      }
                      
                      // No profile found, let's select a role
                      setStep(2);
                    } catch (err: any) {
                      setErrorMessage(err.message || "Credential authentication failed.");
                    } finally {
                      setIsProcessing(false);
                      setAuthPending(false);
                    }
                  }} className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider block text-left">Email Address</label>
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
                      <div className="flex justify-between items-center">
                        <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider block text-left">Password</label>
                        {authMode === 'login' && (
                          <button
                            type="button"
                            onClick={() => {
                              setShowResetForm(true);
                              setErrorMessage('');
                            }}
                            className="text-[10px] font-bold text-[#1ABC9C] hover:text-[#107A65] uppercase tracking-wider transition-colors"
                          >
                            Forgot Password?
                          </button>
                        )}
                      </div>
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
                      disabled={isProcessing}
                      className="w-full bg-gray-900 text-white hover:bg-gray-800 py-3 rounded-xl font-semibold text-xs uppercase tracking-wider transition-colors disabled:bg-gray-400"
                    >
                      {authMode === 'login' ? 'Sign In' : 'Create Account'}
                    </button>
                  </form>
                )}

                {showResetForm && (
                  <form onSubmit={async (e) => {
                    e.preventDefault();
                    await handleForgotPassword();
                  }} className="space-y-4 animate-fade-in">
                    {resetSent ? (
                      <div className="p-6 bg-emerald-50 rounded-2xl border border-emerald-100 flex flex-col items-center text-center gap-4">
                        <CheckCircle2 className="w-10 h-10 text-emerald-600" />
                        <div className="space-y-1">
                          <h4 className="font-bold text-emerald-900 uppercase tracking-wider text-xs">Reset Link Sent</h4>
                          <p className="text-xs text-emerald-700 leading-relaxed text-center">
                            A password reset link has been successfully dispatched to <strong>{email}</strong>. Please check your inbox (and spam folder) to complete your restoral.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setShowResetForm(false);
                            setResetSent(false);
                          }}
                          className="w-full bg-emerald-600 text-white py-3 rounded-xl font-bold text-xs uppercase tracking-widest hover:bg-emerald-700 transition-all shadow-sm"
                        >
                          Back to Sign In
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="space-y-1.5">
                          <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider block text-left">Email Address</label>
                          <input
                            type="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="e.g. candidate@hidi.io"
                            className="w-full bg-gray-50 border border-gray-200 focus:border-gray-800 rounded-xl px-4 py-3 text-xs font-medium text-gray-900 focus:outline-hidden"
                          />
                        </div>
                        {errorMessage && (
                          <p className="text-xs font-semibold text-red-600 uppercase tracking-wider bg-red-50 p-3 rounded-xl border border-red-100">
                            {errorMessage}
                          </p>
                        )}
                        <button
                          type="submit"
                          disabled={isProcessing}
                          className="w-full bg-gray-900 text-white hover:bg-gray-800 py-3 rounded-xl font-semibold text-xs uppercase tracking-wider transition-colors disabled:bg-gray-400"
                        >
                          {isProcessing ? "Processing..." : "Send Reset Link"}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowResetForm(false);
                            setErrorMessage('');
                          }}
                          className="w-full text-center text-xs font-bold text-gray-400 hover:text-gray-900 uppercase tracking-widest transition-colors pt-2"
                        >
                          Cancel
                        </button>
                      </>
                    )}
                  </form>
                )}

                {!showResetForm && (
                  <div className="relative flex py-2 items-center">
                    <div className="flex-grow border-t border-gray-100"></div>
                    <span className="flex-shrink mx-4 text-gray-400 text-xs font-medium uppercase tracking-widest">or</span>
                    <div className="flex-grow border-t border-gray-100"></div>
                  </div>
                )}

                {/* GOOGLE INTEGRATIVE OAUTH BUTTON */}
                {!showResetForm && (
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    className="w-full flex items-center justify-center gap-3 bg-white border border-gray-200 hover:border-gray-300 py-3.5 rounded-xl font-medium text-xs  text-gray-900 transition-colors shadow-xs"
                  >
                    <svg className="w-4 h-4" viewBox="0 0 24 24">
                      <path fill="#EA4335" d="M12.24 10.285V14.4h6.887c-.275 1.565-1.88 4.604-6.887 4.604-4.33 0-7.859-3.578-7.859-8s3.53-8 7.859-8c2.46 0 4.105 1.025 5.047 1.926l3.256-3.133C18.252 1.91 15.5.9 12.24.9 6.059.9 1 5.96 1 12.1s5.059 11.2 11.24 11.2c6.45 0 10.74-4.5 10.74-10.925 0-.742-.08-1.31-.177-1.787H12.24z"/>
                    </svg>
                    <span>Connect via Google Credentials</span>
                  </button>
                )}

                {errorMessage && (
                  <div className="bg-red-500/5 text-red-600 border border-red-500/20 rounded-xl p-3 flex items-start gap-2 text-left">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <p className="font-extrabold text-xs leading-relaxed uppercase tracking-wide">{errorMessage}</p>
                  </div>
                )}
              </div>
            ) : (
              // STEP 2: MANDATORY ROLE SELECTION PRESETS
              <div 
                key="step2"
                className="space-y-8"
              >
                <div className="text-center space-y-2">
                  <h1 className="text-xl sm:text-2xl font-semibold text-gray-900 font-display uppercase tracking-tight">
                    I want to use HIDI as:
                  </h1>
                  <p className="text-xs font-medium text-gray-900/50 ">
                    Permanent role locking. Role cannot be switched later.
                  </p>
                </div>

                <div className="space-y-4">
                  {/* OPTION A: SEEKER */}
                  <button 
                    onClick={() => {
                      triggerToast("🟢 Role locked successfully: Job Placement Seeker");
                      onAuthComplete('seeker');
                    }}
                    className="w-full text-left p-6 sm:p-7 rounded-2xl border border-slate-100 hover:border-gray-800 hover:bg-gray-900/5 transition-all flex items-start gap-4 group"
                  >
                    <div className="w-12 h-12 rounded-xl bg-gray-900/10 text-gray-900 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <Compass className="w-5.5 h-5.5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-gray-900 ">Find job placement guidance</h3>
                      <p className="text-xs font-medium text-gray-400  mt-0.5">Job Placement Seeker Profile</p>
                      <p className="text-xs text-gray-500 mt-2 leading-relaxed font-semibold">
                        Acquire verified operational blueprint files, track daily global intake rosters, and purchase tutoring session hours safely.
                      </p>
                    </div>
                  </button>

                  {/* OPTION B: EARNER */}
                  <button 
                    onClick={() => {
                      triggerToast("🟢 Role locked successfully: Job Placement Guide");
                      onAuthComplete('earner');
                    }}
                    className="w-full text-left p-6 sm:p-7 rounded-2xl border border-slate-100 hover:border-gray-200 hover:bg-gray-100/5 transition-all flex items-start gap-4 group"
                  >
                    <div className="w-12 h-12 rounded-xl bg-gray-100/10 text-gray-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <Award className="w-5.5 h-5.5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-gray-900 ">Share my successful job placement experience</h3>
                      <p className="text-xs font-medium text-gray-400  mt-0.5">Job Placement Expert Profile</p>
                      <p className="text-xs text-gray-500 mt-2 leading-relaxed font-semibold">
                        Monetize your verified past job placement visa approvals, blueprint documents, and schedule candidate vetting consultations.
                      </p>
                    </div>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
};

// --- EXPANDED 4-STEP SEEKER ONBOARDING ---

const SeekerStep1 = ({ onNext, data }: StepProps) => {
  const [selectedTrack, setSelectedTrack] = useState<string | null>(data.target_track || null);

  const handleSelect = (track: "local_remote" | "global_job placement") => {
    setSelectedTrack(track);
    setTimeout(() => {
      onNext({ target_track: track });
    }, 400);
  };

  return (
    <div className="space-y-8 text-left">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-semibold text-gray-900 font-display uppercase tracking-tight">
          What is your primary career target?
        </h2>
        <p className="text-xs font-medium text-gray-900/50 ">
          Select your customized execution pathway. Both routes leverage the same career intelligence engine.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2">
        {/* Card 1: Local & Remote Mastery */}
        <button
          type="button"
          onClick={() => handleSelect("local_remote")}
          className={`w-full text-center p-6 sm:p-8 rounded-xl border transition-all flex flex-col justify-center items-center group relative overflow-hidden h-full min-h-[240px] ${
            selectedTrack === "local_remote"
              ? "border-gray-800 bg-gray-900/5 shadow-sm"
              : "border-slate-100 bg-white hover:border-gray-800/30 hover:bg-gray-50"
          }`}
        >
          <div className="absolute right-0 bottom-0 opacity-10 pointer-events-none translate-x-4 translate-y-4">
            <Briefcase className="w-32 h-32 text-gray-900" />
          </div>
          <div className="space-y-4 flex flex-col items-center">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-105 duration-300 ${
              selectedTrack === "local_remote"
                ? "bg-gray-900 text-white"
                : "bg-gray-900/10 text-gray-900"
            }`}>
              <Briefcase className="w-5.5 h-5.5" />
            </div>
            <div className="space-y-1.5 flex flex-col items-center">
              <h3 className="text-sm font-semibold text-gray-900 ">
                Local & Remote Mastery
              </h3>
              <p className="text-xs font-medium text-gray-400  leading-none">
                Domestic Focus
              </p>
              <p className="text-xs text-gray-900/65 leading-relaxed font-semibold max-w-[240px]">
                Crack interviews, pass company screening systems, and secure competitive local or remote roles.
              </p>
            </div>
          </div>
          <div className="flex justify-center items-center gap-1.5 text-xs font-semibold text-gray-900  mt-6">
            <span>Select Local Track</span>
            <ArrowRight className="w-3.5 h-3.5 transform group-hover:translate-x-1 transition-transform" />
          </div>
        </button>

        {/* Card 2: Global Job Placement & Sponsorship */}
        <button
          type="button"
          onClick={() => handleSelect("global_job placement")}
          className={`w-full text-center p-6 sm:p-8 rounded-xl border transition-all flex flex-col justify-center items-center group relative overflow-hidden h-full min-h-[240px] ${
            selectedTrack === "global_job placement"
              ? "border-gray-200 bg-gray-100/5 shadow-sm"
              : "border-slate-100 bg-white hover:border-gray-200/30 hover:bg-gray-50"
          }`}
        >
          <div className="absolute right-0 bottom-0 opacity-10 pointer-events-none translate-x-4 translate-y-4">
            <Globe className="w-32 h-32 text-gray-600" />
          </div>
          <div className="space-y-4 flex flex-col items-center">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-105 duration-300 ${
              selectedTrack === "global_job placement"
                ? "bg-gray-100 text-white"
                : "bg-gray-100/10 text-gray-600"
            }`}>
              <Globe className="w-5.5 h-5.5" />
            </div>
            <div className="space-y-1.5 flex flex-col items-center">
              <h3 className="text-sm font-semibold text-gray-900 ">
                Global Job Placement & Sponsorship
              </h3>
              <p className="text-xs font-medium text-gray-400  leading-none">
                International Focus
              </p>
              <p className="text-xs text-gray-900/65 leading-relaxed font-semibold max-w-[240px]">
                Target international companies, visa sponsorship pathways, and highly skilled visa routes.
              </p>
            </div>
          </div>
          <div className="flex justify-center items-center gap-1.5 text-xs font-semibold text-gray-600  mt-6">
            <span>Select Global Track</span>
            <ArrowRight className="w-3.5 h-3.5 transform group-hover:translate-x-1 transition-transform" />
          </div>
        </button>
      </div>
    </div>
  );
};

const SeekerStep2 = ({ onNext, onBack, data }: StepProps) => {
  const [fullName, setFullName] = useState(data.fullName || data.name || '');
  const [email, setEmail] = useState(data.email || '');
  const [location, setLocation] = useState(data.location || '');
  const [skills, setSkills] = useState(data.skills ? (Array.isArray(data.skills) ? data.skills.join(', ') : data.skills) : '');
  const [bio, setBio] = useState(data.bio || '');

  const handleContinue = () => {
    onNext({
      fullName,
      email,
      location,
      skills,
      bio
    });
  };

  return (
    <div className="space-y-6 text-left animate-in fade-in duration-300">
      <div>
        <h2 className="text-lg sm:text-xl font-semibold text-gray-900 font-display uppercase tracking-tight">
          2. Personal & Professional Profile
        </h2>
        <p className="text-xs font-medium text-gray-900/50 ">
          Set up your primary candidate record details for matching
        </p>
      </div>

      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-gray-500 tracking-normal">Full Legal Name</label>
            <input 
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Alex Rivera"
              className="w-full bg-gray-50 border border-gray-200 focus:border-gray-800 rounded-xl px-4 py-3 text-xs font-medium text-gray-900 focus:outline-hidden"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-gray-500 tracking-normal">Professional Email</label>
            <input 
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. alex@example.com"
              className="w-full bg-gray-50 border border-gray-200 focus:border-gray-800 rounded-xl px-4 py-3 text-xs font-medium text-gray-900 focus:outline-hidden"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-gray-500 tracking-normal">Current Location (City, Country)</label>
          <input 
            type="text"
            required
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="e.g. Mumbai, India"
            className="w-full bg-gray-50 border border-gray-200 focus:border-gray-800 rounded-xl px-4 py-3 text-xs font-medium text-gray-900 focus:outline-hidden"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-gray-500 tracking-normal">Skills / Competencies (Comma Separated)</label>
          <input 
            type="text"
            required
            value={skills}
            onChange={(e) => setSkills(e.target.value)}
            placeholder="e.g. Auditing, Supply Chain Logistics, Contract Negotiation, Tax compliance, SQL"
            className="w-full bg-gray-50 border border-gray-200 focus:border-gray-800 rounded-xl px-4 py-3 text-xs font-medium text-gray-900 focus:outline-hidden"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-gray-500 tracking-normal">Professional Summary / Bio</label>
          <textarea 
            required
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="A short description of your technical expertise, career achievements, and motivation..."
            className="w-full bg-gray-50 border border-gray-200 focus:border-gray-800 rounded-xl px-4 py-3 text-xs font-medium text-gray-900 min-h-[90px] resize-none focus:outline-hidden"
          />
        </div>
      </div>

      <div className="flex gap-4 pt-2">
        <button 
          onClick={onBack}
          className="flex-1 bg-white border border-gray-200 text-gray-500 py-3.5 rounded-xl font-semibold text-xs uppercase"
        >
          Back
        </button>
        <button 
          disabled={!fullName || !email || !location || !skills || !bio}
          onClick={handleContinue}
          className="flex-1 bg-gray-900 text-white py-3.5 rounded-xl font-semibold text-xs  hover:bg-[#035443] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
        >
          <span>Continue</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

const SeekerStep3 = ({ onNext, onBack, data }: StepProps) => {
  const isGlobal = data.target_track === "global_job placement";

  const [jobRole, setJobRole] = useState(data.career_target?.job_role || "");
  const [industry, setIndustry] = useState(data.career_target?.industry || "Accounting & Audit");
  const [experienceLevel, setExperienceLevel] = useState(data.career_target?.experience_level || "Mid-Level");
  const [companiesInput, setCompaniesInput] = useState(data.career_target?.target_companies?.join(", ") || "Deloitte, DHL, Clifford Chance, PwC");
  
  // Track Specifics
  const [preferredWorkMode, setPreferredWorkMode] = useState(data.preferred_work_mode || "remote");
  const [destCountries, setDestCountries] = useState(data.destination_countries?.[0] || "United Kingdom");
  const [visaInterest, setVisaInterest] = useState(data.visa_interest || "Skilled Worker Sponsorship (Tier 2 / H1B)");

  const indList = ["Accounting & Audit", "Logistics & Supply Chain", "Corporate Law & Legal", "Management Consulting", "Corporate Finance", "Software Engineering", "Product Management", "Data Science & AI"];
  const levels = ["Junior (1-3 yrs)", "Mid-Level (3-7 yrs)", "Senior (7-12 yrs)", "Lead / Principal (12+ yrs)"];
  
  const countList = ["United Kingdom", "United States", "Canada", "Germany", "Ireland", "Australia", "Singapore"];
  const visaPaths = [
    "Skilled Worker Sponsorship (Tier 2 / H1B)",
    "Global Talent Visa / Highly Skilled Route",
    "Company Internal ICT Transfer",
    "Digital Nomad / Freelancer Permit",
    "Permanent Residency (Express Entry / Direct)"
  ];

  const handleContinue = () => {
    const target_companies = companiesInput
      .split(",")
      .map(c => c.trim())
      .filter(c => c.length > 0);

    const career_target = {
      job_role: jobRole,
      industry: industry,
      experience_level: experienceLevel,
      target_companies: target_companies
    };

    const finalData: any = {
      career_target
    };

    if (isGlobal) {
      finalData.destination_countries = [destCountries];
      finalData.visa_interest = visaInterest;
    } else {
      finalData.preferred_work_mode = preferredWorkMode;
    }

    onNext(finalData);
  };

  return (
    <div className="space-y-6 text-left animate-in fade-in duration-300">
      <div>
        <h2 className="text-lg sm:text-xl font-semibold text-gray-900 font-display uppercase tracking-tight">
          3. Target Profile Parameters
        </h2>
        <p className="text-xs font-medium text-gray-900/50 ">
          Calibrate your target indicators to scan blueprint databases
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-gray-500 tracking-normal">Job Role Title</label>
          <input 
            type="text"
            required
            value={jobRole}
            onChange={(e) => setJobRole(e.target.value)}
            placeholder="e.g. Chartered Accountant, Operations Director, Senior Attorney, Software Engineer"
            className="w-full bg-gray-50 border border-gray-200 focus:border-gray-800 rounded-xl px-4 py-3 text-xs font-medium text-gray-900 focus:outline-hidden"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-gray-500 tracking-normal">Industry Cluster</label>
          <select 
            value={industry}
            onChange={(e) => setIndustry(e.target.value)}
            className="w-full bg-gray-50 border border-gray-200 focus:border-gray-800 rounded-xl px-4 py-3 text-xs font-semibold text-gray-900 focus:outline-hidden"
          >
            {indList.map(i => <option key={i} value={i}>{i}</option>)}
          </select>
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <label className="text-xs font-medium text-gray-500 tracking-normal">Target Companies (Comma Separated)</label>
          <input 
            type="text"
            required
            value={companiesInput}
            onChange={(e) => setCompaniesInput(e.target.value)}
            placeholder="e.g. Deloitte, DHL, Clifford Chance, PwC, Google"
            className="w-full bg-gray-50 border border-gray-200 focus:border-gray-800 rounded-xl px-4 py-3 text-xs font-medium text-gray-900 focus:outline-hidden"
          />
        </div>

        {/* Experience Selector */}
        <div className="space-y-1.5 sm:col-span-2 pb-1">
          <label className="text-xs font-medium text-gray-500 tracking-normal">Experience Range</label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {levels.map(l => (
              <button
                key={l}
                type="button"
                onClick={() => setExperienceLevel(l)}
                className={`p-2.5 rounded-xl border text-sm font-medium text-gray-900 text-center transition-all ${
                  experienceLevel === l 
                    ? "bg-gray-900 text-white border-gray-800" 
                    : "bg-white border-gray-100 text-gray-900/70 hover:border-gray-200"
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>

        {/* Dynamic fields based on track */}
        {!isGlobal ? (
          <div className="space-y-1.5 sm:col-span-2">
            <label className="text-xs font-medium text-gray-500 tracking-normal">Preferred Work Mode</label>
            <div className="grid grid-cols-3 gap-2">
              {["remote", "hybrid", "onsite"].map(mode => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setPreferredWorkMode(mode)}
                  className={`p-3 rounded-xl border text-xs font-medium text-gray-500 uppercase tracking-wide text-center transition-all ${
                    preferredWorkMode === mode 
                      ? "bg-gray-900 text-white border-gray-800" 
                      : "bg-white border-gray-100 text-gray-900/70 hover:border-gray-200"
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-gray-500 tracking-normal">Target Job Placement Destination</label>
              <select 
                value={destCountries}
                onChange={(e) => setDestCountries(e.target.value)}
                className="w-full bg-gray-50 border border-gray-200 focus:border-gray-200 rounded-xl px-4 py-3 text-xs font-semibold text-gray-900 focus:outline-hidden"
              >
                {countList.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-gray-500 tracking-normal">Visa Sponsorship Route</label>
              <select 
                value={visaInterest}
                onChange={(e) => setVisaInterest(e.target.value)}
                className="w-full bg-gray-50 border border-gray-200 focus:border-gray-200 rounded-xl px-4 py-3 text-xs font-semibold text-gray-900 focus:outline-hidden"
              >
                {visaPaths.map(p => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
          </>
        )}
      </div>

      <div className="flex gap-4 pt-2">
        <button 
          onClick={onBack}
          className="flex-1 bg-white border border-gray-200 text-gray-500 py-3.5 rounded-xl font-semibold text-xs uppercase"
        >
          Back
        </button>
        <button 
          disabled={!jobRole}
          onClick={handleContinue}
          className="flex-1 bg-gray-900 text-white py-3.5 rounded-xl font-semibold text-xs  hover:bg-[#035443] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
        >
          <span>Continue</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

const SeekerStep4 = ({ onNext, onBack, data }: StepProps) => {
  const [careerGoal, setCareerGoal] = useState(
    data.careerGoal || 
    (data.target_track === "global_job placement"
      ? `Relocate to ${data.destination_countries?.[0] || "United Kingdom"} as a specialized ${data.career_target?.job_role || "Professional"} within 6 months via the ${data.visa_interest || "Sponsorship"} track.`
      : `Master recruitment pipelines at elite tech companies like ${data.career_target?.target_companies?.join(", ") || "Target"} as a specialized ${data.career_target?.job_role || "Professional"} with standard ${data.preferred_work_mode || "remote"} alignment.`)
  );
  const [linkedin, setLinkedin] = useState(data.linkedin || '');
  const [twitter, setTwitter] = useState(data.twitter || '');
  const [github, setGithub] = useState(data.github || '');

  const handleComplete = () => {
    onNext({
      careerGoal,
      linkedin,
      twitter,
      github
    });
  };

  return (
    <div className="space-y-6 text-left animate-in fade-in duration-300">
      <div>
        <h2 className="text-lg sm:text-xl font-semibold text-gray-900 font-display uppercase tracking-tight">
          4. Connection Hub & Vision
        </h2>
        <p className="text-xs font-medium text-gray-900/50 ">
          Complete your formal HIDI profile with social coordinates
        </p>
      </div>

      <div className="space-y-4">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-gray-500 tracking-normal">
            Career objective & destination blueprint target
          </label>
          <textarea 
            value={careerGoal}
            required
            onChange={(e) => setCareerGoal(e.target.value)}
            className="w-full bg-gray-50 border border-gray-200 focus:border-gray-800 rounded-xl px-4 py-3.5 text-xs font-medium text-gray-900 min-h-[90px] resize-none focus:outline-hidden"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-gray-500 tracking-normal">LinkedIn Username / Link</label>
            <div className="relative">
              <Link2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-300" />
              <input 
                type="text" 
                value={linkedin}
                onChange={(e) => setLinkedin(e.target.value)}
                placeholder="linkedin.com/in/username"
                className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-9 pr-3 py-2.5 text-xs font-medium text-gray-900 focus:outline-hidden focus:border-gray-800"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-gray-500 tracking-normal">Twitter Handle</label>
            <div className="relative">
              <Twitter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-300" />
              <input 
                type="text" 
                value={twitter}
                onChange={(e) => setTwitter(e.target.value)}
                placeholder="@username"
                className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-9 pr-3 py-2.5 text-xs font-medium text-gray-900 focus:outline-hidden focus:border-gray-800"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-gray-500 tracking-normal">GitHub Username</label>
            <div className="relative">
              <Github className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-300" />
              <input 
                type="text" 
                value={github}
                onChange={(e) => setGithub(e.target.value)}
                placeholder="github.com/username"
                className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-9 pr-3 py-2.5 text-xs font-medium text-gray-900 focus:outline-hidden focus:border-gray-800"
              />
            </div>
          </div>
        </div>

        {/* ESTIMATOR BADGE FOR DUAL TRACK SYSTEM */}
        <div className="bg-gray-100/5 border border-gray-200/20 p-4 rounded-[18px] space-y-1">
          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full uppercase tracking-wider">
            HIDI CAREER ALIGNMENT MATCH
          </span>
          <p className="text-xs text-gray-900/75 font-semibold leading-relaxed">
            Compatible resume checklists and matching operational blueprint files in <span className="text-gray-900 font-semibold">{data.career_target?.industry}</span> are ready to be unlocked on your workspace.
          </p>
        </div>
      </div>

      <div className="flex gap-4">
        <button 
          onClick={onBack}
          className="flex-1 bg-white border border-gray-200 text-gray-500 py-3.5 rounded-xl font-semibold text-xs uppercase"
        >
          Back
        </button>
        <button 
          disabled={!careerGoal || !linkedin}
          onClick={handleComplete}
          className="flex-1 bg-gray-900 text-white py-3.5 rounded-xl font-semibold text-xs hover:bg-[#035443] transition-all flex items-center justify-center gap-2 cursor-pointer"
        >
          <span>Approve Target Blueprint</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

// --- EARNER STEPS (VETTING ONBOARDING) ---

const EarnerStep1 = ({ onNext, data }: StepProps) => {
  const [fullName, setFullName] = useState(data.fullName || data.name || '');
  const [email, setEmail] = useState(data.email || '');
  const [location, setLocation] = useState(data.location || '');
  const [skills, setSkills] = useState(data.skills ? (Array.isArray(data.skills) ? data.skills.join(', ') : data.skills) : '');
  const [bio, setBio] = useState(data.bio || '');

  const handleContinue = () => {
    onNext({
      fullName,
      email,
      location,
      skills,
      bio
    });
  };

  return (
    <div className="space-y-6 text-left animate-in fade-in duration-300">
      <div>
        <h2 className="text-lg sm:text-xl font-semibold text-gray-900 font-display uppercase tracking-tight">
          1. Expert Personal & Professional Profile
        </h2>
        <p className="text-xs font-medium text-gray-900/50">
          Configure your baseline advisor identity to build immediate candidate trust
        </p>
      </div>

      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-gray-500 tracking-normal">Full Legal Name</label>
            <input 
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Sarah Jenkins"
              className="w-full bg-gray-50 border border-gray-200 focus:border-gray-800 rounded-xl px-4 py-3 text-xs font-medium text-gray-900 focus:outline-hidden"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-gray-500 tracking-normal">Professional Email</label>
            <input 
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. sarah@example.com"
              className="w-full bg-gray-50 border border-gray-200 focus:border-gray-800 rounded-xl px-4 py-3 text-xs font-medium text-gray-900 focus:outline-hidden"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-gray-500 tracking-normal">Current Location (City, Country)</label>
          <input 
            type="text"
            required
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="e.g. London, United Kingdom"
            className="w-full bg-gray-50 border border-gray-200 focus:border-gray-800 rounded-xl px-4 py-3 text-xs font-medium text-gray-900 focus:outline-hidden"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-gray-500 tracking-normal">Your Specializations & Skills (Comma Separated)</label>
          <input 
            type="text"
            required
            value={skills}
            onChange={(e) => setSkills(e.target.value)}
            placeholder="e.g. SOX Auditing, Customs Compliance, M&A Deal Structuring, System Design, Team Leadership"
            className="w-full bg-gray-50 border border-gray-200 focus:border-gray-800 rounded-xl px-4 py-3 text-xs font-medium text-gray-900 focus:outline-hidden"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-gray-500 tracking-normal">Professional Summary / Bio</label>
          <textarea 
            required
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Describe your current industry status and how you guide aspiring candidates through job placement hurdles..."
            className="w-full bg-gray-50 border border-gray-200 focus:border-gray-800 rounded-xl px-4 py-3 text-xs font-medium text-gray-900 min-h-[90px] resize-none focus:outline-hidden"
          />
        </div>
      </div>

      <button 
        disabled={!fullName || !email || !location || !skills || !bio}
        onClick={handleContinue}
        className="w-full bg-gray-900 text-white py-3.5 rounded-xl font-semibold text-xs  hover:bg-[#035443] transition-all disabled:opacity-50 flex items-center justify-center gap-2"
      >
        <span>Continue to Placement Milestone</span>
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
};

const EarnerStep2 = ({ onNext, onBack, data }: StepProps) => {
  const [role, setRole] = useState(data.role || '');
  const [employer, setEmployer] = useState(data.employer || '');
  const [experienceLevel, setExperienceLevel] = useState(data.experienceLevel || 'Senior (7-12 yrs)');
  const [essay, setEssay] = useState(data.essay || '');

  const levels = ["Junior (1-3 yrs)", "Mid-Level (3-7 yrs)", "Senior (7-12 yrs)", "Lead / Principal (12+ yrs)"];

  const handleContinue = () => {
    onNext({
      role,
      employer,
      experienceLevel,
      essay
    });
  };

  return (
    <div className="space-y-6 text-left animate-in fade-in duration-300">
      <div>
        <h2 className="text-lg sm:text-xl font-semibold text-gray-900 font-display uppercase tracking-tight">2. Placement Milestone</h2>
        <p className="text-xs font-medium text-gray-900/50 ">Provide details on your successful job placement or relocation path</p>
      </div>

      <div className="space-y-4">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-gray-500 tracking-normal">Successful Role Accomplished</label>
          <input 
            type="text" 
            value={role}
            onChange={(e) => setRole(e.target.value)}
            placeholder="e.g. Senior Auditor @ Deloitte UK, Logistics Director @ DHL"
            className="w-full bg-gray-50 border border-gray-200 focus:border-gray-800 rounded-xl px-4 py-3 text-xs font-medium text-gray-900 focus:outline-hidden"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-gray-500 tracking-normal">Sponsoring Enterprise Employer</label>
          <input 
            type="text" 
            value={employer}
            onChange={(e) => setEmployer(e.target.value)}
            placeholder="e.g. Deloitte London, DHL Dublin"
            className="w-full bg-gray-50 border border-gray-200 focus:border-gray-800 rounded-xl px-4 py-3 text-xs font-medium text-gray-900 focus:outline-hidden"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-gray-500 tracking-normal">Your Current Experience Level</label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {levels.map(l => (
              <button
                key={l}
                type="button"
                onClick={() => setExperienceLevel(l)}
                className={`p-2.5 rounded-xl border text-xs font-medium text-gray-900 text-center transition-all ${
                  experienceLevel === l 
                    ? "bg-gray-900 text-white border-gray-800" 
                    : "bg-white border-gray-100 text-gray-900/70 hover:border-gray-200"
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-gray-500 tracking-normal">Job Placement Pathway Process Overview</label>
          <textarea 
            value={essay}
            onChange={(e) => setEssay(e.target.value)}
            placeholder="E.g. Relocation steps, visa paperwork timelines, interview rounds, and critical blueprints used..."
            className="w-full bg-gray-50 border border-gray-200 focus:border-gray-800 rounded-xl px-4 py-3 text-xs font-medium text-gray-900 min-h-[90px] resize-none focus:outline-hidden"
          />
        </div>
      </div>

      <div className="flex gap-4">
        <button onClick={onBack} className="flex-1 bg-white border border-gray-200 text-gray-500 py-3.5 rounded-xl font-semibold text-xs uppercase">
          Back
        </button>
        <button 
          disabled={!role || !employer || !essay}
          onClick={handleContinue}
          className="flex-[2] bg-gray-900 text-white py-3.5 rounded-xl font-semibold text-xs  hover:bg-[#035443] transition-all flex items-center justify-center gap-2"
        >
          <span>Continue to Credentials</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

const EarnerStep3 = ({ onNext, onBack, data }: StepProps) => {
  const [linkedin, setLinkedin] = useState(data.linkedin || '');
  const [twitter, setTwitter] = useState(data.twitter || '');
  const [github, setGithub] = useState(data.github || '');
  const [calendly, setCalendly] = useState(data.calendly || '');

  const handleComplete = () => {
    onNext({
      linkedin,
      twitter,
      github,
      calendly
    });
  };

  return (
    <div className="space-y-6 text-left animate-in fade-in duration-300">
      <div>
        <h2 className="text-lg sm:text-xl font-semibold text-gray-900 font-display uppercase tracking-tight">3. Active Connection & Scheduler</h2>
        <p className="text-xs font-medium text-gray-900/50 ">Configure your verified link resources for seekers to discover</p>
      </div>

      <div className="space-y-4">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-gray-500 tracking-normal">Public LinkedIn URL</label>
          <div className="relative">
            <Link2 className="absolute left-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-gray-300" />
            <input 
              type="url" 
              required
              value={linkedin}
              onChange={(e) => setLinkedin(e.target.value)}
              placeholder="https://linkedin.com/in/username"
              className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-11 pr-4 py-3 text-xs font-medium text-gray-900 focus:outline-hidden focus:border-gray-800"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-gray-500 tracking-normal">Twitter / X Handle</label>
            <div className="relative">
              <Twitter className="absolute left-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-gray-300" />
              <input 
                type="text" 
                value={twitter}
                onChange={(e) => setTwitter(e.target.value)}
                placeholder="@username"
                className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-11 pr-4 py-3 text-xs font-medium text-gray-900 focus:outline-hidden focus:border-gray-800"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-gray-500 tracking-normal">GitHub Username / URL</label>
            <div className="relative">
              <Github className="absolute left-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-gray-300" />
              <input 
                type="text" 
                value={github}
                onChange={(e) => setGithub(e.target.value)}
                placeholder="github.com/username"
                className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-11 pr-4 py-3 text-xs font-medium text-gray-900 focus:outline-hidden focus:border-gray-800"
              />
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-gray-500 tracking-normal">Calendly Scheduler Profile Link</label>
          <div className="relative">
            <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-gray-300" />
            <input 
              type="url" 
              required
              value={calendly}
              onChange={(e) => setCalendly(e.target.value)}
              placeholder="https://calendly.com/your-calendly-username"
              className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-11 pr-4 py-3 text-xs font-medium text-gray-900 focus:outline-hidden focus:border-gray-800"
            />
          </div>
        </div>
      </div>

      <div className="flex gap-4">
        <button onClick={onBack} className="flex-1 bg-white border border-gray-200 text-gray-500 py-3.5 rounded-xl font-semibold text-xs uppercase">
          Back
        </button>
        <button 
          disabled={!linkedin || !calendly}
          onClick={handleComplete}
          className="flex-[2] bg-gray-900 text-white py-3.5 rounded-xl font-semibold text-xs hover:bg-[#035443] transition-all flex items-center justify-center gap-2"
        >
          <span>Complete Activation</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

// --- MAIN ONBOARDING CONTROLLER ---

export function Onboarding() {
  const [view, setView] = useState<'signup' | 'onboarding'>(window.location.pathname === '/signup' ? 'signup' : 'onboarding');
  const [role, setRole] = useState<'seeker' | 'earner' | null>(null);
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState<any>({});
  const [isLoading, setIsLoading] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const triggerToast = (msg: string) => {
    setToastMsg(msg);
  };

  useEffect(() => {
    const sandboxStr = sessionStorage.getItem('hidi_sandbox_active_blueprint');
    if (sandboxStr) {
      try {
        const sandbox = JSON.parse(sandboxStr);
        if (sandbox && sandbox.role) {
          if (!role) {
            setRole('seeker');
          }
          setFormData((prev: any) => ({
            ...prev,
            career_target: {
              job_role: prev.career_target?.job_role || sandbox.role,
              industry: prev.career_target?.industry || (sandbox.category === 'Tech' ? 'Technology & IT' : sandbox.category === 'Finance' ? 'Accounting & Audit' : sandbox.category === 'Law' ? 'Legal & Compliance' : 'Ops & Supply Chain'),
              experience_level: prev.career_target?.experience_level || (sandbox.experience <= 2 ? 'Junior' : sandbox.experience <= 6 ? 'Mid-Level' : 'Senior'),
              target_companies: prev.career_target?.target_companies || [sandbox.company]
            },
            role: prev.role || sandbox.role,
            employer: prev.employer || sandbox.company,
            experienceLevel: prev.experienceLevel || (sandbox.experience <= 2 ? 'Junior (1-2 yrs)' : sandbox.experience <= 6 ? 'Mid-Level (3-6 yrs)' : 'Senior (7-12 yrs)'),
            hasSandboxPrepopulate: true,
            sandboxBlueprintName: `${sandbox.role} @ ${sandbox.company}`
          }));
        }
      } catch (e) {
        console.warn("Failed to pre-populate onboarding form with sandbox blueprint details:", e);
      }
    }
  }, [role]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlRole = params.get('role') as 'seeker' | 'earner';
    
    // Support path checking for /seeker/onboarding or /earner/onboarding routes directly
    const path = window.location.pathname;
    if (path.includes('/seeker/onboarding')) {
      setRole('seeker');
      setView('onboarding');
    } else if (path.includes('/earner/onboarding')) {
      setRole('earner');
      setView('onboarding');
    } else if (urlRole) {
      setRole(urlRole);
    }

    const checkInitialAuth = async () => {
      // Use Firebase onAuthStateChanged directly
      const unsubscribe = auth.onAuthStateChanged(async (user) => {
        if (user) {
          const currentUrlRole = new URLSearchParams(window.location.search).get('role') as 'seeker' | 'earner';
          if (currentUrlRole) {
            setRole(currentUrlRole);
            setView('onboarding');
            return;
          }

          try {
            const profileDoc = await getDoc(doc(db, 'users', user.uid));
            if (profileDoc.exists()) {
               const profile = profileDoc.data();
               setRole(profile.role);
               navigate(`/dashboard?role=${profile.role}`);
            } else {
               setView('signup');
            }
          } catch (e: any) {
            const isOffline = e?.message?.includes('offline') || e?.message?.includes('Could not reach Cloud Firestore backend');
            if (isOffline) {
              console.warn("Firestore offline during auth check", e);
            } else {
              try {
                handleFirestoreError(e, OperationType.GET, `users/${user.uid}`);
              } catch (thrownErr) {
                console.error("Failed to fetch profile in onboarding auth listener", thrownErr);
              }
            }
            // Check if local profile exists for this user
            const localProfileStr = localStorage.getItem('hidi_user_profile');
            if (localProfileStr) {
              try {
                const localProfile = JSON.parse(localProfileStr);
                if (localProfile && localProfile.uid === user.uid) {
                  setRole(localProfile.role || localProfile.account_type || 'seeker');
                  navigate(`/dashboard?role=${localProfile.role}`);
                  return;
                }
              } catch (err) {
                console.error("Local profile parse failed", err);
              }
            }
            
            // If offline, create a temporary local profile to prevent locking the user out
            if (isOffline) {
              const tempProfile = {
                uid: user.uid,
                email: user.email || 'user@example.com',
                role: 'seeker',
                fullName: user.displayName || 'HIDI User',
                isFirstTimeOnboarding: false
              };
              localStorage.setItem('hidi_user_profile', JSON.stringify(tempProfile));
              setRole('seeker');
              navigate(`/dashboard?role=seeker`);
              return;
            }
            setView('signup');
          }
        } else {
          setView('signup');
        }
      });
      return unsubscribe;
    };

    let unsubscribeFn: any;
    checkInitialAuth().then(unsub => {
      unsubscribeFn = unsub;
    });

    return () => {
      if (unsubscribeFn) unsubscribeFn();
    };
  }, []);

  const handleAuthComplete = (selectedRole: 'seeker' | 'earner') => {
    setRole(selectedRole);
    const params = new URLSearchParams(window.location.search);
    params.set('role', selectedRole);
    
    // Redirect cleanly to permanent sub-paths
    window.history.pushState({}, '', `/${selectedRole}/onboarding?${params.toString()}`);
    setView('onboarding');
    setStep(1);
  };

  const handleNext = (data: any) => {
    setIsLoading(true);
    const updatedData = { ...formData, ...data };
    setFormData(updatedData);
    
    setTimeout(() => {
      const totalSteps = role === 'seeker' ? 4 : 3; // Seeker has 4 robust profiling slots, Earner 3
      if (step < totalSteps) {
        setStep(s => s + 1);
        setIsLoading(false);
      } else {
        // Final Submission
        const userUid = auth.currentUser?.uid || formData.uid || 'anonymous';
        
        // Sanitize onboarding text fields
        const sanitizedData = { ...updatedData };
        if (sanitizedData.career_target?.job_role) {
          sanitizedData.career_target.job_role = sanitizeString(sanitizedData.career_target.job_role, 100);
        }
        if (sanitizedData.careerGoal) {
          sanitizedData.careerGoal = sanitizeString(sanitizedData.careerGoal, 500);
        }
        if (sanitizedData.essay) {
          sanitizedData.essay = sanitizeString(sanitizedData.essay, 1000);
        }

        // Construct complete flattened profile for both seeker & earner
        const parsedSkills = sanitizedData.skills 
          ? sanitizedData.skills.split(',').map((s: string) => s.trim()).filter((s: string) => s.length > 0)
          : [];

        const profile = {
          email: auth.currentUser?.email || formData.email || 'user@example.com',
          role: role,
          isFirstTimeOnboarding: false,
          onboardingData: sanitizedData,
          uid: userUid,
          fullName: sanitizedData.fullName || sanitizedData.role || sanitizedData.name || (role === 'earner' ? 'Sarah Jenkins' : 'Candidate Seeker'),
          currentCompany: sanitizedData.employer || (role === 'earner' ? 'Google' : ''),
          location: sanitizedData.location || (role === 'earner' ? 'London, UK' : 'Mumbai, India'),
          bio: sanitizedData.bio || (role === 'earner' 
            ? 'Product leader with 10+ years experience in global tech hubs. I specialize in helping talent relocate to the UK and EU.'
            : 'Ambitious developer looking to transition into the tech scene. Focused on software systems.'),
          skills: parsedSkills.length > 0 ? parsedSkills : (role === 'earner' 
            ? ['Product Strategy', 'Visa Endorsement', 'Interview Vetting', 'Team Leadership']
            : ['React', 'Node.js', 'Typescript', 'AWS']),
          socials: {
            linkedin: sanitizedData.linkedin || 'linkedin.com/in/hidi-user',
            twitter: sanitizedData.twitter || '@hidi_official',
            github: sanitizedData.github || 'github.com/hidi'
          },
          calendly: sanitizedData.calendly || null
        };
        
        setDoc(doc(db, 'users', userUid), profile, { merge: true })
          .then(() => {
            localStorage.setItem('hidi_user_profile', JSON.stringify(profile));
            triggerToast("🥳 Job Placement Profile Active! Welcome to HIDI.");
            setTimeout(() => navigate('/dashboard'), 1000);
          })
          .catch(err => {
            console.error("Firestore write failed:", err);
            const isOffline = err?.message?.includes('offline') || err?.message?.includes('Could not reach Cloud Firestore backend');
            if (!isOffline) {
              try {
                handleFirestoreError(err, OperationType.WRITE, `users/${userUid}`);
              } catch (thrownErr) {
                console.error("Wrapped firestore write error", thrownErr);
              }
            }
            localStorage.setItem('hidi_user_profile', JSON.stringify(profile));
            triggerToast("🟢 Locally activated successfully!");
            setTimeout(() => navigate('/dashboard'), 1000);
          });
      }
    }, 600);
  };

  const handleBack = () => {
    if (step > 1) setStep(s => s - 1);
  };

  const maxSteps = role === 'seeker' ? 4 : 3;
  const progressPercent = (step / maxSteps) * 100;

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-4">
      {/* Absolute Header Branding */}
      <div className="fixed top-6 left-6 flex items-center gap-2 select-none">
        <div className="flex flex-col gap-0.5">
          <div className="w-5 h-1.5 bg-gray-900 rounded-full"></div>
          <div className="w-4 h-1.5 bg-gray-100 rounded-full"></div>
        </div>
        <span className="text-gray-900 font-semibold text-xl tracking-tight">HIDI</span>
      </div>

      <AnimatePresence>
        {toastMsg && <Toast message={toastMsg} onClose={() => setToastMsg(null)} />}
      </AnimatePresence>

      {view === 'signup' && (
        <SignupView 
          onAuthComplete={handleAuthComplete} 
          onEmailAndIdInit={(email, uid) => setFormData((prev: any) => ({ ...prev, email, uid }))} 
          triggerToast={triggerToast}
        />
      )}

      {view === 'onboarding' && role && (
        <div 
          className="max-w-xl w-full bg-white rounded-xl shadow-[0_30px_100px_rgba(11,37,48,0.06)] border border-gray-100 overflow-hidden relative"
        >
          {/* Progress Indicator */}
          <div className="absolute top-0 left-0 w-full h-1 bg-gray-50 overflow-hidden">
            <div 
              style={{ width: `${progressPercent}%` }}
              className="h-full bg-emerald-500 relative z-10 transition-all duration-300 shadow-[0_0_8px_rgba(16,185,129,0.5)]"
            />
          </div>

          {/* Supabase Live Sync Header */}
          <div className="px-7 sm:px-12 pt-6 pb-2 border-b border-gray-50 flex items-center justify-between">
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Step {step} of {maxSteps}</span>
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50/50 border border-emerald-100/50">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[9px] font-bold text-emerald-800 uppercase tracking-wider">Supabase Live Sync</span>
            </div>
          </div>

          {formData.hasSandboxPrepopulate && (
            <div className="bg-emerald-50 border-b border-emerald-100 px-7 sm:px-12 py-2.5 flex items-center justify-between text-[11px] text-[#107A65] font-semibold">
              <span className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#107A65] shrink-0" />
                <span>Pre-configured profile with Sandbox search: <strong className="font-extrabold text-[#0E5B4C]">{formData.sandboxBlueprintName}</strong></span>
              </span>
              <button 
                onClick={() => {
                  setFormData((prev: any) => ({ ...prev, hasSandboxPrepopulate: false }));
                  sessionStorage.removeItem('hidi_sandbox_active_blueprint');
                }}
                className="text-[#107A65] hover:text-[#0E5B4C] transition-colors cursor-pointer text-xs"
              >
                Reset
              </button>
            </div>
          )}

          <AnimatePresence>
            {isLoading && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-white/95 backdrop-blur-xs z-50 flex flex-col items-center justify-center gap-4 text-center p-6"
              >
                <div className="relative">
                  <div className="w-10 h-10 rounded-full border-2 border-gray-100 border-t-emerald-500 animate-spin" />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  </div>
                </div>
                <div className="space-y-1">
                  <h4 className="text-xs font-bold text-gray-900 uppercase tracking-widest">Saving choices to Supabase</h4>
                  <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Synchronizing secure user collection...</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="p-7 sm:p-12">
            <div className="transition-all duration-300">
              {role === 'seeker' ? (
                <>
                  {step === 1 && <SeekerStep1 onNext={handleNext} data={formData} />}
                  {step === 2 && <SeekerStep2 onNext={handleNext} onBack={handleBack} data={formData} />}
                  {step === 3 && <SeekerStep3 onNext={handleNext} onBack={handleBack} data={formData} />}
                  {step === 4 && <SeekerStep4 onNext={handleNext} onBack={handleBack} data={formData} />}
                  {step !== 1 && step !== 2 && step !== 3 && step !== 4 && <div className="text-center py-10">Processing profile submission...</div>}
                </>
              ) : (
                <>
                  {step === 1 && <EarnerStep1 onNext={handleNext} data={formData} />}
                  {step === 2 && <EarnerStep2 onNext={handleNext} onBack={handleBack} data={formData} />}
                  {step === 3 && <EarnerStep3 onNext={handleNext} onBack={handleBack} data={formData} />}
                  {step !== 1 && step !== 2 && step !== 3 && <div className="text-center py-10">Processing profile submission...</div>}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {view === 'onboarding' && !role && (
        <div className="max-w-md w-full bg-white p-8 rounded-2xl border border-gray-100 text-center space-y-4">
          <Compass className="w-12 h-12 text-gray-900 mx-auto animate-spin" />
          <h2 className="text-sm font-semibold text-gray-900 ">Accessing Onboarding</h2>
          <p className="text-xs text-gray-400 font-semibold ">Awaiting Identity Context Retrieval...</p>
        </div>
      )}

      <p className="mt-8 text-xs font-semibold text-gray-900/15 uppercase tracking-[0.3em]">HIDI PORTAL CERTIFICATION ENGINE</p>
    </div>
  );
}
