import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { navigate } from '../../App';
import { 
  auth, 
  handleFirestoreError, 
  OperationType,
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  sendPasswordResetEmail,
  signInWithPopup,
  GoogleAuthProvider,
} from '../../lib/supabaseClient';
import { useAuth } from '../../hooks/useAuth';
import { enforceRateLimit } from '../../lib/rateLimiter';
import { getApiUrl } from '../../lib/api-config';
import { getBearerToken } from '../../lib/auth-token';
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
  UploadCloud,
  X,
  Sparkles,
  Award,
  ArrowLeft,
  Compass,
  AlertCircle,
  Twitter,
  Github,
  CheckCircle2,
  Scale,
  FileText,
  UserCheck,
  Building
} from 'lucide-react';
import {
  ORIGIN_COUNTRIES,
  DESTINATION_COUNTRIES,
  visaRoutesForDestination,
} from '../../data/countries';
import { HidiLogo } from '../ui/HidiLogo';
import { CountrySelect } from '../ui/CountryFlag';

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
      className="fixed top-5 left-1/2 -translate-x-1/2 bg-gray-900 text-white px-5 py-3 rounded-2xl z-[200] font-sans font-medium text-xs shadow-lg border border-white/10 flex items-center gap-3 w-[90%] max-w-md"
    >
      <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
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

// --- AUTH & ROLE SELECTION GATEWAY ---

