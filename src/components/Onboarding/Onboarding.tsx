import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { navigate } from '../../App';
import { auth } from '../../lib/supabaseClient';
import { getApiUrl, hidiFetch } from '../../lib/api-config';
import { PROFILE_CACHE_KEY, readCachedProfile } from '../../lib/auth-flow';
import { clearBearerTokenCache, getBearerToken } from '../../lib/auth-token';
import { useAuth } from '../../hooks/useAuth';
import { EARNER_SIGNUP_LOCK_COPY, isPublicSignupRole, LEGAL_SIGNUP_LOCK_COPY, SIGNUP_LOCK_BADGE } from '../../config/launch';
import { mergeSeekerOnboarding } from '../../lib/onboarding-blob';
import {
  clearOnboardingDraft,
  initialOnboardingForm,
  parsePathwayPrefs,
  readOnboardingDraft,
  writeOnboardingDraft,
} from '../../lib/onboarding-draft';
import { 
  ChevronRight, 
  X,
  Award,
  Compass,
  CheckCircle2,
  Scale,
} from 'lucide-react';
import {
  ORIGIN_COUNTRIES,
  DESTINATION_COUNTRIES,
  visaRoutesForDestination,
} from '../../data/countries';
import { HidiLogo } from '../ui/HidiLogo';
import { CountrySelect } from '../ui/CountryFlag';
import { TrackSelect } from '../ui/TrackSelect';
import { normalizeTrack, type TrackId } from '../../lib/route';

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
  /** Receives the step's current values so nothing is lost when the user goes back. */
  onBack?: (data?: any) => void;
  data: any;
};

type OnboardingRole = 'seeker' | 'earner' | 'legal_partner';
const ROLE_SESSION_KEY = 'hidi_onboarding_role';

function isOnboardingRole(value: unknown): value is OnboardingRole {
  return value === 'seeker' || value === 'earner' || value === 'legal_partner';
}

/** Role comes from an existing earner/legal account, else public signup is seeker-only. */
function readInitialRole(search: string, existingRole?: string | null): OnboardingRole | null {
  if (existingRole === 'earner' || existingRole === 'legal_partner') return existingRole;
  const fromQuery = new URLSearchParams(search).get('role');
  if (isPublicSignupRole(fromQuery)) return fromQuery;
  try {
    const stored = sessionStorage.getItem(ROLE_SESSION_KEY);
    if (isPublicSignupRole(stored)) return stored;
  } catch {
    /* sessionStorage unavailable */
  }
  return null;
}

// --- ROLE SELECTION (auth lives on /login and /signup) ---

