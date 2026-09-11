import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Briefcase, CheckCircle2, Lock } from 'lucide-react';
import { navigate } from '../../App';
import { auth, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail } from '../../lib/supabaseClient';
import { useAuth } from '../../hooks/useAuth';
import { enforceRateLimit } from '../../lib/rateLimiter';
import { getApiUrl } from '../../lib/api-config';
import { isAdminEmail } from '../../lib/admin';
import { HidiLogo } from "../ui/HidiLogo";
import { GoogleMark } from "./GoogleMark";
import { destinationAfterProfile, friendlyAuthError, postAuthPath } from "../../lib/auth-flow";
import { signInWithGoogle } from "../../lib/auth-google";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: 'login' | 'signup';
  initialRole?: 'seeker' | 'earner' | 'legal_partner';
}

export function AuthModal({ isOpen, onClose, initialMode = 'login', initialRole = 'seeker' }: AuthModalProps) {
  const { setAuthPending } = useAuth();
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [role, setRole] = useState<'seeker' | 'earner' | 'legal_partner'>(initialRole);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [resetEmailSent, setResetEmailSent] = useState(false);
  const [resetError, setResetError] = useState('');
  const [isResetLoading, setIsResetLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  const [inviteCode, setInviteCode] = useState('');
  const [openSignup, setOpenSignup] = useState(false);
  const [inviteHint, setInviteHint] = useState('');

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    setRole(initialRole);
  }, [initialRole]);

  useEffect(() => {
    if (!isOpen) return;
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const emailParam = params.get('email');
    if (code) setInviteCode(code.toUpperCase());
    if (emailParam) setEmail(emailParam);
    fetch(getApiUrl('/api/waitlist/signup-policy'))
      .then((r) => r.json())
      .then((d) => setOpenSignup(Boolean(d?.openSignup)))
      .catch(() => setOpenSignup(false));
    if (code) {
      fetch(getApiUrl(`/api/waitlist/invite/validate?code=${encodeURIComponent(code)}`))
        .then((r) => r.json())
        .then((d) => {
          if (d?.valid) {
            setInviteHint(`Invite verified for ${d.email}`);
            if (d.email) setEmail(d.email);
            if (d.role === 'earner' || d.role === 'seeker' || d.role === 'legal_partner') {
              setRole(d.role);
            }
          } else {
            setInviteHint('Invite code not found');
          }
        })
        .catch(() => {});
    }
  }, [isOpen]);

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      alert("Please enter your email address first.");
      return;
    }
    setIsResetLoading(true);
    setResetError('');
    try {
      await sendPasswordResetEmail(auth, email);
      setResetEmailSent(true);
    } catch (err: any) {
      console.error("Password reset error:", err);
      setResetError(err.message || "Failed to send password reset email.");
    } finally {
      setIsResetLoading(false);
    }
  };

  const handleCredentialSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    if (!email || !password) {
      setLoginError("Please enter both email and password.");
      return;
    }

    // Rate Limiting Enforcement
    try {
      enforceRateLimit('auth_attempt', 5, 60 * 1000); // 5 attempts per minute max
    } catch (limitErr: any) {
      setLoginError(limitErr.message);
      return;
    }

    setAuthPending(true);
    try {
      // Intercept administrator accounts — credentials verified server-side
      const lowerEmail = email.trim().toLowerCase();
      if (isAdminEmail(lowerEmail)) {
        try {
          const loginRes = await fetch(getApiUrl('/api/account/admin-login'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: lowerEmail, password }),
          });
          const loginData = await loginRes.json().catch(() => ({}));
          if (!loginRes.ok || !loginData?.token) {
            setLoginError(loginData?.error || 'Invalid password for admin account.');
            setAuthPending(false);
            return;
          }

          localStorage.setItem('hidi_api_token', loginData.token);
          localStorage.setItem('hidi_mock_user', JSON.stringify(loginData.user));
          localStorage.setItem('hidi_user_profile', JSON.stringify(loginData.profile));

          window.dispatchEvent(new Event('hidi_auth_change'));
          onClose();
          setAuthPending(false);
          // Let auth context sync before admin guard runs
          setTimeout(() => navigate('/admin/waitlist'), 50);
          return;
        } catch (adminErr: any) {
          setLoginError(adminErr?.message || 'Admin login failed');
          setAuthPending(false);
          return;
        }
      }

      // Direct Firebase Authentication Settings
      let firebaseUser = null;
      if (mode === 'signup') {
        const needsInvite = !openSignup;
        if (needsInvite && !inviteCode.trim()) {
          setLoginError('An invite code is required. Join the waitlist or use your invitation link.');
          setAuthPending(false);
          return;
        }
        if (inviteCode.trim()) {
          const redeemRes = await fetch(getApiUrl('/api/waitlist/invite/redeem'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code: inviteCode.trim(), email: email.trim().toLowerCase() }),
          });
          const redeemData = await redeemRes.json().catch(() => ({}));
          if (!redeemRes.ok || !redeemData?.ok) {
            setLoginError(
              redeemData?.error === 'email_mismatch'
                ? 'Invite email does not match this address.'
                : 'Invalid or expired invite code.'
            );
            setAuthPending(false);
            return;
          }
        }
        const userCreds = await createUserWithEmailAndPassword(auth, email, password);
        firebaseUser = userCreds.user;
      } else {
        const userCreds = await signInWithEmailAndPassword(auth, email, password);
        firebaseUser = userCreds.user;
      }

      if (!firebaseUser) {
        throw new Error("Unable to establish a secure Firebase session.");
      }

      // Drop any prior admin/offline session so Firebase ID token is used
      localStorage.removeItem('hidi_api_token');
      localStorage.removeItem('hidi_mock_user');

      const activeUid = firebaseUser.uid;
      
      // Dispatch auth change event for global sync
      window.dispatchEvent(new Event("hidi_auth_change"));

      let existingProfile: any = null;
      try {
        const token = await firebaseUser.getIdToken();
        const res = await fetch(getApiUrl('/api/account/me'), {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          if (data && !data.isFirstTimeOnboarding) {
            existingProfile = {
              uid: data.uid,
              email: data.email,
              fullName: data.fullName,
              role: data.role,
              accountType: data.role,
              isFirstTimeOnboarding: false,
            };
          } else if (data && data.isFirstTimeOnboarding === false) {
            existingProfile = data;
          }
        }
      } catch (err) {
        console.warn("Profile API fetch failed, checking local storage", err);
      }
      
      if (!existingProfile) {
        const localProfileStr = localStorage.getItem('hidi_user_profile');
        if (localProfileStr) {
          try {
            const localProfile = JSON.parse(localProfileStr);
            if (localProfile && localProfile.uid === activeUid && localProfile.isFirstTimeOnboarding === false) {
              existingProfile = localProfile;
            }
          } catch (e) {
            console.error("Local profile parse failed", e);
          }
        }
      }

      if (existingProfile && existingProfile.isFirstTimeOnboarding === false) {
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
          const token = await firebaseUser.getIdToken();
          const res = await fetch(getApiUrl('/api/account/me'), {
            method: 'PATCH',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              email,
              fullName: profile.fullName,
              role,
              isFirstTimeOnboarding: true,
            }),
          });
          if (!res.ok) {
            throw new Error('Failed to create secure user profile.');
          }
        } catch (err) {
          console.error("Failed to save user profile via API", err);
          throw new Error("Failed to create secure user profile.");
        }
        
        localStorage.setItem('hidi_user_profile', JSON.stringify(profile));
        onClose();
        setAuthPending(false);
        navigate(`/onboarding?role=${role}&step=1&email=${encodeURIComponent(email)}`);
      }
    } catch (err: any) {
      setAuthPending(false);
      console.error(err);
      const code = String(err?.code || "");
      const friendly = friendlyAuthError(err) || (
        code === "auth/invalid-credential"
          ? "Invalid email or password."
          : err instanceof Error ? err.message : "Credential authentication failed"
      );
      setLoginError(friendly);
    }
  };

  const handleGoogle = async () => {
    setLoginError("");
    try {
      enforceRateLimit("auth_attempt", 5, 60 * 1000);
    } catch (limitErr: unknown) {
      setLoginError(limitErr instanceof Error ? limitErr.message : "Too many attempts.");
      return;
    }
    setAuthPending(true);
    try {
      const result = await signInWithGoogle();
      if (!result?.user) return;
      localStorage.removeItem("hidi_api_token");
      localStorage.removeItem("hidi_mock_user");
      const token = await result.user.getIdToken();
      let profileData: { isFirstTimeOnboarding?: boolean; role?: string } | null = null;
      try {
        const res = await fetch(getApiUrl("/api/account/me"), {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) profileData = await res.json();
      } catch {
        /* new user */
      }
      const dest = destinationAfterProfile(profileData);
      const next =
        dest.to === "/dashboard" ? dest : { to: "/onboarding" as const, role: dest.role || role };
      onClose();
      setAuthPending(false);
      navigate(postAuthPath(next));
    } catch (err: unknown) {
      setAuthPending(false);
      setLoginError(friendlyAuthError(err));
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
                <button
                  type="button"
                  className="flex items-center gap-2 mb-6 cursor-pointer"
                  onClick={() => navigate("/")}
                >
                  <HidiLogo size="lg" />
                </button>
                
                <h2 className="text-3xl font-bold tracking-tight text-gray-900 mb-2">
                  {mode === 'login' ? 'Welcome back' : 'Create your HIDI account'}
                </h2>
                <p className="text-sm font-medium text-gray-500">
                  {mode === 'login' 
                    ? 'Sign in with your HIDI credentials.' 
                    : openSignup
                      ? 'Open beta — create a seeker, earner, or lawyer account.'
                      : 'Invite-only beta. Use your waitlist invite code to register.'}
                </p>
              </div>

              {mode === 'signup' ? (
                <div className="space-y-6">
                  {!openSignup && !inviteCode && (
                    <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-100 text-center space-y-3">
                      <p className="text-xs text-emerald-800 leading-relaxed">
                        No invite yet? Join the waitlist — admins send priority invite codes.
                      </p>
                      <button
                        type="button"
                        onClick={() => { onClose(); navigate('/waitlist'); }}
                        className="w-full bg-emerald-600 text-white py-3 rounded-xl font-bold text-xs uppercase tracking-widest hover:bg-emerald-700 transition-all"
                      >
                        Go to Waitlist
                      </button>
                    </div>
                  )}
                  <form onSubmit={handleCredentialSubmit} className="space-y-4">
                    {!openSignup && (
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Invite code</label>
                        <input
                          type="text"
                          value={inviteCode}
                          onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                          placeholder="ABCD1234"
                          className="w-full bg-gray-50 border border-gray-200 focus:border-gray-800 rounded-xl px-4 py-3 text-xs font-bold tracking-widest text-gray-900 focus:outline-hidden uppercase"
                          required={!openSignup}
                        />
                        {inviteHint ? (
                          <p className="text-[11px] text-emerald-700 font-medium">{inviteHint}</p>
                        ) : null}
                      </div>
                    )}
                    <div className="flex gap-2">
                      {([
                        { id: 'seeker' as const, label: 'Seeker' },
                        { id: 'earner' as const, label: 'Earner' },
                        { id: 'legal_partner' as const, label: 'Lawyer' },
                      ]).map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => setRole(r.id)}
                          className={`flex-1 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider border ${
                            role === r.id
                              ? 'bg-[#0F2934] text-white border-[#0F2934]'
                              : 'bg-white text-gray-600 border-gray-200'
                          }`}
                        >
                          {r.label}
                        </button>
                      ))}
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Full name</label>
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Your name"
                        className="w-full bg-gray-50 border border-gray-200 focus:border-gray-800 rounded-xl px-4 py-3 text-xs font-medium text-gray-900 focus:outline-hidden"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Email</label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@email.com"
                        className="w-full bg-gray-50 border border-gray-200 focus:border-gray-800 rounded-xl px-4 py-3 text-xs font-medium text-gray-900 focus:outline-hidden"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Password</label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full bg-gray-50 border border-gray-200 focus:border-gray-800 rounded-xl px-4 py-3 text-xs font-medium text-gray-900 focus:outline-hidden"
                      />
                    </div>
                    {loginError && (
                      <p className="text-xs font-semibold text-red-600 bg-red-50 p-3 rounded-xl border border-red-100">
                        {loginError}
                      </p>
                    )}
                    <button
                      type="submit"
                      className="w-full bg-[#0F2934] text-white py-3.5 rounded-xl font-bold text-xs uppercase tracking-widest hover:bg-[#107A65] transition-all"
                    >
                      Create account
                    </button>
                  </form>
                  <button
                    type="button"
                    onClick={() => void handleGoogle()}
                    className="w-full flex items-center justify-center gap-3 bg-white border border-gray-200 hover:border-gray-300 py-3 rounded-xl font-semibold text-sm text-[#3c4043] transition-all"
                  >
                    <GoogleMark className="w-5 h-5 shrink-0" />
                    Sign up with Google
                  </button>
                  <div className="text-center">
                    <button 
                      onClick={() => setMode('login')}
                      className="text-xs font-bold text-gray-400 uppercase tracking-widest hover:text-gray-900 transition-colors"
                    >
                      Back to Login
                    </button>
                  </div>
                </div>
              ) : showForgotPassword ? (
                <div className="space-y-6">
                  {resetEmailSent ? (
                    <div className="p-6 bg-emerald-50 rounded-2xl border border-emerald-100 flex flex-col items-center text-center gap-4">
                      <CheckCircle2 className="w-10 h-10 text-emerald-600" />
                      <div className="space-y-1">
                        <h4 className="font-bold text-emerald-900 uppercase tracking-wider text-xs">Reset Link Sent</h4>
                        <p className="text-xs text-emerald-700 leading-relaxed">
                          A password reset link has been successfully dispatched to <strong>{email}</strong>. Please check your inbox (and spam folder) to complete your restoral.
                        </p>
                      </div>
                      <button
                        onClick={() => {
                          setShowForgotPassword(false);
                          setResetEmailSent(false);
                        }}
                        className="w-full bg-emerald-600 text-white py-3 rounded-xl font-bold text-xs uppercase tracking-widest hover:bg-emerald-700 transition-all shadow-sm"
                      >
                        Back to Login
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleForgotPasswordSubmit} className="space-y-4">
                      <div>
                        <h3 className="text-xl font-bold text-gray-900 uppercase tracking-wider">Reset Password</h3>
                        <p className="text-xs text-gray-500 mt-1">
                          Enter your authorized email address, and we'll send you a secure link to reset your password.
                        </p>
                      </div>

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

                      {resetError && (
                        <p className="text-xs font-semibold text-red-600 uppercase tracking-wider bg-red-50 p-3 rounded-xl border border-red-100">
                          {resetError}
                        </p>
                      )}

                      <button
                        type="submit"
                        disabled={isResetLoading}
                        className="w-full bg-gray-900 text-white hover:bg-gray-800 disabled:bg-gray-400 py-3 rounded-xl font-semibold text-xs uppercase tracking-wider transition-colors flex items-center justify-center gap-2"
                      >
                        {isResetLoading ? "Sending Link..." : "Send Reset Link"}
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowForgotPassword(false)}
                        className="w-full text-center text-xs font-bold text-gray-400 hover:text-gray-900 uppercase tracking-widest transition-colors pt-2"
                      >
                        Cancel
                      </button>
                    </form>
                  )}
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
                      <div className="flex justify-between items-center">
                        <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Password</label>
                        <button
                          type="button"
                          onClick={() => {
                            setShowForgotPassword(true);
                            setResetError('');
                          }}
                          className="text-[10px] font-bold text-[#1ABC9C] hover:text-[#107A65] uppercase tracking-wider transition-colors"
                        >
                          Forgot Password?
                        </button>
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

                    {loginError && (
                      <div className="p-4 bg-red-50 rounded-2xl border border-red-100 space-y-2 text-left">
                        <p className="text-xs font-semibold text-red-600 uppercase tracking-wider">
                          Authentication Error
                        </p>
                        <p className="text-[11px] text-red-700 leading-normal">
                          {loginError}
                        </p>
                      </div>
                    )}

                    <button
                      type="submit"
                      className="w-full bg-gray-900 text-white hover:bg-gray-800 py-3 rounded-xl font-semibold text-xs uppercase tracking-wider transition-colors flex items-center justify-center gap-2"
                    >
                      <Lock className="w-4 h-4" />
                      Secure Entry
                    </button>
                  </form>

                  <button
                    type="button"
                    onClick={() => void handleGoogle()}
                    className="mt-4 w-full flex items-center justify-center gap-3 bg-white border border-gray-200 hover:border-gray-300 py-3 rounded-xl font-semibold text-sm text-[#3c4043] transition-all"
                  >
                    <GoogleMark className="w-5 h-5 shrink-0" />
                    Continue with Google
                  </button>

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
                    : role === 'legal_partner'
                      ? "Counsel seekers across visa corridors."
                      : "Monetize your job placement strategy."}
                </h3>
                <p className="text-white/60 font-medium leading-relaxed max-w-sm">
                  {role === 'seeker'
                    ? "Skip the guesswork. Access verified CV formats and interview guides from candidates who successfully landed the role."
                    : role === 'legal_partner'
                      ? "Accept corridor inquiries, guide compliance, and work alongside verified earners on HIDI."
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