const SignupView = ({ 
  onAuthComplete, 
  onEmailAndIdInit,
  triggerToast 
}: { 
  onAuthComplete: (role: 'seeker' | 'earner' | 'legal_partner') => void;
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

  const handleGoogleSignIn = async () => {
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
      
      const token = await user.getIdToken();
      const meRes = await fetch(getApiUrl('/api/account/me'), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (meRes.ok) {
        const profile = await meRes.json();
        if (profile && profile.isFirstTimeOnboarding === false) {
          localStorage.setItem('hidi_user_profile', JSON.stringify(profile));
          triggerToast("🟢 Signed in via Google!");
          navigate(`/dashboard?role=${profile.role}`);
          return;
        }
      }
      setStep(2);
    } catch (err: any) {
      console.error("Google login failed:", err);
      setErrorMessage(err.message || 'Google sign in failed.');
    } finally {
      setIsProcessing(false);
      setAuthPending(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!email) {
      setErrorMessage("Please enter your email address to request recovery.");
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
      triggerToast(`📨 Recovery link sent to ${email}`);
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to send reset email.");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-4">
      {/* Brand Logo */}
      <div className="mb-8">
        <HidiLogo size="lg" />
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-xl w-full bg-white rounded-3xl shadow-xl border border-gray-100 overflow-hidden"
      >
        <div className="p-7 sm:p-10">
          {step === 1 ? (
            <div className="space-y-6">
              <div className="text-center space-y-2">
                <h1 className="text-2xl sm:text-3xl font-bold text-[#0F2934] font-display">
                  {showResetForm ? "Reset Password" : authMode === 'login' ? "Welcome Back to HIDI" : "Create Your HIDI Account"}
                </h1>
                <p className="text-xs sm:text-sm font-medium text-gray-500">
                  {showResetForm ? "We'll send you a link to reset your password" : "Get hired abroad and get your visa right with verified guidance."}
                </p>
              </div>

              {/* Strict Boundary & Ethics Notice */}
              <div className="p-4 bg-[#107A65]/5 border border-[#107A65]/15 rounded-2xl flex items-start gap-3 text-left">
                <ShieldCheck className="w-5 h-5 text-[#107A65] shrink-0 mt-0.5" />
                <p className="text-xs text-gray-700 leading-relaxed font-medium">
                  <strong>Strict Boundary:</strong> Earners share real career experience. Licensed Legal Partners provide official legal counsel & visa filing.
                </p>
              </div>

              {!showResetForm && (
                <div className="flex bg-gray-100 p-1 rounded-xl text-xs font-bold text-gray-600">
                  <button
                    onClick={() => { setAuthMode('login'); setErrorMessage(''); }}
                    className={`flex-1 py-2 rounded-lg transition-all ${authMode === 'login' ? 'bg-white text-[#0F2934] shadow-xs font-extrabold' : 'hover:text-gray-900'}`}
                  >
                    Sign In
                  </button>
                  <button
                    onClick={() => { setAuthMode('register'); setErrorMessage(''); }}
                    className={`flex-1 py-2 rounded-lg transition-all ${authMode === 'register' ? 'bg-white text-[#0F2934] shadow-xs font-extrabold' : 'hover:text-gray-900'}`}
                  >
                    Register
                  </button>
                </div>
              )}

              {!showResetForm && (
                <form onSubmit={async (e) => {
                  e.preventDefault();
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

                    if (!firebaseUser) throw new Error("Unable to establish session.");
                    onEmailAndIdInit(email, firebaseUser.uid);
                    
                    try {
                      const token = await firebaseUser.getIdToken();
                      const meRes = await fetch(getApiUrl('/api/account/me'), {
                        headers: { Authorization: `Bearer ${token}` },
                      });
                      if (meRes.ok) {
                        const profile = await meRes.json();
                        if (profile && profile.isFirstTimeOnboarding === false) {
                          localStorage.setItem('hidi_user_profile', JSON.stringify(profile));
                          triggerToast("🥳 Welcome Back!");
                          navigate(`/dashboard?role=${profile.role}`);
                          return;
                        }
                      }
                    } catch (err) {
                      console.warn("Profile API check failed", err);
                    }
                    
                    setStep(2);
                  } catch (err: any) {
                    setErrorMessage(err.message || "Authentication failed.");
                  } finally {
                    setIsProcessing(false);
                    setAuthPending(false);
                  }
                }} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block text-left">Work or Personal Email</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="e.g. name@domain.com"
                      className="w-full bg-gray-50 border border-gray-200 focus:border-[#107A65] rounded-xl px-4 py-3 text-xs font-medium text-gray-900 focus:outline-hidden"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex justify-between items-center">
                      <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block text-left">Password</label>
                      {authMode === 'login' && (
                        <button
                          type="button"
                          onClick={() => { setShowResetForm(true); setErrorMessage(''); }}
                          className="text-[11px] font-bold text-[#107A65] hover:underline uppercase tracking-wider"
                        >
                          Forgot?
                        </button>
                      )}
                    </div>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full bg-gray-50 border border-gray-200 focus:border-[#107A65] rounded-xl px-4 py-3 text-xs font-medium text-gray-900 focus:outline-hidden"
                    />
                  </div>
                  {errorMessage && (
                    <div className="p-3 bg-red-50 text-red-600 rounded-xl text-xs font-medium border border-red-100 text-left">
                      {errorMessage}
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={isProcessing}
                    className="w-full bg-[#0F2934] text-white hover:bg-gray-800 py-3.5 rounded-xl font-bold text-xs uppercase tracking-wider transition-colors disabled:bg-gray-400 cursor-pointer shadow-md"
                  >
                    {isProcessing ? 'Processing...' : authMode === 'login' ? 'Sign In to Account' : 'Create Free Account'}
                  </button>
                </form>
              )}

              {showResetForm && (
                <form onSubmit={async (e) => {
                  e.preventDefault();
                  await handleForgotPassword();
                }} className="space-y-4">
                  {resetSent ? (
                    <div className="p-6 bg-emerald-50 rounded-2xl border border-emerald-100 flex flex-col items-center text-center gap-4">
                      <CheckCircle2 className="w-10 h-10 text-emerald-600" />
                      <div className="space-y-1">
                        <h4 className="font-bold text-emerald-900 uppercase tracking-wider text-xs">Reset Link Dispatched</h4>
                        <p className="text-xs text-emerald-700 leading-relaxed">
                          A password recovery email has been sent to <strong>{email}</strong>. Please check your inbox.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => { setShowResetForm(false); setResetSent(false); }}
                        className="w-full bg-emerald-600 text-white py-3 rounded-xl font-bold text-xs uppercase hover:bg-emerald-700 transition-all"
                      >
                        Back to Sign In
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block text-left">Your Email</label>
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="e.g. name@domain.com"
                          className="w-full bg-gray-50 border border-gray-200 focus:border-[#107A65] rounded-xl px-4 py-3 text-xs font-medium text-gray-900 focus:outline-hidden"
                        />
                      </div>
                      {errorMessage && (
                        <div className="p-3 bg-red-50 text-red-600 rounded-xl text-xs font-medium border border-red-100 text-left">
                          {errorMessage}
                        </div>
                      )}
                      <button
                        type="submit"
                        disabled={isProcessing}
                        className="w-full bg-[#0F2934] text-white py-3.5 rounded-xl font-bold text-xs uppercase tracking-wider hover:bg-gray-800 transition-all"
                      >
                        {isProcessing ? "Processing..." : "Send Reset Link"}
                      </button>
                      <button
                        type="button"
                        onClick={() => { setShowResetForm(false); setErrorMessage(''); }}
                        className="w-full text-center text-xs font-bold text-gray-400 hover:text-gray-900 uppercase tracking-widest pt-1 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </>
                  )}
                </form>
              )}

              {!showResetForm && (
                <>
                  <div className="relative flex py-1 items-center">
                    <div className="flex-grow border-t border-gray-200"></div>
                    <span className="flex-shrink mx-4 text-gray-400 text-xs font-bold uppercase tracking-widest">or</span>
                    <div className="flex-grow border-t border-gray-200"></div>
                  </div>

                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    className="w-full flex items-center justify-center gap-3 bg-white border border-gray-200 hover:border-gray-300 py-3 rounded-xl font-bold text-xs text-gray-800 transition-all shadow-xs cursor-pointer"
                  >
                    <svg className="w-4 h-4" viewBox="0 0 24 24">
                      <path fill="#EA4335" d="M12.24 10.285V14.4h6.887c-.275 1.565-1.88 4.604-6.887 4.604-4.33 0-7.859-3.578-7.859-8s3.53-8 7.859-8c2.46 0 4.105 1.025 5.047 1.926l3.256-3.133C18.252 1.91 15.5.9 12.24.9 6.059.9 1 5.96 1 12.1s5.059 11.2 11.24 11.2c6.45 0 10.74-4.5 10.74-10.925 0-.742-.08-1.31-.177-1.787H12.24z"/>
                    </svg>
                    <span>Continue with Google</span>
                  </button>
                </>
              )}
            </div>
          ) : (
            /* STEP 2: 3-ROLE PLATFORM SELECTOR */
            <div className="space-y-6">
              <div className="text-center space-y-2">
                <h1 className="text-2xl font-bold text-[#0F2934] font-display">
                  Select Your Platform Role
                </h1>
                <p className="text-xs font-medium text-gray-500">
                  Choose how you will participate in the HIDI relocation corridor network.
                </p>
              </div>

              <div className="space-y-3">
                {/* OPTION 1: SEEKER */}
                <button 
                  onClick={() => {
                    triggerToast("🟢 Role selected: Job Placement & Visa Seeker");
                    onAuthComplete('seeker');
                  }}
                  className="w-full text-left p-5 rounded-2xl border-2 border-gray-100 hover:border-[#107A65] hover:bg-[#107A65]/5 transition-all flex items-start gap-4 group cursor-pointer"
                >
                  <div className="w-11 h-11 rounded-xl bg-[#107A65]/10 text-[#107A65] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform font-bold">
                    <Compass className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#0F2934]">Job Placement & Visa Seeker</h3>
                    <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                      Copy proven blueprints, get matched with experienced earners from your corridor, and connect with licensed visa lawyers.
                    </p>
                  </div>
                </button>

                {/* OPTION 2: EARNER */}
                <button 
                  onClick={() => {
                    triggerToast("🟢 Role selected: Corridor Earner & Mentor");
                    onAuthComplete('earner');
                  }}
                  className="w-full text-left p-5 rounded-2xl border-2 border-gray-100 hover:border-[#0F2934] hover:bg-gray-50 transition-all flex items-start gap-4 group cursor-pointer"
                >
                  <div className="w-11 h-11 rounded-xl bg-gray-100 text-[#0F2934] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform font-bold">
                    <Award className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#0F2934]">Corridor Earner & Mentor</h3>
                    <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                      Share your real relocation experience, publish your hiring blueprints, and earn money advising candidates from your home country.
                    </p>
                  </div>
                </button>

                {/* OPTION 3: LEGAL PARTNER */}
                <button 
                  onClick={() => {
                    triggerToast("🟢 Role selected: Licensed Immigration Lawyer / Firm");
                    onAuthComplete('legal_partner');
                  }}
                  className="w-full text-left p-5 rounded-2xl border-2 border-emerald-500/30 bg-emerald-50/40 hover:border-emerald-500 hover:bg-emerald-50 transition-all flex items-start gap-4 group cursor-pointer"
                >
                  <div className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform font-bold">
                    <Scale className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-[#0F2934]">Licensed Immigration Partner</h3>
                      <span className="text-[10px] font-bold px-2 py-0.5 bg-emerald-600 text-white rounded uppercase">Bar Verified</span>
                    </div>
                    <p className="text-xs text-gray-600 mt-1 leading-relaxed">
                      Receive pre-screened client inquiries across global corridors under a compliant flat-fee monthly listing.
                    </p>
                  </div>
                </button>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};

// --- SEEKER ONBOARDING FLOW ---

const SeekerStep1 = ({ onNext, data }: StepProps) => {
  const pathwayPrefs = (() => {
    try {
      return JSON.parse(sessionStorage.getItem('hidi_pathway_prefs') || '{}') as {
        origin?: string;
        destination?: string;
        track?: string;
      };
    } catch {
      return {};
    }
  })();
  const [originCountry, setOriginCountry] = useState(
    data.origin_country || pathwayPrefs.origin || 'Nigeria'
  );
  const [destinationCountry, setDestinationCountry] = useState(
    data.destination_country || pathwayPrefs.destination || 'United Kingdom'
  );
  const [visaRoute, setVisaRoute] = useState(
    data.visa_route || visaRoutesForDestination(destinationCountry)[0]
  );

  const routes = visaRoutesForDestination(destinationCountry);

  const handleContinue = () => {
    onNext({
      origin_country: originCountry,
      destination_country: destinationCountry,
      visa_route: visaRoute
    });
  };

  return (
    <div className="space-y-6 text-left">
      <div className="space-y-1">
        <h2 className="text-xl font-bold text-[#0F2934] font-display">
          1. Select Your Target Migration Corridor
        </h2>
        <p className="text-xs text-gray-500 font-medium">
          We match you with insiders and licensed lawyers specifically for your origin and destination.
        </p>
      </div>

      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <CountrySelect
            id="onboarding-origin"
            label="Origin Country"
            value={originCountry}
            onChange={setOriginCountry}
            options={ORIGIN_COUNTRIES}
          />
          <CountrySelect
            id="onboarding-destination"
            label="Destination Country"
            value={destinationCountry}
            onChange={(next) => {
              setDestinationCountry(next);
              setVisaRoute(visaRoutesForDestination(next)[0]);
            }}
            options={DESTINATION_COUNTRIES}
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block">Target Visa Pathway</label>
          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {routes.map(route => (
              <button
                key={route}
                type="button"
                onClick={() => setVisaRoute(route)}
                className={`w-full text-left p-3.5 rounded-xl border-2 transition-all flex items-center justify-between text-xs font-bold min-h-11 ${
                  visaRoute === route 
                    ? 'border-[#107A65] bg-[#107A65]/5 text-[#107A65]' 
                    : 'border-gray-100 hover:border-gray-200 text-gray-700 bg-white'
                }`}
              >
                <span>{route}</span>
                {visaRoute === route && <CheckCircle2 className="w-4 h-4 text-[#107A65]" />}
              </button>
            ))}
          </div>
        </div>
      </div>

      <button 
        onClick={handleContinue}
        className="w-full bg-[#0F2934] text-white py-3.5 rounded-xl font-bold text-xs uppercase tracking-wider hover:bg-gray-800 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md"
      >
        <span>Continue to Profile Setup</span>
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
};

const SeekerStep2 = ({ onNext, onBack, data }: StepProps) => {
  const [fullName, setFullName] = useState(data.fullName || data.name || '');
  const [email, setEmail] = useState(data.email || '');
  const [currentRole, setCurrentRole] = useState(data.currentRole || 'Chartered Accountant');
  const [targetCompany, setTargetCompany] = useState(data.targetCompany || 'Deloitte UK / NHS Trust');

  return (
    <div className="space-y-6 text-left">
      <div className="space-y-1">
        <h2 className="text-xl font-bold text-[#0F2934] font-display">
          2. Personal & Professional Details
        </h2>
        <p className="text-xs text-gray-500 font-medium">
          Tell us about your background so we can match you with exact role blueprints.
        </p>
      </div>

      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block">Full Name *</label>
            <input 
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Emmanuel O."
              className="w-full bg-gray-50 border border-gray-200 focus:border-[#107A65] rounded-xl px-4 py-3 text-xs font-medium text-gray-900"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block">Email Address *</label>
            <input 
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. emmanuel@example.com"
              className="w-full bg-gray-50 border border-gray-200 focus:border-[#107A65] rounded-xl px-4 py-3 text-xs font-medium text-gray-900"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block">Current Profession / Specialty</label>
          <input 
            type="text"
            required
            value={currentRole}
            onChange={(e) => setCurrentRole(e.target.value)}
            placeholder="e.g. Senior Auditor, Registered Nurse, Full Stack Developer"
            className="w-full bg-gray-50 border border-gray-200 focus:border-[#107A65] rounded-xl px-4 py-3 text-xs font-medium text-gray-900"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block">Target Sponsoring Employer(s)</label>
          <input 
            type="text"
            value={targetCompany}
            onChange={(e) => setTargetCompany(e.target.value)}
            placeholder="e.g. Deloitte, PwC, NHS Trust, Shopify, Siemens"
            className="w-full bg-gray-50 border border-gray-200 focus:border-[#107A65] rounded-xl px-4 py-3 text-xs font-medium text-gray-900"
          />
        </div>
      </div>

      <div className="flex gap-4">
        <button onClick={onBack} className="flex-1 bg-white border border-gray-200 text-gray-700 py-3.5 rounded-xl font-bold text-xs uppercase cursor-pointer">
          Back
        </button>
        <button 
          disabled={!fullName || !email}
          onClick={() => onNext({ fullName, email, currentRole, target_role: currentRole, targetCompany })}
          className="flex-[2] bg-[#0F2934] text-white py-3.5 rounded-xl font-bold text-xs uppercase hover:bg-gray-800 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
        >
          <span>Continue</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

// --- EARNER ONBOARDING FLOW ---

const EarnerStep1 = ({ onNext, data }: StepProps) => {
  const [fullName, setFullName] = useState(data.fullName || '');
  const [email, setEmail] = useState(data.email || '');
  const [currentCountry, setCurrentCountry] = useState(data.currentCountry || 'United Kingdom');
  const [roleTitle, setRoleTitle] = useState(data.roleTitle || 'Senior Accountant @ Deloitte UK');
  const [visaRouteUsed, setVisaRouteUsed] = useState(data.visaRouteUsed || 'UK Skilled Worker Visa');

  return (
    <div className="space-y-6 text-left">
      <div className="space-y-1">
        <h2 className="text-xl font-bold text-[#0F2934] font-display">
          1. Your Overseas Relocation Milestone
        </h2>
        <p className="text-xs text-gray-500 font-medium">
          Verify your overseas status to start guiding candidates from your home country.
        </p>
      </div>

      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block">Full Name *</label>
            <input 
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Sarah Jenkins"
              className="w-full bg-gray-50 border border-gray-200 focus:border-[#107A65] rounded-xl px-4 py-3 text-xs font-medium text-gray-900"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block">Email *</label>
            <input 
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. sarah@example.com"
              className="w-full bg-gray-50 border border-gray-200 focus:border-[#107A65] rounded-xl px-4 py-3 text-xs font-medium text-gray-900"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block">Current Overseas Employer & Role</label>
          <input 
            type="text"
            required
            value={roleTitle}
            onChange={(e) => setRoleTitle(e.target.value)}
            placeholder="e.g. Senior Auditor @ Deloitte UK, Software Engineer @ Shopify Canada"
            className="w-full bg-gray-50 border border-gray-200 focus:border-[#107A65] rounded-xl px-4 py-3 text-xs font-medium text-gray-900"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <CountrySelect
              id="earner-overseas-country"
              label="Overseas Country"
              value={currentCountry}
              onChange={setCurrentCountry}
              options={DESTINATION_COUNTRIES}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block">Visa Route Used</label>
            <input 
              type="text"
              required
              value={visaRouteUsed}
              onChange={(e) => setVisaRouteUsed(e.target.value)}
              placeholder="e.g. UK Skilled Worker, Canada PR Express Entry"
              className="w-full bg-gray-50 border border-gray-200 focus:border-[#107A65] rounded-xl px-4 py-3 text-xs font-medium text-gray-900"
            />
          </div>
        </div>
      </div>

      <button 
        disabled={!fullName || !email || !roleTitle}
        onClick={() => onNext({ fullName, email, currentCountry, roleTitle, visaRouteUsed })}
        className="w-full bg-[#0F2934] text-white py-3.5 rounded-xl font-bold text-xs uppercase tracking-wider hover:bg-gray-800 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
      >
        <span>Continue to Earner Workspace</span>
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
};

// --- LEGAL PARTNER ONBOARDING FLOW ---

const LawyerStep1 = ({ onNext, data }: StepProps) => {
  const [managingAttorney, setManagingAttorney] = useState(data.managingAttorney || '');
  const [firmName, setFirmName] = useState(data.firmName || '');
  const [barNumber, setBarNumber] = useState(data.barNumber || '');
  const [jurisdiction, setJurisdiction] = useState(data.jurisdiction || 'United Kingdom (SRA Registered)');

  return (
    <div className="space-y-6 text-left">
      <div className="space-y-1">
        <h2 className="text-xl font-bold text-[#0F2934] font-display">
          1. Bar Verification Credentials
        </h2>
        <p className="text-xs text-gray-500 font-medium">
          HIDI verifies bar standing to maintain strict ethics boundaries across all corridors.
        </p>
      </div>

      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block">Managing Attorney Name *</label>
            <input 
              type="text"
              required
              value={managingAttorney}
              onChange={(e) => setManagingAttorney(e.target.value)}
              placeholder="e.g. Sarah Jenkins, Esq."
              className="w-full bg-gray-50 border border-gray-200 focus:border-[#107A65] rounded-xl px-4 py-3 text-xs font-medium text-gray-900"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block">Law Firm Name *</label>
            <input 
              type="text"
              required
              value={firmName}
              onChange={(e) => setFirmName(e.target.value)}
              placeholder="e.g. Jenkins & Partners LLP"
              className="w-full bg-gray-50 border border-gray-200 focus:border-[#107A65] rounded-xl px-4 py-3 text-xs font-medium text-gray-900"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block">Bar License No. *</label>
            <input 
              type="text"
              required
              value={barNumber}
              onChange={(e) => setBarNumber(e.target.value)}
              placeholder="e.g. SRA-628491"
              className="w-full bg-gray-50 border border-gray-200 focus:border-[#107A65] rounded-xl px-4 py-3 text-xs font-medium text-gray-900"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block">Jurisdiction Body</label>
            <select
              value={jurisdiction}
              onChange={(e) => setJurisdiction(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 focus:border-[#107A65] focus:ring-2 focus:ring-[#107A65]/15 outline-none rounded-xl px-4 py-3 text-xs font-bold text-gray-900"
            >
              <option value="United Kingdom (SRA Registered)">🇬🇧 United Kingdom (SRA)</option>
              <option value="Canada (Law Society of Ontario / LSO)">🇨🇦 Canada (LSO / provincial)</option>
              <option value="Germany (Rechtsanwaltskammer)">🇩🇪 Germany (Rechtsanwaltskammer)</option>
              <option value="United States (State Bar)">🇺🇸 United States (State Bar)</option>
              <option value="Australia (State Law Society)">🇦🇺 Australia (Law Society)</option>
              <option value="Ireland (Law Society of Ireland)">🇮🇪 Ireland (Law Society)</option>
              <option value="Netherlands (Nederlandse Orde van Advocaten)">🇳🇱 Netherlands (NOvA)</option>
              <option value="Sweden (Sveriges Advokatsamfund)">🇸🇪 Sweden (Advokatsamfund)</option>
              <option value="United Arab Emirates (DIFC / ADGM)">🇦🇪 UAE (DIFC / ADGM)</option>
              <option value="Saudi Arabia (MOJ Licensed)">🇸🇦 Saudi Arabia (MOJ)</option>
              <option value="Singapore (Law Society of Singapore)">🇸🇬 Singapore (Law Society)</option>
              <option value="New Zealand (NZLS)">🇳🇿 New Zealand (NZLS)</option>
            </select>
          </div>
        </div>
      </div>

      <button 
        disabled={!managingAttorney || !firmName || !barNumber}
        onClick={() => onNext({ managingAttorney, firmName, barNumber, jurisdiction })}
        className="w-full bg-[#0F2934] text-white py-3.5 rounded-xl font-bold text-xs uppercase tracking-wider hover:bg-gray-800 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
      >
        <span>Complete Bar Registration</span>
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
};

// --- MAIN CONTROLLER ---

export function Onboarding() {
  const [role, setRole] = useState<'seeker' | 'earner' | 'legal_partner' | null>(() => {
    const r = new URLSearchParams(window.location.search).get('role');
    if (r === 'seeker' || r === 'earner' || r === 'legal_partner') return r;
    return null;
  });
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState<any>(() => {
    try {
      const prefs = JSON.parse(sessionStorage.getItem('hidi_pathway_prefs') || '{}');
      return {
        origin_country: prefs.origin,
        destination_country: prefs.destination,
        track: prefs.track,
      };
    } catch {
      return {};
    }
  });
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [authUid, setAuthUid] = useState<string>('');
  const [authEmail, setAuthEmail] = useState<string>('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const emailParam = params.get('email');
    if (emailParam) setAuthEmail(emailParam);
    const unsub = auth.onAuthStateChanged((user) => {
      if (user) {
        setAuthUid(user.uid);
        setAuthEmail(user.email || emailParam || '');
      }
    });
    return () => unsub();
  }, []);

  const triggerToast = (msg: string) => setToastMsg(msg);

  const handleNextStep = async (stepData: any) => {
    const updated = { ...formData, ...stepData };
    setFormData(updated);

    // Save final profile & navigate to dashboard
    const profile = {
      uid: authUid || `user_${Date.now()}`,
      email: updated.email || authEmail || 'user@hidi.io',
      role: role || 'seeker',
      onboardingData: updated,
      isFirstTimeOnboarding: false,
      createdAt: new Date().toISOString()
    };

    localStorage.setItem('hidi_user_profile', JSON.stringify(profile));
    window.dispatchEvent(new Event('hidi_auth_change'));

    if (authUid) {
      try {
        const token = await getBearerToken();
        if (token) {
          await fetch(getApiUrl('/api/account/me'), {
            method: 'PATCH',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              email: profile.email,
              role: profile.role,
              onboardingData: updated,
              isFirstTimeOnboarding: false,
              fullName: updated.fullName || updated.name || undefined,
              current_company: updated.company || updated.currentCompany || undefined,
            }),
          });
        }
      } catch (e) {
        console.warn('Profile API write warning:', e);
      }
    }

    triggerToast(`🎉 Profile configured! Welcome to HIDI.`);
    navigate(`/dashboard?role=${role}`);
  };

  if (!role) {
    return (
      <SignupView 
        onAuthComplete={(r) => setRole(r)}
        onEmailAndIdInit={(e, id) => { setAuthEmail(e); setAuthUid(id); }}
        triggerToast={triggerToast}
      />
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-4">
      {toastMsg && <Toast message={toastMsg} onClose={() => setToastMsg(null)} />}

      <div className="mb-8">
        <HidiLogo size="lg" />
      </div>

      <div className="max-w-xl w-full bg-white rounded-3xl shadow-xl border border-gray-100 p-8 sm:p-10">
        {role === 'seeker' && (
          step === 1 ? (
            <SeekerStep1 onNext={(d) => { setFormData(d); setStep(2); }} data={formData} />
          ) : (
            <SeekerStep2 onNext={handleNextStep} onBack={() => setStep(1)} data={formData} />
          )
        )}

        {role === 'earner' && (
          <EarnerStep1 onNext={handleNextStep} data={formData} />
        )}

        {role === 'legal_partner' && (
          <LawyerStep1 onNext={handleNextStep} data={formData} />
        )}
      </div>
    </div>
  );
}