const RoleSelectView = ({
  onAuthComplete,
  triggerToast,
}: {
  onAuthComplete: (role: 'seeker' | 'earner' | 'legal_partner') => void;
  triggerToast: (msg: string) => void;
}) => {
  return (
    <div className="min-h-dvh bg-[#F7F8F8] flex flex-col items-center justify-start sm:justify-center px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] overflow-y-auto">
      <div className="mb-5 sm:mb-6">
        <HidiLogo size="md" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md w-full bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden"
      >
        <div className="p-5 sm:p-7 space-y-4">
          <div className="text-center space-y-1">
            <h1 className="text-xl sm:text-2xl font-bold text-[#0F2934] font-display">
              How will you use HIDI?
            </h1>
            <p className="text-xs font-medium text-gray-500">
              You can change this later in account settings.
            </p>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => {
                triggerToast("🟢 Role selected: Job Placement & Visa Seeker");
                onAuthComplete('seeker');
              }}
              className="w-full text-left p-3.5 sm:p-4 rounded-2xl border-2 border-gray-100 hover:border-[#107A65] hover:bg-[#107A65]/5 transition-all flex items-start gap-3 group cursor-pointer"
            >
              <div className="w-10 h-10 rounded-xl bg-[#107A65]/10 text-[#107A65] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform font-bold">
                <Compass className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#0F2934]">Job Seeker</h3>
                <p className="text-xs text-gray-500 mt-0.5 leading-snug">
                  Pick your corridor, see live jobs, and unlock verified blueprints.
                </p>
              </div>
            </button>

            <div className="w-full text-left p-3.5 sm:p-4 rounded-2xl border-2 border-dashed border-gray-200 bg-gray-50 flex items-start gap-3 opacity-80">
              <div className="w-10 h-10 rounded-xl bg-gray-100 text-[#0F2934] flex items-center justify-center shrink-0 font-bold">
                <Award className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-bold text-[#0F2934]">Corridor Earner</h3>
                  <span className="text-[10px] font-bold px-2 py-0.5 bg-gray-800 text-white rounded uppercase">{SIGNUP_LOCK_BADGE}</span>
                </div>
                <p className="text-xs text-gray-500 mt-0.5 leading-snug">
                  {EARNER_SIGNUP_LOCK_COPY}
                </p>
              </div>
            </div>

            <div className="w-full text-left p-3.5 sm:p-4 rounded-2xl border-2 border-dashed border-gray-200 bg-gray-50 flex items-start gap-3 opacity-80">
              <div className="w-10 h-10 rounded-xl bg-gray-100 text-[#0F2934] flex items-center justify-center shrink-0 font-bold">
                <Scale className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-bold text-[#0F2934]">Licensed Lawyer</h3>
                  <span className="text-[10px] font-bold px-2 py-0.5 bg-gray-800 text-white rounded uppercase">{SIGNUP_LOCK_BADGE}</span>
                </div>
                <p className="text-xs text-gray-500 mt-0.5 leading-snug">
                  {LEGAL_SIGNUP_LOCK_COPY}
                </p>
              </div>
            </div>
          </div>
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
  const [track, setTrack] = useState<TrackId | ''>(
    normalizeTrack(data.industry_track || data.track || pathwayPrefs.track)
  );

  const routes = visaRoutesForDestination(destinationCountry);

  const handleContinue = () => {
    onNext({
      origin_country: originCountry,
      destination_country: destinationCountry,
      visa_route: visaRoute,
      industry_track: track,
    });
  };

  return (
    <div className="space-y-6 text-left">
      <div className="space-y-1">
        <h2 className="text-xl font-bold text-[#0F2934] font-display">
          1. Select Your Target Migration Corridor
        </h2>
        <p className="text-xs text-gray-500 font-medium">
          Your route decides who you see. Only earners who made this exact move — same origin, destination and track — appear in your marketplace, mentors and matches.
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

        <TrackSelect
          value={track}
          onChange={setTrack}
          label="Industry track"
          hint="Jobs after onboarding stay in this industry: on-site roles in your destination, plus remote roles that do not require you to already live there. You can change it later in Settings."
        />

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
        type="button"
        onClick={handleContinue}
        disabled={!track}
        className="w-full bg-[#0F2934] text-white py-3.5 rounded-xl font-bold text-xs uppercase tracking-wider hover:bg-gray-800 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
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
        <button
          onClick={() => onBack?.({ fullName, email, currentRole, target_role: currentRole, targetCompany })}
          className="flex-1 bg-white border border-gray-200 text-gray-700 py-3.5 rounded-xl font-bold text-xs uppercase cursor-pointer"
        >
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
  const [originCountry, setOriginCountry] = useState(data.origin_country || '');
  const [currentCountry, setCurrentCountry] = useState(data.currentCountry || data.destination_country || 'United Kingdom');
  const [roleTitle, setRoleTitle] = useState(data.roleTitle || 'Senior Accountant @ Deloitte UK');
  const [visaRouteUsed, setVisaRouteUsed] = useState(data.visaRouteUsed || 'UK Skilled Worker Visa');
  const [track, setTrack] = useState<TrackId | ''>(normalizeTrack(data.industry_track || data.track));

  return (
    <div className="space-y-6 text-left">
      <div className="space-y-1">
        <h2 className="text-xl font-bold text-[#0F2934] font-display">
          1. Your Overseas Relocation Milestone
        </h2>
        <p className="text-xs text-gray-500 font-medium">
          Your route — home country → where you landed · your track — is how seekers find you. Only seekers on the same route see your profile and blueprints.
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
          <CountrySelect
            id="earner-home-country"
            label="Home Country (where you moved from) *"
            value={originCountry}
            onChange={setOriginCountry}
            options={ORIGIN_COUNTRIES}
            placeholder="Select your home country"
          />
          <CountrySelect
            id="earner-overseas-country"
            label="Overseas Country (where you landed) *"
            value={currentCountry}
            onChange={setCurrentCountry}
            options={DESTINATION_COUNTRIES}
          />
        </div>

        <TrackSelect
          value={track}
          onChange={setTrack}
          label="Your industry track *"
          hint="Seekers on this track see you first. Each blueprint you publish can add more routes."
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
        disabled={!fullName || !email || !roleTitle || !originCountry || !track}
        onClick={() =>
          onNext({
            fullName,
            email,
            currentCountry,
            origin_country: originCountry,
            destination_country: currentCountry,
            industry_track: track,
            roleTitle,
            visaRouteUsed,
          })
        }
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
  const prefill = (() => {
    try {
      return JSON.parse(sessionStorage.getItem('hidi_lawyer_prefill') || '{}') as Record<string, string>;
    } catch {
      return {} as Record<string, string>;
    }
  })();
  const [managingAttorney, setManagingAttorney] = useState(data.managingAttorney || prefill.managingAttorney || '');
  const [firmName, setFirmName] = useState(data.firmName || prefill.firmName || '');
  const [barNumber, setBarNumber] = useState(data.barNumber || prefill.barNumber || '');
  const [jurisdiction, setJurisdiction] = useState(data.jurisdiction || prefill.jurisdiction || 'United Kingdom (SRA Registered)');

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
  const { profile } = useAuth();
  const existingRole =
    profile?.role === 'earner' || profile?.role === 'legal_partner' ? profile.role : null;
  const [role, setRoleState] = useState<OnboardingRole | null>(() =>
    readInitialRole(window.location.search, existingRole)
  );
  const setRole = (next: OnboardingRole | null) => {
    setRoleState(next);
    try {
      if (next) sessionStorage.setItem(ROLE_SESSION_KEY, next);
      else sessionStorage.removeItem(ROLE_SESSION_KEY);
    } catch {
      /* sessionStorage unavailable */
    }
  };

  useEffect(() => {
    if (existingRole) setRole(existingRole);
  }, [existingRole]);
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState<any>(() => {
    const prefs = parsePathwayPrefs(
      typeof sessionStorage === "undefined" ? null : sessionStorage.getItem("hidi_pathway_prefs")
    );
    return initialOnboardingForm({
      draft: readOnboardingDraft(),
      profile: profile?.onboardingData,
      pathwayPrefs: prefs,
    });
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

  useEffect(() => {
    if (!profile?.onboardingData) return;
    setFormData((prev: Record<string, unknown>) => {
      if (String(prev.destination_country || "").trim()) return prev;
      return initialOnboardingForm({
        draft: readOnboardingDraft(),
        profile: profile.onboardingData,
        pathwayPrefs: parsePathwayPrefs(
          typeof sessionStorage === "undefined" ? null : sessionStorage.getItem("hidi_pathway_prefs")
        ),
      });
    });
  }, [profile?.onboardingData]);

  const triggerToast = (msg: string) => setToastMsg(msg);

  const persistLocalDraft = (next: Record<string, unknown>) => {
    writeOnboardingDraft(next);
    const cached = readCachedProfile();
    if (cached) {
      try {
        localStorage.setItem(
          PROFILE_CACHE_KEY,
          JSON.stringify({ ...cached, onboardingData: next, isFirstTimeOnboarding: cached.isFirstTimeOnboarding !== false })
        );
      } catch {
        /* localStorage unavailable */
      }
    }
  };

  const persistCorridorDraft = async (next: Record<string, unknown>) => {
    persistLocalDraft(next);
    const uid = authUid || auth.currentUser?.uid || '';
    if (!uid) return;
    try {
      clearBearerTokenCache();
      const token = await getBearerToken();
      if (!token) return;
      await hidiFetch(getApiUrl('/api/account/me'), {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: next.email || authEmail || auth.currentUser?.email || undefined,
          role: role || 'seeker',
          onboardingData: next,
          fullName: next.fullName || next.name || undefined,
        }),
      });
    } catch {
      /* draft stays in sessionStorage */
    }
  };

  const handleNextStep = async (stepData: any) => {
    const updated =
      (role || 'seeker') === 'seeker'
        ? mergeSeekerOnboarding(formData, stepData)
        : { ...formData, ...stepData };
    setFormData(updated);
    persistLocalDraft(updated);

    const uid = authUid || auth.currentUser?.uid || '';
    const nextProfile = {
      uid: uid || `user_${Date.now()}`,
      email: updated.email || authEmail || auth.currentUser?.email || 'user@hidi.io',
      role: role || 'seeker',
      onboardingData: updated,
      isFirstTimeOnboarding: false,
      createdAt: new Date().toISOString()
    };

    // Persist server-side first. Marking onboarding complete locally before the
    // API confirms would bounce the user into a dashboard with no saved profile.
    if (uid) {
      try {
        clearBearerTokenCache();
        const token = await getBearerToken();
        if (!token) {
          throw new Error('Not signed in');
        }
        const res = await hidiFetch(getApiUrl('/api/account/me'), {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email: nextProfile.email,
            role: nextProfile.role,
            onboardingData: updated,
            isFirstTimeOnboarding: false,
            fullName: updated.fullName || updated.name || undefined,
            current_company: updated.company || updated.currentCompany || undefined,
            referred_code: parsePathwayPrefs(
              typeof sessionStorage === "undefined" ? null : sessionStorage.getItem("hidi_pathway_prefs")
            ).ref || undefined,
          }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          const err = new Error(typeof data.error === 'string' ? data.error : 'Could not save profile') as Error & {
            draftSaved?: boolean;
          };
          err.draftSaved = Boolean(data.draftSaved);
          throw err;
        }
      } catch (e) {
        const detail = e instanceof Error ? e.message : '';
        const draftSaved = Boolean((e as { draftSaved?: boolean })?.draftSaved);
        const confirmEmail = /confirm your email/i.test(detail);
        const clientVerified = Boolean(auth.currentUser?.emailVerified);
        triggerToast(
          confirmEmail
            ? draftSaved
              ? 'Corridor saved. Confirm your email to finish setup.'
              : 'Confirm your email before finishing setup.'
            : 'Could not save your profile. Check your connection and try again.'
        );
        console.warn('Profile API write warning:', e);
        // Verified clients bouncing to /confirm-email loop back to step 1.
        if (confirmEmail && !clientVerified) {
          navigate('/confirm-email');
        }
        return;
      }
    }

    localStorage.setItem('hidi_user_profile', JSON.stringify(nextProfile));
    clearOnboardingDraft();
    try {
      sessionStorage.removeItem(ROLE_SESSION_KEY);
    } catch {
      /* ignore */
    }
    window.dispatchEvent(new Event('hidi_auth_change'));
    triggerToast(`🎉 Profile configured! Welcome to HIDI.`);
    navigate(`/dashboard?role=${role}`);
  };

  // Every step sees the signed-in email so nobody retypes it.
  const stepData = { ...formData, email: formData.email || authEmail || auth.currentUser?.email || '' };

  if (!role) {
    return (
      <RoleSelectView
        onAuthComplete={(r) => setRole(r)}
        triggerToast={triggerToast}
      />
    );
  }

  return (
    <div className="min-h-dvh bg-[#F7F8F8] flex flex-col items-center justify-start sm:justify-center px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] overflow-y-auto">
      {toastMsg && <Toast message={toastMsg} onClose={() => setToastMsg(null)} />}

      <div className="mb-5 sm:mb-6">
        <HidiLogo size="md" />
      </div>

      <div className="max-w-md w-full bg-white rounded-2xl shadow-lg border border-gray-100 p-5 sm:p-8">
        {step === 1 && !existingRole ? (
          <button
            type="button"
            onClick={() => setRole(null)}
            className="mb-4 text-[11px] font-bold uppercase tracking-wider text-gray-400 hover:text-gray-900 cursor-pointer"
          >
            ← Change role
          </button>
        ) : null}
        {role === 'seeker' && (
          step === 1 ? (
            <SeekerStep1
              onNext={(d) => {
                const next = mergeSeekerOnboarding(formData, d);
                setFormData(next);
                persistLocalDraft(next);
                setStep(2);
                void persistCorridorDraft(next);
              }}
              data={formData}
            />
          ) : (
            <SeekerStep2
              onNext={handleNextStep}
              onBack={(d) => {
                const next = d ? mergeSeekerOnboarding(formData, d) : formData;
                if (d) setFormData(next);
                persistLocalDraft(next);
                setStep(1);
              }}
              data={stepData}
            />
          )
        )}

        {role === 'earner' && (
          <EarnerStep1 onNext={handleNextStep} data={stepData} />
        )}

        {role === 'legal_partner' && (
          <LawyerStep1 onNext={handleNextStep} data={stepData} />
        )}
      </div>
    </div>
  );
}
