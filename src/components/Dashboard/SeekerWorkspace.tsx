import React, { useState, useRef, useEffect, FormEvent } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Search, Plus, ChevronDown, MoreHorizontal, Menu, Compass, Award,
  Globe, Briefcase, Map, FileText, Filter, Check, X, Calendar, 
  RefreshCw, ArrowUpRight, HardDrive, Mail, Trash2, ArrowRight,
  ShieldCheck, CreditCard, ChevronRight, Bookmark, Wallet as WalletIcon,
  TrendingUp, Settings as SettingsIcon, AlertCircle, Info, Star, Clock, User
} from "lucide-react";
import { 
  signInWithGoogleCalendar, 
  createCalendarEvent, 
  getGoogleAccessToken 
} from "../../lib/googleCalendar";
import { 
  signInWithGoogleDrive, 
  signOutGoogleDrive,
  saveFileToDrive, 
  getGoogleDriveToken 
} from "../../lib/googleDrive";
import { signInWithGmail, signOutGmail, sendGmailMessage, getGmailToken } from "../../lib/googleGmail";
import { 
  getGoogleMeetToken, 
  createGoogleMeetSpace 
} from "../../lib/googleMeet";
import { GoogleMeetManager } from "./GoogleMeetManager";
import { auth, onAuthStateChanged, User as FirebaseUser } from "../../lib/firebaseClient";
import { VerifiedBadge } from "../ui/Library";
import { ProfileView } from "./ProfileView";
import { PlusBadge } from "../ui/PlusBadge";
import { CheckoutModal } from "./CheckoutModal";
import { SuccessAnalyticsChart } from "./SuccessAnalyticsChart";
import { BlueprintPreview } from "./BlueprintPreview";
import { WaitlistManager } from "./WaitlistManager";
import { AccountSettings } from "./AccountSettings";
import { JobIntakesPanel } from "./JobIntakesPanel";
import pricingData from "../../pricing_tiers.json";
import { isAdminEmail } from "../../lib/admin";
import {
  fetchAllActiveBlueprints,
  fetchUnlockedBlueprints,
  recordEngagement,
  IntakeBlueprint,
} from "../../lib/db-service";
import { getApiUrl } from "../../lib/api-config";

// Dynamic Blueprint objects for high conversion
export interface Blueprint {
  id: string;
  role: string;
  company: string;
  guide: string;
  guideTitle: string;
  guideMeta: string;
  destination: string;
  origin: string;
  deadline: string;
  logo: string;
  successScore: number;
  downloads: number;
  tokensCost: number;
  description: string;
  visaType: string;
  ratingCount: number;
  bullets: string[];
  career_track: "local_remote" | "global_job placement";
  job_category: string;
  target_company: string;
  experience_level: string;
  work_mode: "remote" | "hybrid" | "onsite";
  destination_country: string;
  sponsorship_status: "Sponsored" | "Not Required";
  subscription_status?: "free" | "plus_subscriber";
  earnerId?: string;
  documentUrl?: string;
}

function mapLiveBlueprint(b: IntakeBlueprint): Blueprint {
  const company = b.company_name || "Insider Company";
  return {
    id: b.blueprint_id,
    role: b.role_title,
    company,
    guide: "HIDI Guide",
    guideTitle: `${b.role_title} Insider`,
    guideMeta: company ? `@ ${company}` : "",
    destination: b.destination_country || "Global",
    origin: "Verified Track",
    deadline: "Open",
    logo: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(company.split(" ")[0].toLowerCase() + ".com")}&sz=64`,
    successScore: 90,
    downloads: b.downloads || 0,
    tokensCost: Math.max(10, Math.round(b.token_price || 15)),
    description: `Live marketplace blueprint for ${b.role_title}${company ? ` at ${company}` : ""}.`,
    visaType: "Pathway Documented",
    ratingCount: 0,
    bullets: ["Verified insider materials", "Experience-banded match", "Download after purchase"],
    career_track: "global_job placement",
    job_category: b.category || "General",
    target_company: company,
    experience_level:
      (b.experience_min ?? 0) >= 8 ? "Staff+" : (b.experience_min ?? 0) >= 4 ? "Mid-Level" : "Junior",
    work_mode: "hybrid",
    destination_country: b.destination_country || "Global",
    sponsorship_status: "Sponsored",
    earnerId: b.guide_id,
    documentUrl: b.blueprint_document_url,
  };
}

const initialBlueprints: Blueprint[] = [
  { 
    id: "H-8492", 
    role: "Senior Auditor & Tax Specialist", 
    company: "Deloitte", 
    guide: "Sarah J.", 
    guideTitle: "Senior Tax Director @ Deloitte London",
    guideMeta: "@ Deloitte UK",
    destination: "United Kingdom",
    origin: "India",
    deadline: "Dec 12, 2026", 
    logo: "https://www.google.com/s2/favicons?domain=deloitte.com&sz=64",
    successScore: 98,
    downloads: 342,
    tokensCost: 40,
    visaType: "Skilled Worker Visa (Tier 2)",
    ratingCount: 54,
    description: "The absolute operational blueprint used to secure an accelerated relocation offer from Deloitte London with 3 detailed case studies.",
    bullets: [
      "Exact financial modeling and ledger auditing case studies.",
      "Interview templates for regulatory and statutory GAAP/IFRS reviews.",
      "Wording of recommendation letters for UK Skilled Worker sponsorship.",
      "List of other corporate accounting firms sponsoring overseas hires."
    ],
    career_track: "global_job placement",
    job_category: "Accounting & Audit",
    target_company: "Deloitte",
    experience_level: "Senior",
    work_mode: "hybrid",
    destination_country: "United Kingdom",
    sponsorship_status: "Sponsored",
    subscription_status: "plus_subscriber"
  },
  { 
    id: "H-8493", 
    role: "Senior Systems Architect", 
    company: "Stripe", 
    guide: "David Chen", 
    guideTitle: "Senior Architect @ Google NYC",
    guideMeta: "@ Google US",
    destination: "United States",
    origin: "Taiwan",
    deadline: "Oct 28, 2026", 
    logo: "https://www.google.com/s2/favicons?domain=stripe.com&sz=64",
    successScore: 96,
    downloads: 512,
    tokensCost: 50,
    visaType: "H1B & O-1 Talent Track",
    ratingCount: 89,
    description: "A comprehensive guide on transition blueprints from standard tech hubs to high-paying US developer roles with interview-ready resume systems.",
    bullets: [
      "Custom system design templates mapped for O-1 extraordinary ability applications.",
      "Step-by-step documentation on finding companies with open cap-exempt quotas.",
      "Detailed resume templates that bypass ATS scanners instantly.",
      "Mock algorithmic vetting response guides based on Google's interview guidelines."
    ],
    career_track: "global_job placement",
    job_category: "Software Engineering",
    target_company: "Stripe",
    experience_level: "Senior",
    work_mode: "onsite",
    destination_country: "United States",
    sponsorship_status: "Sponsored"
  },
  { 
    id: "H-8494", 
    role: "Global Logistics Director", 
    company: "DHL", 
    guide: "Marcus K.", 
    guideTitle: "Director of Global Supply Chain @ DHL",
    guideMeta: "@ DHL Ireland",
    destination: "Ireland",
    origin: "Nigeria",
    deadline: "Nov 30, 2026", 
    logo: "https://www.google.com/s2/favicons?domain=dhl.com&sz=64",
    successScore: 100,
    downloads: 189,
    tokensCost: 60,
    visaType: "Ireland Critical Skills Employment Permit",
    ratingCount: 31,
    description: "Highly specialized relocate framework built for operations directors, fleet logistics, and supply chain managers moving to Ireland.",
    bullets: [
      "Comprehensive Irish Critical Skills visa routing checklist.",
      "Professional template for operations bottleneck case presentation.",
      "12 terminal capacity metrics expected on your resume for logistics sponsors.",
      "Direct port authority screening and interview walkthrough notes."
    ],
    career_track: "global_job placement",
    job_category: "Logistics & Supply Chain",
    target_company: "DHL",
    experience_level: "Lead",
    work_mode: "onsite",
    destination_country: "Ireland",
    sponsorship_status: "Sponsored"
  },
  { 
    id: "H-8495", 
    role: "Senior Corporate Law Associate", 
    company: "Clifford Chance", 
    guide: "Elena R.", 
    guideTitle: "M&A Associate @ Clifford Chance London",
    guideMeta: "@ Clifford Chance UK",
    destination: "United Kingdom",
    origin: "Brazil",
    deadline: "Jan 15, 2027", 
    logo: "https://www.google.com/s2/favicons?domain=cliffordchance.com&sz=64",
    successScore: 94,
    downloads: 271,
    tokensCost: 35,
    visaType: "Skilled Worker Visa (Tier 2)",
    ratingCount: 42,
    description: "The comprehensive corporate law deal sheet and interview blueprint that secured a Senior Associate role at Clifford Chance London.",
    bullets: [
      "Real corporate transaction deal sheets detailing over $300M in M&A values.",
      "Detailed guide to passing cross-border merger control screening panels.",
      "Antitrust regulatory clearance templates used during interview.",
      "Custom strategy for converting overseas bar qualifications."
    ],
    career_track: "global_job placement",
    job_category: "Corporate Law & Legal",
    target_company: "Clifford Chance",
    experience_level: "Lead",
    work_mode: "hybrid",
    destination_country: "United Kingdom",
    sponsorship_status: "Sponsored"
  },
  {
    id: "H-9001",
    role: "Management Consultant", 
    company: "McKinsey & Company", 
    guide: "Alex Mercer", 
    guideTitle: "Engagement Manager @ McKinsey Chicago",
    guideMeta: "@ McKinsey US",
    destination: "United States",
    origin: "United States",
    deadline: "Feb 20, 2027",
    logo: "https://www.google.com/s2/favicons?domain=mckinsey.com&sz=64",
    successScore: 97,
    downloads: 312,
    tokensCost: 45,
    visaType: "None Required (Local / Remote)",
    ratingCount: 68,
    description: "The complete case study presentation and slide deck structure used to secure an Engagement Manager offer at McKinsey Chicago.",
    bullets: [
      "Real slide decks used for McKinsey's final round executive case presentation.",
      "Detailed frameworks for pricing strategy and operations bottleneck analysis.",
      "Negotiation strategies for corporate relocation benefits.",
      "Behavioral narrative matrices mapping McKinsey's core leadership parameters."
    ],
    career_track: "local_remote",
    job_category: "Management Consulting",
    target_company: "McKinsey",
    experience_level: "Lead",
    work_mode: "remote",
    destination_country: "United States",
    sponsorship_status: "Not Required"
  },
  {
    id: "H-9002",
    role: "Senior Trade Compliance Counsel", 
    company: "Maersk", 
    guide: "Emily Vance", 
    guideTitle: "Head of Legal & Compliance @ Maersk Rotterdam",
    guideMeta: "@ Maersk",
    destination: "Netherlands",
    origin: "United States",
    deadline: "Mar 10, 2027",
    logo: "https://www.google.com/s2/favicons?domain=maersk.com&sz=64",
    successScore: 95,
    downloads: 245,
    tokensCost: 40,
    visaType: "EU Blue Card Route",
    ratingCount: 39,
    description: "How to navigate international trade law, customs compliance, and supply chain regulatory screening for global shipping enterprises.",
    bullets: [
      "Comprehensive compliance audits and regulatory risk checklist.",
      "Import-export treaty validation and trade route dispute briefs.",
      "Interview templates for Dutch and European maritime regulations.",
      "Sponsorship negotiation rules for international logistics hubs."
    ],
    career_track: "local_remote",
    job_category: "Corporate Law & Legal",
    target_company: "Maersk",
    experience_level: "Senior",
    work_mode: "hybrid",
    destination_country: "Netherlands",
    sponsorship_status: "Not Required"
  },
  {
    id: "H-9003",
    role: "Corporate Finance Director", 
    company: "KPMG", 
    guide: "Dr. Arthur Lin", 
    guideTitle: "Partner, Advisory & Valuations @ KPMG NYC",
    guideMeta: "@ KPMG",
    destination: "United States",
    origin: "Canada",
    deadline: "Apr 05, 2027",
    logo: "https://www.google.com/s2/favicons?domain=kpmg.com&sz=64",
    successScore: 99,
    downloads: 412,
    tokensCost: 55,
    visaType: "None Required (Local / Remote)",
    ratingCount: 104,
    description: "Exquisite financial valuation and corporate restructuring advisory models that secured partner sign-offs and visa sponsorship.",
    bullets: [
      "Discounted Cash Flow (DCF) and Leveraged Buyout (LBO) case blueprints.",
      "Comprehensive guide to KPMG's senior advisory case interview loops.",
      "Wording models for partner-level recommendation letters.",
      "Salary negotiation frameworks for advisory directors."
    ],
    career_track: "local_remote",
    job_category: "Corporate Finance",
    target_company: "KPMG",
    experience_level: "Senior",
    work_mode: "remote",
    destination_country: "United States",
    sponsorship_status: "Not Required"
  },
  {
    id: "H-9004",
    role: "Global Procurement Manager", 
    company: "FedEx", 
    guide: "Lucia Diaz", 
    guideTitle: "Head of Procurement @ FedEx Singapore",
    guideMeta: "@ FedEx",
    destination: "Singapore",
    origin: "Spain",
    deadline: "May 18, 2027",
    logo: "https://www.google.com/s2/favicons?domain=fedex.com&sz=64",
    successScore: 96,
    downloads: 177,
    tokensCost: 35,
    visaType: "Singapore Employment Pass",
    ratingCount: 29,
    description: "Contract management, vendor vetting, and warehouse capacity blueprints used for APAC operations screening.",
    bullets: [
      "Global vendor contract templates with SLAs optimized for cost saving.",
      "Capacity planning models used to resolve terminal bottlenecks.",
      "Step-by-step interview guide for APAC logistics hubs.",
      "Corporate relocation negotiation templates."
    ],
    career_track: "local_remote",
    job_category: "Logistics & Supply Chain",
    target_company: "FedEx",
    experience_level: "Senior",
    work_mode: "onsite",
    destination_country: "Singapore",
    sponsorship_status: "Not Required"
  }
];

interface SeekerWorkspaceProps {
  onMenuClick: () => void;
  initialFilters?: any;
  userProfile?: any;
  onUpdateProfile?: (data: any) => void;
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export function SeekerWorkspace({ 
  onMenuClick, 
  initialFilters, 
  userProfile,
  onUpdateProfile,
  activeTab, 
  setActiveTab 
}: SeekerWorkspaceProps) {
  // Handle track from URL or matching seeker state
  const getTrackFromQuery = () => {
    const searchParams = new URLSearchParams(window.location.search);
    const trackQ = searchParams.get("track");
    if (trackQ === "local_remote" || trackQ === "global_job placement") {
      return trackQ;
    }
    return initialFilters?.target_track || "global_job placement";
  };

  const [activeTrack, setActiveTrack] = useState<"local_remote" | "global_job placement">(getTrackFromQuery());
  const [isTrackChanging, setIsTrackChanging] = useState(false);

  const [selectedRoles, setSelectedRoles] = useState<string[]>(initialFilters?.career_target?.industry ? [initialFilters.career_target.industry] : (initialFilters?.targetIndustry ? [initialFilters.targetIndustry] : []));
  const [selectedCountries, setSelectedCountries] = useState<string[]>(initialFilters?.destination_countries ? initialFilters.destination_countries : (initialFilters?.targetCountry ? [initialFilters.targetCountry] : []));
  const [searchQuery, setSearchQuery] = useState("");
  
  // Local/Remote Custom Filter parameters 
  const [selectedCompanies, setSelectedCompanies] = useState<string[]>(initialFilters?.career_target?.target_companies ? initialFilters.career_target.target_companies : []);
  const [selectedExperienceLevels, setSelectedExperienceLevels] = useState<string[]>(initialFilters?.career_target?.experience_level ? [initialFilters.career_target.experience_level] : []);
  const [selectedWorkModes, setSelectedWorkModes] = useState<string[]>(initialFilters?.preferred_work_mode ? [initialFilters.preferred_work_mode] : []);

  const [savedBlueprintIds, setSavedBlueprintIds] = useState<string[]>([]);
  const [purchasedBlueprintIds, setPurchasedBlueprintIds] = useState<string[]>([]);
  const [selectedBlueprint, setSelectedBlueprint] = useState<Blueprint | null>(null);
  const [checkoutBlueprint, setCheckoutBlueprint] = useState<Blueprint | null>(null);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [blueprintCatalog, setBlueprintCatalog] = useState<Blueprint[]>(initialBlueprints);
  const [catalogStatus, setCatalogStatus] = useState<"loading" | "live" | "demo">("loading");
  const [catalogError, setCatalogError] = useState<string | null>(null);

  // Filter UI Dropdowns
  const [showRoleFilter, setShowRoleFilter] = useState(false);
  const [showCountryFilter, setShowCountryFilter] = useState(false);
  const [showCompanyFilter, setShowCompanyFilter] = useState(false);
  const [showExperienceFilter, setShowExperienceFilter] = useState(false);
  const [showWorkModeFilter, setShowWorkModeFilter] = useState(false);

  const filterRoleRef = useRef<HTMLDivElement>(null);
  const filterCountryRef = useRef<HTMLDivElement>(null);
  const filterCompanyRef = useRef<HTMLDivElement>(null);
  const filterExperienceRef = useRef<HTMLDivElement>(null);
  const filterWorkModeRef = useRef<HTMLDivElement>(null);

  // Seeker Wallet & Tokens balance
  const [tokenBalance, setTokenBalance] = useState(120);
  const [transactions, setTransactions] = useState([
    { id: "TX-9011", date: "June 20, 2026", type: "Credit Pack", amount: "+100 Tokens", cost: "$99.00", status: "Completed" },
    { id: "TX-9010", date: "June 18, 2026", type: "Core Activation", amount: "+50 Tokens", cost: "Promo Sign-up", status: "Completed" },
    { id: "TX-9009", date: "June 18, 2026", type: "Consultation Hold", amount: "-30 Tokens", cost: "Sarah J. Booking", status: "Authorized" }
  ]);

  // --- GOOGLE WORKSPACE API STATES ---
  const [googleUser, setGoogleUser] = useState<FirebaseUser | null>(auth.currentUser);
  const [googleToken, setGoogleToken] = useState<string | null>(getGoogleAccessToken());
  const [googleDriveToken, setGoogleDriveTokenState] = useState<string | null>(getGoogleDriveToken());
  const [googleGmailToken, setGoogleGmailTokenState] = useState<string | null>(getGmailToken());
  const [googleMeetToken, setGoogleMeetToken] = useState<string | null>(getGoogleMeetToken());
  const [autoMeetLink, setAutoMeetLink] = useState<boolean>(true);

  // Consultation hold dates
  const [selectedGuideItem, setSelectedGuideItem] = useState<Blueprint | null>(null);
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [showConfirmBooking, setShowConfirmBooking] = useState(false);
  
  // Seeker booking Form inputs
  const [bookingSummary, setBookingSummary] = useState("");
  const [bookingDesc, setBookingDesc] = useState("Vetting consultation session to align resume formatting, document review, and target team fits.");
  const [bookingDate, setBookingDate] = useState("");
  const [bookingTime, setBookingTime] = useState("14:00");
  const [bookingEndTime, setBookingEndTime] = useState("15:00");
  const [autoSaveToDrive, setAutoSaveToDrive] = useState(true);
  const [autoSaveToGmail, setAutoSaveToGmail] = useState(true);
  
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  useEffect(() => {
    let cancelled = false;
    setCatalogStatus("loading");
    fetchAllActiveBlueprints()
      .then((rows) => {
        if (cancelled) return;
        const live = rows.map(mapLiveBlueprint);
        if (live.length > 0) {
          setBlueprintCatalog(live);
          setCatalogStatus("live");
        } else {
          setBlueprintCatalog([]);
          setCatalogStatus("live");
          setCatalogError(null);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        console.warn("Live blueprint catalog unavailable:", err);
        setCatalogError("Marketplace catalog unavailable. Please refresh and try again.");
        setBlueprintCatalog([]);
        setCatalogStatus("demo");
      });

    const uid = auth.currentUser?.uid;
    if (uid) {
      fetchUnlockedBlueprints(uid).then((ids) => {
        if (!cancelled) setPurchasedBlueprintIds(ids);
      });
    }

    const params = new URLSearchParams(window.location.search);
    if (params.get("purchase") === "success" && uid) {
      const sessionId = params.get("session_id");
      const finalize = async () => {
        if (sessionId) {
          try {
            const token = await auth.currentUser?.getIdToken();
            if (token) {
              const res = await fetch(getApiUrl("/api/billing/confirm-session"), {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({ sessionId }),
              });
              const data = await res.json().catch(() => ({}));
              if (!res.ok) {
                console.warn("Stripe session confirm:", data?.error || res.status);
              }
            }
          } catch (err) {
            console.warn("Stripe session confirm failed:", err);
          }
        }
        const ids = await fetchUnlockedBlueprints(uid);
        if (!cancelled) {
          setPurchasedBlueprintIds(ids);
          setToastMessage("🔓 Purchase confirmed — blueprint access synced.");
          setTimeout(() => setToastMessage(null), 3500);
        }
        // Clean query params so refresh doesn't re-fire
        const clean = window.location.pathname;
        window.history.replaceState({}, "", clean);
      };
      finalize();
    }

    return () => { cancelled = true; };
  }, [googleUser?.uid]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setGoogleUser(user);
      setGoogleToken(getGoogleAccessToken());
      setGoogleDriveTokenState(getGoogleDriveToken());
      setGoogleGmailTokenState(getGmailToken());
      setGoogleMeetToken(getGoogleMeetToken());
    });
    return () => unsubscribe();
  }, []);

  // Sync Google Services
  const handleGoogleSignIn = async () => {
    try {
      const res = await signInWithGoogleCalendar();
      if (res) {
        setGoogleUser(res.user);
        setGoogleToken(res.accessToken);
        triggerToast("🟢 Google Calendar connected safely!");
      }
    } catch (err: any) {
      if (err?.name === "GoogleAuthCancelledError") {
        triggerToast("Google sign-in cancelled.");
      } else {
        console.warn("Calendar integration err:", err);
        triggerToast("❌ Google Authentication declined.");
      }
    }
  };

  const handleGoogleDriveSignIn = async () => {
    try {
      const res = await signInWithGoogleDrive();
      if (res) {
        setGoogleUser(res.user);
        setGoogleDriveTokenState(res.accessToken);
        triggerToast("🟢 Google Drive integrated successfully!");
      }
    } catch (err: any) {
      triggerToast(
        err?.code === "auth/popup-closed-by-user" || String(err?.message || "").includes("closed")
          ? "Google Drive sign-in cancelled."
          : "❌ Google Drive connection declined."
      );
    }
  };

  const handleGoogleGmailSignIn = async () => {
    try {
      const res = await signInWithGmail();
      if (res) {
        setGoogleUser(res.user);
        setGoogleGmailTokenState(res.accessToken);
        triggerToast("🟢 Gmail integrated successfully!");
      }
    } catch (err: any) {
      triggerToast(
        err?.code === "auth/popup-closed-by-user" || String(err?.message || "").includes("closed")
          ? "Gmail sign-in cancelled."
          : "❌ Gmail connection declined."
      );
    }
  };

  // Open Bookings
  const openBookingForGuide = (item: Blueprint) => {
    setSelectedGuideItem(item);
    setBookingSummary(`HIDI Consultation - ${item.guide} (${item.role} @ ${item.company})`);
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const yyyy = tomorrow.getFullYear();
    const mm = String(tomorrow.getMonth() + 1).padStart(2, '0');
    const dd = String(tomorrow.getDate()).padStart(2, '0');
    setBookingDate(`${yyyy}-${mm}-${dd}`);
    setShowBookingModal(true);
  };

  const handleBookingSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!bookingDate || !bookingTime) {
      triggerToast("⚠️ Consultation date and time are required!");
      return;
    }
    setShowConfirmBooking(true);
  };

  const confirmBookingAndAddToCalendar = async () => {
    if (!selectedGuideItem) return;
    setShowConfirmBooking(false);
    
    let calendarSynced = false;
    let driveSaved = false;
    let emailSent = false;
    
    if (googleToken) {
      try {
        const startIso = `${bookingDate}T${bookingTime}:00`;
        const endIso = `${bookingDate}T${bookingEndTime}:00`;
        
        let updatedDesc = bookingDesc;
        let computedLocation = "HIDI Placement Consultation Session";

        if (googleMeetToken && autoMeetLink) {
          try {
            const meetSpace = await createGoogleMeetSpace(googleMeetToken);
            updatedDesc += `\n\n💻 Join Google Meet: ${meetSpace.meetingUri}\nMeeting Code: ${meetSpace.meetingCode}`;
            computedLocation = meetSpace.meetingUri;
            triggerToast("✨ Dynamic Google Meet Workspace generated!");
          } catch (meetErr) {
            console.error("Auto Meet Space creation failed:", meetErr);
          }
        }

        await createCalendarEvent(googleToken, {
          summary: bookingSummary,
          description: updatedDesc,
          location: computedLocation,
          startTime: new Date(startIso).toISOString(),
          endTime: new Date(endIso).toISOString(),
          attendeeEmail: selectedGuideItem.guide.toLowerCase().replace(" ", "") + "@hidi.io"
        });
        calendarSynced = true;
      } catch (err) {
        console.error("Calendar write err:", err);
      }
    }

    if (autoSaveToDrive && googleDriveToken) {
      try {
        const ticketContent = `HIDI PLACEMENT RESERVATION TICKET\n\n` +
          `Guide Partner: ${selectedGuideItem.guide}\n` +
          `Location Target: ${selectedGuideItem.destination}\n` +
          `Consultation Date: ${bookingDate}\n` +
          `Assigned time slot: ${bookingTime} - ${bookingEndTime}\n\n` +
          `HIDI Job Placement Marketplace`;
        await saveFileToDrive(googleDriveToken, `HIDI_Consultation_${selectedGuideItem.guide.replace(/\s+/g, '_')}.txt`, ticketContent);
        driveSaved = true;
      } catch (err) {
        console.error("Drive write err:", err);
      }
    }

    if (autoSaveToGmail && googleGmailToken && googleUser?.email) {
      try {
        const emailBody = `📅 JOB PLACEMENT VETTING SESSION SCHEDULED\n\nMentor: ${selectedGuideItem.guide}\nDate: ${bookingDate}\nTiming: ${bookingTime} - ${bookingEndTime}`;
        await sendGmailMessage(googleGmailToken, googleUser.email, `📅 HIDI Placement Ready: ${selectedGuideItem.guide}`, emailBody);
        emailSent = true;
      } catch (err) {
        console.error("Gmail report err:", err);
      }
    }

    // Deduct tokens
    setTokenBalance(b => Math.max(0, b - 30));
    setTransactions(prev => [
      { id: `TX-${Math.floor(1000 + Math.random() * 9000)}`, date: "Today", type: "Vetting Booking", amount: "-30 Tokens", cost: `${selectedGuideItem.guide} Session`, status: "Completed" },
      ...prev
    ]);

    // Persist engagement so earner realtime board updates
    try {
      const seekerId = auth.currentUser?.uid;
      const earnerId = selectedGuideItem.earnerId;
      if (seekerId && earnerId) {
        await recordEngagement({
          seeker_id: seekerId,
          earner_id: earnerId,
          seeker_name: userProfile?.fullName || userProfile?.email || "Seeker",
          origin: userProfile?.onboardingData?.origin || "—",
          destination: selectedGuideItem.destination || "—",
          scheduling_url: "",
          booking_type: bookingSummary || "1-on-1 Mentorship",
          milestone_status: "application_submitted",
          created_at: new Date().toISOString(),
          source: "meet",
          gross_booking: 120,
        });
      }
    } catch (engErr) {
      console.warn("Failed to persist engagement:", engErr);
    }

    try {
      const token = await auth.currentUser?.getIdToken();
      if (token && auth.currentUser?.email) {
        await fetch(getApiUrl("/api/email/session-confirmation"), {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            email: auth.currentUser.email,
            full_name: userProfile?.fullName || "",
            session_title: bookingSummary,
            starts_at: `${bookingDate} ${bookingTime}`,
            guide_name: selectedGuideItem.guide,
          }),
        });
      }
    } catch (emailErr) {
      console.warn("Session confirmation email failed:", emailErr);
    }

    triggerToast(`🥳 Success! Session registered${calendarSynced ? " + calendar" : ""}.`);
    setShowBookingModal(false);
    setSelectedGuideItem(null);
  };

  // Saved Actions
  const toggleBookmark = (id: string) => {
    setSavedBlueprintIds(prev => 
      prev.includes(id) ? prev.filter(bId => bId !== id) : [...prev, id]
    );
    triggerToast(savedBlueprintIds.includes(id) ? "🗑️ Removed from saved blueprints." : "📂 Added to saved blueprints.");
  };

  const handlePurchaseBlueprint = (id: string, cost: number, isCardPayment: boolean = false) => {
    if (!isCardPayment && tokenBalance < cost) {
      triggerToast("❌ Insufficient tokens. Buy more in the Wallet hub.");
      return;
    }
    if (!isCardPayment) {
      setTokenBalance(b => b - cost);
    }
    setPurchasedBlueprintIds(prev => [...prev, id]);
    setTransactions(prev => [
      { 
        id: `TX-${Math.floor(1000 + Math.random() * 9000)}`, 
        date: "Today", 
        type: isCardPayment ? "Credit Card Purchase" : "Asset Unlock", 
        amount: isCardPayment ? `$${(pricingData.pricing_tiers.blueprint_unlock.price / 100).toFixed(2)}` : `-${cost} Tokens`, 
        cost: `${id} Blueprint File`, 
        status: "Completed" 
      },
      ...prev
    ]);
    triggerToast("🔓 Career Job Placement Blueprint File Unlocked Successfully!");
  };

  // Filters calculation
  const filtersOnboardingRole = initialFilters?.career_target?.industry || initialFilters?.targetIndustry || "";
  const filtersOnboardingCountry = initialFilters?.destination_countries?.[0] || initialFilters?.targetCountry || "";

  // Lists defined
  const roleCategories = [
    "Accounting & Audit",
    "Logistics & Supply Chain",
    "Corporate Law & Legal",
    "Management Consulting",
    "Corporate Finance",
    "Software Engineering",
    "Product Management",
    "Data Science & AI"
  ];

  const destinationCountries = [
    "United Kingdom",
    "United States",
    "Canada",
    "Germany",
    "Ireland",
    "Australia",
    "Singapore"
  ];

  const companyOptions = ["Deloitte", "DHL", "Clifford Chance", "McKinsey", "KPMG", "Maersk", "FedEx", "Stripe"];
  const experienceOptions = ["Junior (1-3 yrs)", "Mid-Level (3-7 yrs)", "Senior (7-12 yrs)", "Lead / Principal (12+ yrs)"];
  const workModeOptions = ["remote", "hybrid", "onsite"];

  const handleTrackChange = (track: "local_remote" | "global_job placement") => {
    if (track === activeTrack) return;
    setIsTrackChanging(true);
    
    setTimeout(() => {
      setActiveTrack(track);
      setIsTrackChanging(false);
      
      // Update URL parameters without trigger router pushstate rerender (does not reload page)
      const searchParams = new URLSearchParams(window.location.search);
      searchParams.set("track", track);
      const newUrl = `/seeker/dashboard?${searchParams.toString()}`;
      window.history.pushState({}, "", newUrl);
    }, 450); // 450ms matching delay
  };

  const filteredBlueprints = blueprintCatalog.filter(item => {
    // 1. MUST match the active track
    if (item.career_track !== activeTrack) return false;

    // 2. Search query matches
    const matchesSearch = searchQuery === "" || 
      item.role.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.company.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.guide.toLowerCase().includes(searchQuery.toLowerCase());
      
    // 3. Shared: role matching
    const matchesRole = selectedRoles.length === 0 || 
      selectedRoles.some(role => {
        const cleanRole = role.toLowerCase().replace(' engineering', '').replace(' management', '').replace(' design', '');
        return item.role.toLowerCase().includes(cleanRole) || item.job_category?.toLowerCase().includes(cleanRole);
      });

    // 4. Track Specific Filters
    if (activeTrack === "global_job placement") {
      const matchesCountry = selectedCountries.length === 0 || 
        selectedCountries.includes(item.destination);
      const matchesExperience = selectedExperienceLevels.length === 0 ||
        selectedExperienceLevels.some(exp => {
          const cleanExp = exp.split(" ")[0].toLowerCase();
          return item.role.toLowerCase().includes(cleanExp) || item.experience_level.toLowerCase().includes(cleanExp);
        });
      return matchesSearch && matchesRole && matchesCountry && matchesExperience;
    } else {
      // Local/Remote specific filters
      const matchesCompany = selectedCompanies.length === 0 ||
        selectedCompanies.includes(item.company);
      const matchesExperience = selectedExperienceLevels.length === 0 ||
        selectedExperienceLevels.some(exp => {
          const cleanExp = exp.split(" ")[0].toLowerCase();
          return item.role.toLowerCase().includes(cleanExp) || item.experience_level.toLowerCase().includes(cleanExp);
        });
      const matchesWorkMode = selectedWorkModes.length === 0 ||
        selectedWorkModes.includes(item.work_mode);
      return matchesSearch && matchesRole && matchesCompany && matchesExperience && matchesWorkMode;
    }
  }).sort((a, b) => {
    // ORDER BY subscription_status DESC, accomplishment_success_score DESC
    if (a.subscription_status === "plus_subscriber" && b.subscription_status !== "plus_subscriber") return -1;
    if (b.subscription_status === "plus_subscriber" && a.subscription_status !== "plus_subscriber") return 1;
    return b.successScore - a.successScore;
  });

  // Target close clicks outside dropdowns
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (filterRoleRef.current && !filterRoleRef.current.contains(event.target as Node)) {
        setShowRoleFilter(false);
      }
      if (filterCountryRef.current && !filterCountryRef.current.contains(event.target as Node)) {
        setShowCountryFilter(false);
      }
      if (filterCompanyRef.current && !filterCompanyRef.current.contains(event.target as Node)) {
        setShowCompanyFilter(false);
      }
      if (filterExperienceRef.current && !filterExperienceRef.current.contains(event.target as Node)) {
        setShowExperienceFilter(false);
      }
      if (filterWorkModeRef.current && !filterWorkModeRef.current.contains(event.target as Node)) {
        setShowWorkModeFilter(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-gray-50 relative">
      <AnimatePresence>
        {toastMessage && (
          <motion.div 
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className="fixed top-6 right-6 z-[200] bg-gray-900 border border-white/10 text-white px-5 py-3.5 rounded-2xl shadow-lg flex items-center gap-3 text-xs uppercase font-medium tracking-normal max-w-sm"
          >
            <span className="w-2.5 h-2.5 rounded-full bg-gray-100 shrink-0 animate-pulse" />
            <p className="flex-1 text-left">{toastMessage}</p>
            <button onClick={() => setToastMessage(null)} className="text-white/40 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Primary Top Header Area */}
      <header className="min-h-16 sm:min-h-20 py-3 px-4 sm:px-10 flex items-center justify-between gap-3 shrink-0 bg-white border-b border-gray-200 z-20">
        <div className="flex items-center gap-3 min-w-0">
          <button onClick={onMenuClick} className="lg:hidden p-1.5 text-gray-900 hover:bg-gray-50 rounded-lg transition-colors shrink-0">
            <Menu className="w-6 h-6" />
          </button>
          <div className="min-w-0">
            <h1 className="text-sm font-semibold text-gray-900 hidden sm:block truncate">
              Candidate Workspace Central
            </h1>
            {initialFilters?.targetCountry && (
              <p className="text-[11px] sm:text-xs font-medium text-gray-600 sm:text-gray-900 mt-0.5 truncate tracking-tight">
                <span className="hidden sm:inline">🎯 Relay active on track: </span>
                <span className="sm:hidden">🎯 </span>
                {initialFilters.targetCountry} ({initialFilters.targetIndustry})
              </p>
            )}
          </div>
        </div>

        {/* Action Header Button */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button 
            onClick={() => setActiveTab("marketplace")}
            className="flex items-center gap-2 bg-gray-900/5 sm:bg-gray-900/10 text-gray-900 border border-gray-800/10 px-3 sm:px-4 py-2 sm:py-2.5 rounded-lg sm:rounded-xl font-semibold text-[10px] sm:text-xs hover:bg-gray-900/20 transition-all select-none whitespace-nowrap"
          >
            Browse<span className="hidden sm:inline"> Blueprints</span>
          </button>
          <div className="bg-gray-900/5 text-gray-900 font-mono px-2 sm:px-3.5 py-2 rounded-lg sm:rounded-xl text-[10px] sm:text-xs font-medium leading-none flex items-center gap-1 sm:gap-2 border border-gray-100 whitespace-nowrap">
            <span className="text-emerald-500">🪙</span>
            <span>{tokenBalance} <span className="hidden sm:inline">TOKENS</span></span>
          </div>
        </div>
      </header>

      {/* Main Area View Controllers */}
      <div className="flex-1 overflow-y-auto w-full">
        <div className="max-w-[1400px] mx-auto px-6 sm:px-10 py-6 sm:py-8 space-y-8">
          
          {/* =========================================
              VIEW: DYNAMIC PROFILE MANAGEMENT
              ========================================= */}
          {activeTab === "profile" && (
            <ProfileView 
              role="seeker" 
              userProfile={userProfile} 
              onUpdate={(data) => onUpdateProfile && onUpdateProfile(data)} 
            />
          )}

          {activeTab === "waitlist" && isAdminEmail(userProfile?.email) && (
            <WaitlistManager />
          )}

          {activeTab === "jobs" && (
            <JobIntakesPanel
              userProfile={userProfile}
              blueprints={blueprintCatalog.map((b) => ({
                id: b.id,
                title: b.role,
                company: b.company,
                role: b.role,
                tokensCost: b.tokensCost,
              }))}
              unlockedIds={purchasedBlueprintIds}
              isPlus={userProfile?.subscription_status === "plus_subscriber"}
              onUpgradePlus={() => setActiveTab("wallet")}
              onUnlockBlueprint={(bp) => {
                const full = blueprintCatalog.find((b) => b.id === bp.id);
                if (!full) return;
                setCheckoutBlueprint(full);
                setSelectedBlueprint(full);
                setIsCheckoutOpen(true);
              }}
            />
          )}

          {/* =========================================
              VIEW I: ARCHITECTURAL DASHBOARD OVERVIEW
              ========================================= */}
          {activeTab === "dashboard" && (
            <div className="space-y-6">

              {isTrackChanging ? (
                /* Dynamic Skeleton Loader for track transition */
                <div className="space-y-6 animate-pulse">
                  <div className="h-48 bg-gray-200/60 rounded-lg"></div>
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="h-64 bg-gray-200/60 rounded-lg lg:col-span-2"></div>
                    <div className="h-64 bg-gray-200/60 rounded-lg"></div>
                  </div>
                </div>
              ) : (
                <>
                  {/* TOP NOTIFICATION BANNER */}
                  <div className="bg-indigo-600 text-white p-4 rounded-lg shadow-sm border border-indigo-700/50 mb-6 flex items-start gap-4">
                    <div className="bg-white/20 p-2 rounded shrink-0">
                      <TrendingUp className="w-5 h-5 text-indigo-50" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white">Dashboard Re-designed</h3>
                      <p className="text-sm text-indigo-100 mt-1">We've polished the Seeker Dashboard visually and removed unrequested technical clutter based on your feedback. The sidebar and main panels are now cleaner.</p>
                    </div>
                  </div>

                  {/* CAREER GOAL HERO */}
                  <div className="bg-white border border-gray-200 p-6 rounded-lg shadow-sm space-y-6">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                      <div>
                        <h2 className="text-xl font-bold tracking-tight text-gray-900">Career Mission</h2>
                        <p className="text-sm text-gray-500 mt-1">Your objective and milestones.</p>
                      </div>
                      {/* Segmented Control for Track Switcher */}
                      <div className="flex bg-gray-100 p-1 rounded-md w-full sm:w-auto justify-between select-none">
                        <button
                          onClick={() => handleTrackChange("local_remote")}
                          className={`flex-1 sm:flex-none flex items-center justify-center gap-2 py-2 px-4 rounded text-sm font-medium transition-colors ${
                            activeTrack === "local_remote"
                              ? "bg-white text-gray-900 shadow-sm"
                              : "text-gray-500 hover:text-gray-900"
                          }`}
                        >
                          <Briefcase className="w-4 h-4" />
                          <span>Local & Remote</span>
                        </button>
                        <button
                          onClick={() => handleTrackChange("global_job placement")}
                          className={`flex-1 sm:flex-none flex items-center justify-center gap-2 py-2 px-4 rounded text-sm font-medium transition-colors ${
                            activeTrack === "global_job placement"
                              ? "bg-white text-gray-900 shadow-sm"
                              : "text-gray-500 hover:text-gray-900"
                          }`}
                        >
                          <Globe className="w-4 h-4" />
                          <span>Global Job Placement</span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 bg-gray-50 p-4 rounded-md border border-gray-100">
                      <div className="space-y-1">
                        <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Target Role</span>
                        <p className="text-sm font-medium text-gray-900">{initialFilters?.targetJobRole || "Product Manager"}</p>
                      </div>
                      <div className="space-y-1">
                        <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Destination</span>
                        <p className="text-sm font-medium text-gray-900">{activeTrack === "global_job placement" ? (selectedCountries.join(", ") || initialFilters?.targetCountry || "United Kingdom") : (selectedWorkModes[0] || initialFilters?.preferred_work_mode || "Remote")}</p>
                      </div>
                      <div className="space-y-1">
                        <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Track Type</span>
                        <p className="text-sm font-medium text-gray-900">{activeTrack === "local_remote" ? "Local & Remote" : "Global Job Placement"}</p>
                      </div>
                      <div className="space-y-1">
                        <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Next Step</span>
                        <p className="text-sm font-medium text-gray-900">{purchasedBlueprintIds.length > 0 ? "Prepare" : "Select Blueprint"}</p>
                      </div>
                    </div>

                    {/* CAREER PROGRESS COMPONENT */}
                    <div className="border-t border-gray-100 pt-6 mt-6">
                      <div className="flex flex-col sm:flex-row gap-6 sm:gap-0 justify-between relative">
                        <div className="hidden sm:block absolute top-[11px] left-8 right-8 h-[2px] bg-gray-100 z-0"></div>
                        {[
                          { title: "Profile Created", state: "completed" },
                          { title: "Goal Defined", state: "completed" },
                          { title: "Blueprint Selected", state: purchasedBlueprintIds.length > 0 ? "completed" : "current" },
                          { title: "Interview Prepared", state: transactions.some(t => t.type === "Vetting Booking") ? "completed" : (purchasedBlueprintIds.length > 0 ? "current" : "pending") },
                          { title: "Offer Received", state: "pending" }
                        ].map((step, idx) => (
                          <div key={idx} className="flex flex-row sm:flex-col items-center sm:items-center gap-3 sm:gap-2 z-10 relative bg-white flex-1 text-center">
                            <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 bg-white ${
                              step.state === "completed" ? "border-gray-900 text-gray-900" :
                              step.state === "current" ? "border-indigo-600 text-indigo-600 shadow-[0_0_0_4px_rgba(79,70,229,0.1)]" :
                              "border-gray-200 text-gray-300"
                            }`}>
                              {step.state === "completed" ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : <span className="w-2 h-2 rounded-full bg-current"></span>}
                            </div>
                            <span className={`text-xs font-medium ${
                              step.state === "completed" ? "text-gray-900" :
                              step.state === "current" ? "text-indigo-700 font-semibold" :
                              "text-gray-500"
                            }`}>
                              {step.title}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* PERFORMANCE & MATCH ANALYTICS */}
                  <SuccessAnalyticsChart 
                    purchasedCount={purchasedBlueprintIds.length} 
                    hasBooking={transactions.some(t => t.type === "Vetting Booking" || t.type === "Consultation Hold")}
                    tokenBalance={tokenBalance}
                  />

                  {/* Bento Grid layout */}
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                    {/* RECOMMENDED ACTIONS (Takes place of generic Progress Engine) */}
                    <div className="bg-white p-6 rounded-lg border border-gray-200 space-y-4 text-left lg:col-span-2 shadow-sm">
                      <div className="flex items-center justify-between border-b border-gray-100 pb-4">
                        <h3 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                          <Check className="w-4 h-4 text-gray-500" />
                          What should I do next?
                        </h3>
                      </div>

                      <div className="space-y-4">
                        {purchasedBlueprintIds.length === 0 ? (
                           <div className="flex items-start gap-4 p-4 rounded-md border border-indigo-100 bg-indigo-50/50">
                             <div className="w-8 h-8 rounded shrink-0 bg-indigo-100 text-indigo-600 flex items-center justify-center">
                                <Compass className="w-4 h-4" />
                             </div>
                             <div>
                               <h4 className="text-sm font-semibold text-gray-900">Select a career blueprint</h4>
                               <p className="text-xs text-gray-600 mt-1">Browse the marketplace to find an expert blueprint for your target role and destination.</p>
                               <button 
                                onClick={() => setActiveTab("marketplace")} 
                                className="mt-3 text-xs font-medium bg-white border border-gray-200 text-gray-900 px-3 py-1.5 rounded hover:bg-gray-50 transition-colors shadow-sm"
                               >
                                 Browse Marketplace
                               </button>
                             </div>
                           </div>
                        ) : !transactions.some(t => t.type === "Vetting Booking") ? (
                           <div className="flex items-start gap-4 p-4 rounded-md border border-indigo-100 bg-indigo-50/50">
                             <div className="w-8 h-8 rounded shrink-0 bg-indigo-100 text-indigo-600 flex items-center justify-center">
                                <Calendar className="w-4 h-4" />
                             </div>
                             <div>
                               <h4 className="text-sm font-semibold text-gray-900">Schedule Interview Prep</h4>
                               <p className="text-xs text-gray-600 mt-1">You unlocked a blueprint. Now, book a session with an expert guide to practice.</p>
                               <button 
                                onClick={() => setActiveTab("marketplace")} 
                                className="mt-3 text-xs font-medium bg-white border border-gray-200 text-gray-900 px-3 py-1.5 rounded hover:bg-gray-50 transition-colors shadow-sm"
                               >
                                 Find a guide
                               </button>
                             </div>
                           </div>
                        ) : (
                          <div className="flex items-start gap-4 p-4 rounded-md border border-emerald-100 bg-emerald-50/50">
                             <div className="w-8 h-8 rounded shrink-0 bg-emerald-100 text-emerald-600 flex items-center justify-center">
                                <Briefcase className="w-4 h-4" />
                             </div>
                             <div>
                               <h4 className="text-sm font-semibold text-gray-900">Apply to targeted roles</h4>
                               <p className="text-xs text-gray-600 mt-1">You are fully prepared. Follow your blueprint checklist and apply to top companies.</p>
                             </div>
                           </div>
                        )}
                        
                        <div className="flex items-start gap-4 p-4 rounded-md border border-gray-100 bg-gray-50">
                          <div className="w-8 h-8 rounded shrink-0 bg-gray-200 text-gray-600 flex items-center justify-center">
                            <SettingsIcon className="w-4 h-4" />
                          </div>
                          <div>
                            <h4 className="text-sm font-medium text-gray-900">Review your profile</h4>
                            <p className="text-xs text-gray-500 mt-1">Ensure your skills and experience are up to date for precise recommendations.</p>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* MARKETPLACE WALLET WIDGET */}
                    <div className="bg-white p-6 rounded-lg border border-gray-200 flex flex-col justify-between text-left shadow-sm">
                      <div className="space-y-4">
                        <div className="flex items-center justify-between border-b border-gray-100 pb-4">
                          <h3 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                            <WalletIcon className="w-4 h-4 text-gray-500" />
                            Marketplace Wallet
                          </h3>
                        </div>
                        <div className="bg-gray-50 rounded-md p-4 border border-gray-100">
                          <p className="text-sm font-medium text-gray-500 uppercase tracking-wide">Available Balance</p>
                          <p className="text-3xl font-bold text-gray-900 mt-1 tracking-tight">{tokenBalance} <span className="text-sm font-medium text-gray-500">TOKENS</span></p>
                        </div>
                        
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-xs text-gray-600">
                            <span>Average guide cost</span>
                            <span className="font-medium">30 Tokens</span>
                          </div>
                          <div className="flex items-center justify-between text-xs text-gray-600">
                            <span>Average blueprint cost</span>
                            <span className="font-medium">40 Tokens</span>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-3 pt-6 border-t border-gray-50 mt-6">
                        <button 
                          onClick={() => setActiveTab("wallet")}
                          className="w-full bg-gray-900 hover:bg-gray-800 text-white py-2 rounded shadow-sm text-sm font-medium transition-colors flex items-center justify-center gap-2"
                        >
                          <Plus className="w-4 h-4" /> Get More Tokens
                        </button>
                      </div>
                    </div>

                  </div>

                  {/* Recommended Blueprint slider */}
                  <div className="space-y-4 text-left">
                    <h3 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                      <Compass className="w-4 h-4 text-gray-900" />
                      Recommended Blueprints
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {filteredBlueprints.slice(0, 3).map(b => (
                        <div key={b.id} className="bg-white rounded-lg border border-gray-200 overflow-hidden flex flex-col justify-between hover:shadow-md hover:border-gray-300 transition-all text-left">
                          <div className="p-6 space-y-4">
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-10 bg-white border border-gray-200 rounded-md flex items-center justify-center p-1.5 shrink-0 shadow-sm">
                                  <img src={b.logo} alt="" className="w-full h-full object-contain" />
                                </div>
                                <div>
                                  <h3 className="text-sm font-bold text-gray-900 leading-tight">
                                    {b.role}
                                  </h3>
                                  <p className="text-xs font-medium text-gray-500 mt-1">{b.company}</p>
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap gap-2 pt-2">
                              {b.career_track === "global_job placement" ? (
                                <>
                                  <span className="bg-gray-100 text-gray-700 text-xs font-medium px-2 py-1 rounded flex items-center gap-1">
                                    <Map className="w-3 h-3" /> {b.destination}
                                  </span>
                                  <span className="bg-gray-100 text-gray-700 text-xs font-medium px-2 py-1 rounded flex items-center gap-1">
                                    <ShieldCheck className="w-3 h-3" /> {b.visaType}
                                  </span>
                                </>
                              ) : (
                                <>
                                  <span className="bg-gray-100 text-gray-700 text-xs font-medium px-2 py-1 rounded flex items-center gap-1">
                                    <Briefcase className="w-3 h-3" /> {b.company}
                                  </span>
                                  <span className="bg-gray-100 text-gray-700 text-xs font-medium px-2 py-1 rounded flex items-center gap-1">
                                    <Clock className="w-3 h-3" /> {b.work_mode}
                                  </span>
                                </>
                              )}
                            </div>
                            <div className="flex items-center gap-2 text-xs font-medium text-emerald-700">
                              <Award className="w-3.5 h-3.5" />
                              Success Score: {b.successScore}%
                            </div>
                          </div>
                          
                          <div className="border-t border-gray-100 bg-gray-50 px-6 py-4 flex items-center justify-between">
                            <span className="text-xs font-medium text-gray-900">{b.tokensCost} Tokens</span>
                            <button 
                              onClick={() => { setSelectedBlueprint(b); setActiveTab("marketplace"); }}
                              className="text-indigo-600 hover:text-indigo-700 text-xs font-medium flex items-center gap-1 transition-colors"
                            >
                              View Details
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                      {filteredBlueprints.length === 0 && (
                        <div className="md:col-span-3 bg-white border border-gray-200 p-8 text-center rounded-lg space-y-3 shadow-sm">
                          <AlertCircle className="w-6 h-6 mx-auto text-gray-400" />
                          <h4 className="text-sm font-semibold text-gray-900">No blueprints found</h4>
                          <p className="text-xs text-gray-500 max-w-sm mx-auto">Adjust your tracking parameters or explore the wider marketplace to discover available roles and strategies.</p>
                          <button onClick={() => setActiveTab("marketplace")} className="mt-4 px-4 py-2 bg-gray-900 text-white text-sm font-medium rounded shadow-sm hover:bg-gray-800 transition-colors">Explore Marketplace</button>
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* =========================================
              VIEW II: BLUEPRINT DISCOVERY MARKETPLACE
                       {/* =========================================
              VIEW II: BLUEPRINT DISCOVERY MARKETPLACE
              ========================================= */}
          {activeTab === "marketplace" && (
            <div className="space-y-6">
              
              {/* TRACK SWITCHER (CareerTrackTabs) FOR MARKETPLACE */}
              <div className="flex bg-gray-100 p-1 rounded-md max-w-xs select-none">
                <button
                  onClick={() => handleTrackChange("local_remote")}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded text-sm font-medium transition-colors ${
                    activeTrack === "local_remote"
                      ? "bg-white text-gray-900 shadow-sm"
                      : "text-gray-500 hover:text-gray-900"
                  }`}
                >
                  <Briefcase className="w-4 h-4" />
                  <span>Local</span>
                </button>
                <button
                  onClick={() => handleTrackChange("global_job placement")}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded text-sm font-medium transition-colors ${
                    activeTrack === "global_job placement"
                      ? "bg-white text-gray-900 shadow-sm"
                      : "text-gray-500 hover:text-gray-900"
                  }`}
                >
                  <Globe className="w-4 h-4" />
                  <span>Global</span>
                </button>
              </div>

              {/* Filter controls column layout */}
              <div className="flex flex-col md:flex-row gap-4">
                <div className="flex-1 relative group">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 group-focus-within:text-gray-900" />
                  <input 
                    type="text" 
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={activeTrack === "local_remote" ? "Search roles, companies, and interview blueprints" : "Search job placement pathways and sponsorship blueprints"} 
                    className="w-full bg-white border border-gray-200 focus:border-gray-900 focus:ring-1 focus:ring-gray-900 rounded-md pl-10 pr-4 py-2 text-sm text-gray-900 placeholder-gray-500 outline-none transition-colors shadow-sm"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2 text-sm">
                  
                  {/* Dynamic Company Filter (Only for Local/Remote) */}
                  {activeTrack === "local_remote" && (
                    <div className="relative" ref={filterCompanyRef}>
                      <button 
                        onClick={() => setShowCompanyFilter(!showCompanyFilter)}
                        className={`bg-white border hover:border-gray-300 px-3 py-2 rounded-md font-medium text-xs flex items-center gap-1.5 shrink-0 transition-colors shadow-sm ${selectedCompanies.length > 0 ? "border-indigo-500 text-indigo-700 bg-indigo-50" : "border-gray-200 text-gray-700"}`}
                      >
                        <Briefcase className="w-3.5 h-3.5" />
                        <span>Company {selectedCompanies.length > 0 && `(${selectedCompanies.length})`}</span>
                        <ChevronDown className="w-4 h-4 text-gray-400 opacity-70" />
                      </button>

                      <AnimatePresence>
                        {showCompanyFilter && (
                          <motion.div 
                            initial={{ opacity: 0, y: 5 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: 5 }}
                            className="absolute top-full left-0 mt-1 w-48 bg-white border border-gray-200 rounded-md shadow-lg p-2 z-40 text-left"
                          >
                            <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wide px-2 pb-2 mb-1 border-b border-gray-100">Companies</p>
                            {companyOptions.map(co => (
                              <button
                                key={co}
                                onClick={() => {
                                  setSelectedCompanies(prev => prev.includes(co) ? prev.filter(c => c !== co) : [...prev, co]);
                                }}
                                className="w-full flex items-center justify-between p-2 rounded hover:bg-gray-50 transition-colors text-xs font-medium"
                              >
                                <span className={selectedCompanies.includes(co) ? "text-gray-900" : "text-gray-700"}>{co}</span>
                                {selectedCompanies.includes(co) && <Check className="w-4 h-4 text-indigo-600" />}
                              </button>
                            ))}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  )}

                  {/* Shared Role Sector Filter */}
                  <div className="relative" ref={filterRoleRef}>
                    <button 
                      onClick={() => setShowRoleFilter(!showRoleFilter)}
                      className={`bg-white border hover:border-gray-300 px-3 py-2 rounded-md font-medium text-xs flex items-center gap-1.5 shrink-0 transition-colors shadow-sm ${selectedRoles.length > 0 ? "border-indigo-500 text-indigo-700 bg-indigo-50" : "border-gray-200 text-gray-700"}`}
                    >
                      <Filter className="w-3.5 h-3.5" />
                      <span>Role {selectedRoles.length > 0 && `(${selectedRoles.length})`}</span>
                      <ChevronDown className="w-4 h-4 text-gray-400 opacity-70" />
                    </button>

                    <AnimatePresence>
                      {showRoleFilter && (
                        <motion.div 
                          initial={{ opacity: 0, y: 5 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 5 }}
                          className="absolute top-full left-0 mt-1 w-56 bg-white border border-gray-200 rounded-md shadow-lg p-2 z-40 text-left"
                        >
                          <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wide px-2 pb-2 mb-1 border-b border-gray-100">Industries</p>
                          {roleCategories.map(cat => (
                            <button
                              key={cat}
                              onClick={() => {
                                setSelectedRoles(prev => prev.includes(cat) ? prev.filter(c => c !== cat) : [...prev, cat]);
                              }}
                              className="w-full flex items-center justify-between p-2 rounded hover:bg-gray-50 transition-colors text-xs font-medium"
                            >
                              <span className={selectedRoles.includes(cat) ? "text-gray-900" : "text-gray-700"}>{cat}</span>
                              {selectedRoles.includes(cat) && <Check className="w-4 h-4 text-indigo-600" />}
                            </button>
                          ))}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Shared Experience Level Filter */}
                  <div className="relative" ref={filterExperienceRef}>
                    <button 
                      onClick={() => setShowExperienceFilter(!showExperienceFilter)}
                      className={`bg-white border hover:border-gray-300 px-3 py-2 rounded-md font-medium text-xs flex items-center gap-1.5 shrink-0 transition-colors shadow-sm ${selectedExperienceLevels.length > 0 ? "border-indigo-500 text-indigo-700 bg-indigo-50" : "border-gray-200 text-gray-700"}`}
                    >
                      <Award className="w-3.5 h-3.5" />
                      <span>Experience {selectedExperienceLevels.length > 0 && `(${selectedExperienceLevels.length})`}</span>
                      <ChevronDown className="w-4 h-4 text-gray-400 opacity-70" />
                    </button>

                    <AnimatePresence>
                      {showExperienceFilter && (
                        <motion.div 
                          initial={{ opacity: 0, y: 5 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 5 }}
                          className="absolute top-full left-0 mt-1 w-48 bg-white border border-gray-200 rounded-md shadow-lg p-2 z-40 text-left"
                        >
                          <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wide px-2 pb-2 mb-1 border-b border-gray-100">Levels</p>
                          {experienceOptions.map(exp => (
                            <button
                              key={exp}
                              onClick={() => {
                                setSelectedExperienceLevels(prev => prev.includes(exp) ? prev.filter(e => e !== exp) : [...prev, exp]);
                              }}
                              className="w-full flex items-center justify-between p-2 rounded hover:bg-gray-50 transition-colors text-xs font-medium"
                            >
                              <span className={selectedExperienceLevels.includes(exp) ? "text-gray-900" : "text-gray-700"}>{exp}</span>
                              {selectedExperienceLevels.includes(exp) && <Check className="w-4 h-4 text-indigo-600" />}
                            </button>
                          ))}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Work Mode Filter (Only for Local/Remote) */}
                  {activeTrack === "local_remote" && (
                    <div className="relative" ref={filterWorkModeRef}>
                      <button 
                        onClick={() => setShowWorkModeFilter(!showWorkModeFilter)}
                        className={`bg-white border hover:border-gray-300 px-3 py-2 rounded-md font-medium text-xs flex items-center gap-1.5 shrink-0 transition-colors shadow-sm ${selectedWorkModes.length > 0 ? "border-indigo-500 text-indigo-700 bg-indigo-50" : "border-gray-200 text-gray-700"}`}
                      >
                        <Compass className="w-3.5 h-3.5" />
                        <span>Work Mode {selectedWorkModes.length > 0 && `(${selectedWorkModes.length})`}</span>
                        <ChevronDown className="w-4 h-4 text-gray-400 opacity-70" />
                      </button>

                      <AnimatePresence>
                        {showWorkModeFilter && (
                          <motion.div 
                            initial={{ opacity: 0, y: 5 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: 5 }}
                            className="absolute top-full left-0 mt-1 w-48 bg-white border border-gray-200 rounded-md shadow-lg p-2 z-40 text-left"
                          >
                            <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wide px-2 pb-2 mb-1 border-b border-gray-100">Work Modes</p>
                            {workModeOptions.map(mode => (
                              <button
                                key={mode}
                                onClick={() => {
                                  setSelectedWorkModes(prev => prev.includes(mode) ? prev.filter(m => m !== mode) : [...prev, mode]);
                                }}
                                className="w-full flex items-center justify-between p-2 rounded hover:bg-gray-50 transition-colors text-xs font-medium capitalize"
                              >
                                <span className={selectedWorkModes.includes(mode) ? "text-gray-900" : "text-gray-700"}>{mode}</span>
                                {selectedWorkModes.includes(mode) && <Check className="w-4 h-4 text-indigo-600" />}
                              </button>
                            ))}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  )}

                  {/* Target Country Filter (Only for Global Job Placement) */}
                  {activeTrack === "global_job placement" && (
                    <div className="relative" ref={filterCountryRef}>
                      <button 
                        onClick={() => setShowCountryFilter(!showCountryFilter)}
                        className={`bg-white border hover:border-gray-300 px-3 py-2 rounded-md font-medium text-xs flex items-center gap-1.5 shrink-0 transition-colors shadow-sm ${selectedCountries.length > 0 ? "border-indigo-500 text-indigo-700 bg-indigo-50" : "border-gray-200 text-gray-700"}`}
                      >
                        <Globe className="w-3.5 h-3.5" />
                        <span>Country {selectedCountries.length > 0 && `(${selectedCountries.length})`}</span>
                        <ChevronDown className="w-4 h-4 text-gray-400 opacity-70" />
                      </button>

                      <AnimatePresence>
                        {showCountryFilter && (
                          <motion.div 
                            initial={{ opacity: 0, y: 5 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: 5 }}
                            className="absolute top-full left-0 mt-1 w-56 bg-white border border-gray-200 rounded-md shadow-lg p-2 z-40 text-left"
                          >
                            <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wide px-2 pb-2 mb-1 border-b border-gray-100">Destinations</p>
                            {destinationCountries.map(country => (
                              <button
                                key={country}
                                onClick={() => {
                                  setSelectedCountries(prev => prev.includes(country) ? prev.filter(c => c !== country) : [...prev, country]);
                                }}
                                className="w-full flex items-center justify-between p-2 rounded hover:bg-gray-50 transition-colors text-xs font-medium"
                              >
                                <span className={selectedCountries.includes(country) ? "text-gray-900" : "text-gray-700"}>{country}</span>
                                {selectedCountries.includes(country) && <Check className="w-4 h-4 text-indigo-600" />}
                              </button>
                            ))}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  )}

                </div>
              </div>

              {/* Grid of Results */}
              {isTrackChanging ? (
                /* Dynamic Skeleton loader for Marketplace track change */
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
                  <div className="h-64 bg-gray-100 rounded-lg"></div>
                  <div className="h-64 bg-gray-100 rounded-lg"></div>
                  <div className="h-64 bg-gray-100 rounded-lg hidden lg:block"></div>
                </div>
              ) : filteredBlueprints.length === 0 ? (
                <div className="bg-white p-12 rounded-lg border border-gray-200 text-center max-w-lg mx-auto space-y-4 shadow-sm">
                  <div className="w-12 h-12 bg-gray-100 text-gray-400 flex items-center justify-center rounded-full mx-auto">
                    <Search className="w-5 h-5" />
                  </div>
                  <h3 className="text-sm font-semibold text-gray-900">No matching blueprints</h3>
                  <p className="text-sm text-gray-500 leading-relaxed max-w-sm mx-auto">
                    Try adjusting your filters or search query to find more career playbooks.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
                  {filteredBlueprints.map(bp => {
                    const isPremiumUnlocked = purchasedBlueprintIds.includes(bp.id);
                    return (
                      <div key={bp.id} className="bg-white rounded-lg border border-gray-200 overflow-hidden flex flex-col justify-between hover:shadow-sm transition-shadow text-left">
                        <div className="p-6 space-y-4">
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 bg-white border border-gray-200 rounded-md flex items-center justify-center p-1.5 shrink-0">
                                <img src={bp.logo} alt="" className="w-full h-full object-contain" />
                              </div>
                              <div>
                                <h3 className="text-sm font-bold text-gray-900 leading-tight">
                                  {bp.role}
                                </h3>
                                <div className="flex items-center gap-1.5 mt-0.5">
                                  <p className="text-xs font-medium text-gray-500">{bp.company}</p>
                                  <VerifiedBadge size="xs" showTooltip={true} />
                                </div>
                              </div>
                            </div>
                            
                            <button 
                              onClick={() => toggleBookmark(bp.id)}
                              className="p-1 rounded text-gray-400 hover:bg-gray-50 hover:text-red-500 transition-colors"
                            >
                              <Bookmark className={`w-4 h-4 ${savedBlueprintIds.includes(bp.id) ? "fill-red-500 text-red-500" : ""}`} />
                            </button>
                          </div>

                          <div className="flex flex-wrap gap-2 pt-2">
                            {bp.career_track === "global_job placement" ? (
                              <>
                                <span className="bg-gray-100 text-gray-700 text-xs font-medium px-2 py-1 rounded flex items-center gap-1">
                                  <Map className="w-3 h-3" /> {bp.destination}
                                </span>
                                <span className="bg-gray-100 text-gray-700 text-xs font-medium px-2 py-1 rounded flex items-center gap-1 truncate max-w-[150px]" title={bp.visaType}>
                                  <ShieldCheck className="w-3 h-3" /> {bp.visaType}
                                </span>
                              </>
                            ) : (
                              <>
                                <span className="bg-gray-100 text-gray-700 text-xs font-medium px-2 py-1 rounded flex items-center gap-1">
                                  <Briefcase className="w-3 h-3" /> {bp.company}
                                </span>
                                <span className="bg-gray-100 text-gray-700 text-xs font-medium px-2 py-1 rounded flex items-center gap-1">
                                  <Clock className="w-3 h-3" /> {bp.work_mode === "onsite" ? "On-site" : bp.work_mode.charAt(0).toUpperCase() + bp.work_mode.slice(1)}
                                </span>
                              </>
                            )}
                          </div>

                          <p className="text-sm text-gray-600 line-clamp-2 leading-relaxed">{bp.description}</p>

                          <div className="bg-gray-50 p-3 rounded-md flex items-center justify-between border border-gray-100">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-medium text-gray-900 flex items-center gap-1">
                                <User className="w-3 h-3 text-gray-400" />
                                {bp.guide}
                                {bp.subscription_status === 'plus_subscriber' && <PlusBadge />}
                                <span className="text-[10px] text-gray-500 ml-1">{bp.guideMeta}</span>
                              </span>
                            </div>
                            <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1">
                              <Award className="w-3.5 h-3.5" />
                              {bp.successScore}% Success
                            </span>
                          </div>
                        </div>

                        {/* Interactive Unlock Panel */}
                        <div className="p-4 bg-gray-50 border-t border-gray-100 flex items-center justify-between gap-4">
                          <div className="text-left">
                             <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-0.5">Unlock Cost</p>
                             <span className="text-sm font-semibold text-gray-900">{bp.tokensCost} Tokens</span>
                          </div>

                          {isPremiumUnlocked ? (
                            <button 
                              onClick={() => setSelectedBlueprint(bp)}
                              className="bg-emerald-600 text-white px-4 py-2 rounded font-medium text-sm flex items-center gap-1.5 shadow-sm hover:bg-emerald-700 transition-colors"
                            >
                              <Check className="w-4 h-4" />
                              Preview
                            </button>
                          ) : (
                            <div className="flex items-center gap-2">
                              <button 
                                onClick={() => { setSelectedBlueprint(bp); setActiveTab("marketplace"); }}
                                className="bg-white border border-gray-200 text-gray-900 px-3 py-2 rounded font-medium text-sm hover:bg-gray-50 transition-colors shadow-sm"
                              >
                                Details
                              </button>
                              <button 
                                onClick={() => {
                                  setCheckoutBlueprint(bp);
                                  setIsCheckoutOpen(true);
                                }}
                                className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded font-semibold text-sm shadow-xs transition-colors cursor-pointer"
                              >
                                Unlock
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* =========================================
              VIEW III: BOOKMARKED / SAVED BLUEPRINTS
              ========================================= */}
          {activeTab === "saved" && (
            <div className="space-y-6">
              <div className="text-left space-y-1">
                <h2 className="text-xl font-semibold text-gray-900">Saved templates</h2>
                <p className="text-sm text-gray-500">Saved blueprints and CV frames for reference.</p>
              </div>

              {savedBlueprintIds.length === 0 ? (
                <div className="bg-white p-12 rounded-xl border border-gray-200 text-center max-w-lg mx-auto space-y-4">
                  <div className="w-12 h-12 bg-gray-50 text-gray-400 flex items-center justify-center rounded-full mx-auto">
                    <Bookmark className="w-5 h-5" />
                  </div>
                  <h3 className="text-sm font-semibold text-gray-900">No saved templates</h3>
                  <p className="text-sm text-gray-500 leading-relaxed max-w-md mx-auto">
                    Bookmark your targeted options in the marketplace to compare requirements and build your application strategy easily.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-[repeat(auto-fit,minmax(320px,1fr))] gap-4 sm:gap-6">
                  {blueprintCatalog
                    .filter(b => savedBlueprintIds.includes(b.id))
                    .map(bp => (
                      <div key={bp.id} className="bg-white p-6 rounded-xl border border-gray-200 flex flex-col justify-between text-left shadow-xs">
                        <div className="space-y-4">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <img src={bp.logo} alt="" className="w-7 h-7 object-contain" />
                              <h4 className="font-extrabold text-sm text-gray-900">{bp.role} at {bp.company}</h4>
                            </div>
                            <button 
                              onClick={() => toggleBookmark(bp.id)}
                              className="text-red-500 hover:text-red-700 text-xs font-medium text-gray-500 uppercase tracking-wide"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                          <p className="text-xs text-gray-900/65 leading-relaxed font-semibold">{bp.description}</p>
                        </div>

                        <div className="border-t border-gray-100 mt-6 pt-4 flex justify-between items-center bg-transparent">
                          <span className="text-xs font-medium text-gray-900 bg-emerald-50 px-2 py-0.5 rounded uppercase">{bp.visaType}</span>
                          <button 
                            onClick={() => { setSelectedBlueprint(bp); setActiveTab("marketplace"); }}
                            className="bg-gray-900 text-white px-4 py-2 rounded-xl text-xs font-medium text-xs text-gray-500 uppercase tracking-wide"
                          >
                            Explore Details
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}

          {/* =========================================
              VIEW IV: SCHEDULING & CONSULTATIONS
              ========================================= */}
          {activeTab === "consultations" && (
            <div className="space-y-6 text-left">
              <div className="space-y-1">
                <h2 className="text-xl font-bold tracking-tight text-gray-900">Consultations</h2>
                <p className="text-sm font-medium text-gray-500">Connect with verified insiders who successfully relocated.</p>
              </div>

              {/* Guide Profile options cards */}
              <div className="grid grid-cols-1 md:grid-cols-[repeat(auto-fit,minmax(320px,1fr))] gap-6">
                {blueprintCatalog.map(guide => (
                  <div key={guide.id} className="bg-white p-6 rounded-lg border border-gray-200 flex flex-col justify-between hover:shadow-sm transition-shadow">
                    <div className="space-y-5">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center text-sm font-bold text-gray-600 shrink-0 relative">
                          {guide.guide.split(' ').map(n => n[0]).join('')}
                          <span className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-emerald-500 border-2 border-white rounded-full" />
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-base font-bold text-gray-900">{guide.guide}</p>
                            <VerifiedBadge size="xs" showTooltip={true} />
                          </div>
                          <p className="text-xs font-medium text-gray-600 mt-0.5">{guide.guideTitle}</p>
                        </div>
                      </div>

                      <div className="bg-gray-50 p-4 rounded-md border border-gray-100 text-sm space-y-3 font-medium text-gray-700">
                        <div className="flex justify-between items-center text-xs font-semibold text-gray-500 border-b border-gray-200 pb-2">
                          <span>Verified Track</span>
                          <span className="text-emerald-700">Relocated successfully</span>
                        </div>
                        <p className="leading-relaxed">
                          Sponsorship pathway mapping from <span className="text-gray-900 font-bold">{guide.origin}</span> to <span className="text-gray-900 font-bold">{guide.destination}</span> via <span className="text-gray-900 font-bold">{guide.visaType}</span>.
                        </p>
                      </div>
                    </div>

                    <div className="border-t border-gray-100 mt-6 pt-5 flex items-center justify-between gap-4">
                      <div className="text-left font-mono">
                        <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-0.5">Session Cost</p>
                        <p className="text-sm font-semibold text-gray-900">30 Tokens</p>
                      </div>

                      <button 
                        onClick={() => openBookingForGuide(guide)}
                        className="bg-gray-900 hover:bg-gray-800 text-white px-5 py-2.5 rounded font-medium text-sm transition-colors shadow-sm shrink-0"
                      >
                        Reserve Session
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* =========================================
              VIEW V: WALLET & TOKEN TRANSACTIONS LEDGER
              ========================================= */}
          {activeTab === "wallet" && (
            <div className="space-y-6 text-left">
              <div className="space-y-1">
                <h2 className="text-xl font-bold tracking-tight text-gray-900">Wallet</h2>
                <p className="text-sm font-medium text-gray-500">Manage your token balance and purchase history.</p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                {/* Visual Premium Card */}
                <div className="bg-gray-900 text-white p-6 rounded-lg flex flex-col justify-between shadow-md lg:col-span-1">
                  <div className="space-y-4">
                    <span className="text-xs font-medium text-gray-400 bg-gray-800 px-2 py-1 rounded inline-block">
                      Secure Ledger Active
                    </span>
                    <div className="space-y-1 mt-6">
                      <p className="text-sm font-medium text-gray-400">Available Balance</p>
                      <h3 className="text-4xl font-bold">{tokenBalance}</h3>
                    </div>
                  </div>

                  <p className="text-xs font-medium text-gray-500 mt-12 border-t border-white/10 pt-4 flex items-center gap-1.5">
                    <WalletIcon className="w-3.5 h-3.5" /> {googleUser?.email || "Alex Mercer"}
                  </p>
                </div>

                {/* Direct Top-Up Packs list */}
                <div className="bg-white p-6 rounded-lg border border-gray-200 lg:col-span-2 space-y-4 shadow-sm">
                  <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2 border-b border-gray-100 pb-3">
                    <Plus className="w-4 h-4 text-gray-900" />
                    Purchase Tokens
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {Object.entries(pricingData.pricing_tiers).map(([key, tier]) => {
                      let tokens = 80;
                      if (key === "screening_session") tokens = 240;
                      if (key === "growth_bundle") tokens = 400;
                      const costStr = `$${(tier.price / 100).toFixed(2)}`;

                      return (
                        <div key={key} className="border border-gray-200 rounded-md p-4 flex flex-col justify-between bg-white hover:bg-gray-50 transition-colors shadow-sm cursor-pointer" onClick={() => {
                              setTokenBalance(b => b + tokens);
                              setTransactions(prev => [
                                { id: `TX-${Math.floor(1000 + Math.random() * 9000)}`, date: "Today", type: `${tier.name} Buy`, amount: `+${tokens} Tokens`, cost: costStr, status: "Completed" },
                                ...prev
                              ]);
                              triggerToast(`🟢 Successfully purchased ${tier.name} (${tokens} Tokens)!`);
                            }}>
                          <div className="space-y-1">
                            <div className="flex items-center justify-between">
                              <h4 className="text-[11px] font-bold text-gray-900 uppercase tracking-wider truncate mr-1" title={tier.name}>{tier.name}</h4>
                              <span className="text-[10px] font-bold text-emerald-600 font-mono bg-emerald-50 px-1.5 py-0.5 rounded whitespace-nowrap">+{tokens} 🪙</span>
                            </div>
                            <p className="text-[11px] font-medium text-gray-500 leading-relaxed mt-1.5">{tier.description}</p>
                          </div>
                          <button 
                            className="mt-6 w-full bg-white hover:bg-gray-900 hover:text-white text-gray-900 py-2 border border-gray-200 hover:border-gray-800 rounded font-semibold text-xs transition-colors text-center"
                          >
                            {costStr}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

              </div>

              {/* Transactions Ledger Log */}
              <div className="bg-white rounded-lg border border-gray-200 overflow-hidden text-left shadow-sm mt-6">
                <div className="px-6 py-4 border-b border-gray-100">
                  <h3 className="text-sm font-bold text-gray-900">Transaction History</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left whitespace-nowrap">
                    <thead>
                      <tr className="border-b border-gray-100">
                        <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider bg-gray-50/50">Transaction ID</th>
                        <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider bg-gray-50/50">Date</th>
                        <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider bg-gray-50/50">Description</th>
                        <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider bg-gray-50/50 text-right">Amount</th>
                        <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider bg-gray-50/50 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 text-sm text-gray-900">
                      {transactions.map((tx) => (
                        <tr key={tx.id} className="hover:bg-gray-50 transition-colors">
                          <td className="px-6 py-4 font-mono text-xs text-gray-500">{tx.id}</td>
                          <td className="px-6 py-4 font-medium">{tx.date}</td>
                          <td className="px-6 py-4">{tx.type} <span className="text-gray-400">({tx.cost})</span></td>
                          <td className="px-6 py-4 text-right font-medium">{tx.amount}</td>
                          <td className="px-6 py-4 text-right">
                            <span className="bg-emerald-50 text-emerald-700 font-medium text-xs px-2 py-1 rounded">
                              {tx.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

            </div>
          )}

          {/* =========================================
              VIEW VI: DYNAMIC RECRUITMENT PROGRESS TRACKER
              ========================================= */}
          {activeTab === "progress" && (
            <div className="space-y-6 text-left">
              <div className="space-y-1">
                <h2 className="text-xl font-bold tracking-tight text-gray-900">Career Progress</h2>
                <p className="text-sm font-medium text-gray-500">Track your milestones and job placement timeline.</p>
              </div>

              <div className="bg-white p-8 border border-gray-200 rounded-lg space-y-8 max-w-2xl shadow-sm">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-md bg-gray-100 flex items-center justify-center shrink-0">
                    <Map className="w-5 h-5 text-gray-500" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-gray-900">Estimated Job Placement Clearance</h3>
                    <p className="text-xs font-medium text-gray-500 mt-1">Destination: {initialFilters?.targetCountry || "United Kingdom"}</p>
                  </div>
                </div>

                {/* Timeline visual steps */}
                <div className="relative border-l-2 border-gray-100 pl-8 ml-4 space-y-8">
                  {[
                    { phase: "Phase 1: Profile Initialization", subtitle: "Complete seeker onboarding and career profile", state: "Completed" },
                    { phase: "Phase 2: Blueprint Acquisition", subtitle: "Acquire relevant job placement blueprints and CV templates", state: purchasedBlueprintIds.length > 0 ? "Completed" : "Action Required" },
                    { phase: "Phase 3: Insider Verification", subtitle: "Reserve a 45-min preparation consultation with a guide", state: transactions.some(t => t.type === "Vetting Booking") ? "Completed" : "Locked" },
                    { phase: "Phase 4: Active Sponsorship Request", subtitle: "Initiate official interview loops and documentation packet", state: "Locked" }
                  ].map((p, idx) => (
                    <div key={idx} className="relative">
                      {/* Timeline point indicator */}
                      <span className={`absolute left-[-41px] top-0 w-6 h-6 rounded-full border-2 flex items-center justify-center text-[10px] font-bold ${
                        p.state === "Completed" ? "bg-emerald-500 border-emerald-500 text-white" : p.state === "Action Required" ? "bg-white border-amber-500 text-amber-500" : "bg-white border-gray-300 text-gray-400"
                      }`}>
                        {idx + 1}
                     </span>
                      
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-3">
                          <h4 className="text-sm font-bold text-gray-900">{p.phase}</h4>
                          <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${
                            p.state === "Completed" ? "bg-emerald-50 text-emerald-700" : p.state === "Action Required" ? "bg-amber-50 text-amber-700" : "bg-gray-100 text-gray-500"
                          }`}>
                            {p.state}
                          </span>
                        </div>
                        <p className="text-xs font-medium text-gray-500">{p.subtitle}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* =========================================
              VIEW VII: SYSTEM PREFERENCES & SETTINGS
              ========================================= */}
          {activeTab === "settings" && (
            <div className="space-y-6 text-left">
              <div className="space-y-1">
                <h2 className="text-xl font-bold tracking-tight text-gray-900">Settings</h2>
                <p className="text-sm font-medium text-gray-500">Manage your integrations and account security.</p>
              </div>

              <div className="bg-white p-8 border border-gray-200 rounded-lg space-y-8 max-w-xl shadow-sm">
                <div className="space-y-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 border-b border-gray-100 pb-2">Active Integrations</h3>
                  
                  {/* Google Calendar Linker */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 border border-gray-200 rounded-md bg-white hover:bg-gray-50 transition-colors">
                    <div>
                      <h4 className="text-sm font-bold text-gray-900">Google Calendar</h4>
                      <p className="text-xs font-medium text-gray-500 mt-1">Sync your schedule for consultation bookings</p>
                    </div>

                    {googleToken ? (
                      <span className="bg-emerald-50 text-emerald-700 text-xs font-bold px-3 py-1.5 rounded shrink-0 text-center">Connected</span>
                    ) : (
                      <button 
                        onClick={handleGoogleSignIn}
                        className="bg-white border border-gray-300 hover:bg-gray-50 hover:text-gray-900 text-gray-700 text-xs font-bold py-1.5 px-4 rounded transition-colors shrink-0"
                      >
                        Connect
                      </button>
                    )}
                  </div>

                  {/* Google Drive Linker */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 border border-gray-200 rounded-md bg-white hover:bg-gray-50 transition-colors">
                    <div>
                      <h4 className="text-sm font-bold text-gray-900">Google Drive</h4>
                      <p className="text-xs font-medium text-gray-500 mt-1">Export transaction receipts and blueprints</p>
                    </div>

                    {googleDriveToken ? (
                      <span className="bg-emerald-50 text-emerald-700 text-xs font-bold px-3 py-1.5 rounded shrink-0 text-center">Connected</span>
                    ) : (
                      <button 
                        onClick={handleGoogleDriveSignIn}
                        className="bg-white border border-gray-300 hover:bg-gray-50 hover:text-gray-900 text-gray-700 text-xs font-bold py-1.5 px-4 rounded transition-colors shrink-0"
                      >
                        Connect
                      </button>
                    )}
                  </div>

                  {/* Google Gmail Linker */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 border border-gray-200 rounded-md bg-white hover:bg-gray-50 transition-colors">
                    <div>
                      <h4 className="text-sm font-bold text-gray-900">Gmail</h4>
                      <p className="text-xs font-medium text-gray-500 mt-1">Send booking confirmations and status updates</p>
                    </div>

                    {googleGmailToken ? (
                      <span className="bg-emerald-50 text-emerald-700 text-xs font-bold px-3 py-1.5 rounded shrink-0 text-center">Connected</span>
                    ) : (
                      <button 
                        onClick={handleGoogleGmailSignIn}
                        className="bg-white border border-gray-300 hover:bg-gray-50 hover:text-gray-900 text-gray-700 text-xs font-bold py-1.5 px-4 rounded transition-colors shrink-0"
                      >
                        Connect
                      </button>
                    )}
                  </div>
                </div>

                {/* Google Meet Manager Control Panel */}
                <div className="pt-4 border-t border-gray-100">
                  <GoogleMeetManager 
                    onMeetTokenUpdate={setGoogleMeetToken}
                    autoAttachToCalendar={autoMeetLink}
                    onToggleAutoAttach={setAutoMeetLink}
                  />
                </div>

                <div className="space-y-3 pt-6 border-t border-gray-100">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">Security Warning</h3>
                  <div className="p-4 bg-amber-50 border border-amber-200 text-xs text-amber-900 rounded-md font-medium leading-relaxed">
                    Connecting third-party apps provides HIDI temporary access to related service data. Disconnect anytime from your Google account settings.
                  </div>
                </div>
              </div>

              <div className="bg-white p-8 border border-gray-200 rounded-lg shadow-sm max-w-xl">
                <AccountSettings userProfile={userProfile} />
              </div>
            </div>
          )}

        </div>
      </div>

      {/* =========================================
          MODAL A: BLUEPRINT DETAILS PREVIEW DIALOG
          ========================================= */}
      <AnimatePresence>
        {selectedBlueprint && (
          <BlueprintPreview
            blueprint={selectedBlueprint}
            isUnlocked={purchasedBlueprintIds.includes(selectedBlueprint.id)}
            onClose={() => setSelectedBlueprint(null)}
            onUnlock={() => {
              setCheckoutBlueprint(selectedBlueprint);
              setIsCheckoutOpen(true);
            }}
            isBookmarked={savedBlueprintIds.includes(selectedBlueprint.id)}
            onToggleBookmark={() => toggleBookmark(selectedBlueprint.id)}
          />
        )}
      </AnimatePresence>

      {/* =========================================
          MODAL B: SEEKER BOOKING INPUT MODAL
          ========================================= */}
      <AnimatePresence>
        {showBookingModal && selectedGuideItem && (
          <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-xs flex items-center justify-center z-[110] p-4">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-2xl border border-gray-200 w-full max-w-lg shadow-lg overflow-hidden flex flex-col max-h-[95vh]"
            >
              <div className="bg-gray-900 text-white p-6 sm:p-8 shrink-0 flex items-center justify-between text-left">
                <div className="space-y-1">
                  <span className="text-xs font-semibold text-gray-600 bg-gray-100/10 px-2.5 py-1 rounded-full  border border-gray-200/20 w-fit block">
                    Vetting preparation stream
                  </span>
                  <h3 className="text-base sm:text-lg font-medium text-sm text-gray-900">Book Seeker consultation</h3>
                </div>
                <button onClick={() => setShowBookingModal(false)} className="p-2 hover:bg-white/10 rounded-xl text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleBookingSubmit} className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-6 text-left">
                <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-gray-900/15 text-gray-900 rounded-full flex items-center justify-center text-xs font-semibold">
                    {selectedGuideItem.guide.split(' ').map(n => n[0]).join('')}
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold text-gray-900">{selectedGuideItem.guide}</h4>
                    <p className="text-xs font-medium text-gray-400">{selectedGuideItem.guideTitle}</p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[9.5px] font-medium text-sm text-gray-900/50">Start Subject title</label>
                  <input 
                    type="text" 
                    value={bookingSummary}
                    onChange={(e) => setBookingSummary(e.target.value)}
                    required
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-xs font-medium text-gray-900 outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[9.5px] font-medium text-sm text-gray-900/50">Date</label>
                    <input 
                      type="date" 
                      value={bookingDate}
                      onChange={(e) => setBookingDate(e.target.value)}
                      required
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-xs font-semibold text-gray-900 outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[9.5px] font-medium text-sm text-gray-900/50">Select time</label>
                    <input 
                      type="time" 
                      value={bookingTime}
                      onChange={(e) => setBookingTime(e.target.value)}
                      required
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-xs font-semibold text-gray-900 outline-none"
                    />
                  </div>
                </div>

                {/* Integrations panel mapping */}
                <div className="bg-gray-50 p-4.5 rounded-2xl border border-gray-100 flex flex-col gap-3.5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-gray-500 text-gray-900 tracking-normal">Connect Integrations</p>
                    <span className="text-xs font-medium text-xs text-gray-500 uppercase tracking-wide text-gray-900">Workspace Ready</span>
                  </div>

                  {googleToken ? (
                    <div className="flex items-center gap-3 text-xs font-medium text-gray-900/75">
                      <span className="text-xs">📅</span>
                      <p>Synced with Google Calendar ({googleUser?.email})</p>
                    </div>
                  ) : (
                    <button 
                      type="button" 
                      onClick={handleGoogleSignIn} 
                      className="w-full bg-white border border-gray-200 py-2 rounded-xl text-sm font-medium text-gray-900 text-center"
                    >
                      Connect Google Calendar
                    </button>
                  )}
                </div>

                <button 
                  type="submit"
                  className="w-full bg-gray-900 hover:bg-[#035443] text-white py-4 rounded-xl font-semibold text-xs  shadow-md text-center transition-all cursor-pointerUnified"
                >
                  Reserve booking consultation hold
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* =========================================
          MODAL C: LIVE MUTATION CALENDAR HOLD CONFIRMATION
          ========================================= */}
      <AnimatePresence>
        {showConfirmBooking && selectedGuideItem && (
          <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-xs flex items-center justify-center z-[130] p-4">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-xl border border-gray-200 w-full max-w-md shadow-lg p-6 sm:p-8 space-y-6 text-center"
            >
              <div className="w-16 h-16 rounded-full bg-amber-500/10 text-amber-600 flex items-center justify-center text-2xl mx-auto">
                ⚠️
              </div>

              <div className="space-y-2">
                <h3 className="text-base sm:text-lg font-semibold text-gray-900 ">Confirm Booking Reservation?</h3>
                <p className="text-xs font-semibold text-gray-500 leading-relaxed">
                  You are locking a 45-M consultation prep call with <span className="font-extrabold text-gray-900">{selectedGuideItem.guide}</span> on <span className="font-extrabold text-gray-900">{bookingDate}</span> at <span className="font-extrabold text-gray-900">{bookingTime}</span>.
                </p>
                <p className="text-xs font-medium text-emerald-600 bg-emerald-50 p-2.5 rounded-xl border border-emerald-100 ">
                  Holds require 30 tokens which will deduct upon confirmation.
                </p>
              </div>

              <div className="flex gap-4">
                <button 
                  type="button"
                  onClick={() => setShowConfirmBooking(false)}
                  className="flex-1 bg-white border border-gray-200 hover:bg-gray-50 py-3.5 rounded-2xl font-semibold text-xs  text-gray-900/75"
                >
                  Cancel
                </button>
                <button 
                  type="button"
                  onClick={confirmBookingAndAddToCalendar}
                  className="flex-1 bg-gray-900 hover:bg-[#035443] text-white py-3.5 rounded-2xl font-semibold text-xs "
                >
                  Confirm Slot Hold
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <CheckoutModal
        isOpen={isCheckoutOpen}
        onClose={() => {
          setIsCheckoutOpen(false);
          setCheckoutBlueprint(null);
        }}
        blueprint={checkoutBlueprint ? {
          id: checkoutBlueprint.id,
          title: `${checkoutBlueprint.role} Blueprint`,
          guide: checkoutBlueprint.guide,
          tokensCost: checkoutBlueprint.tokensCost,
          company: checkoutBlueprint.company,
          earnerId: (checkoutBlueprint as any).earnerId || checkoutBlueprint.guide,
          priceUsd: pricingData.pricing_tiers.blueprint_unlock.price / 100,
        } : null}
        onPaymentSuccess={(blueprintId) => {
          handlePurchaseBlueprint(blueprintId, checkoutBlueprint?.tokensCost || 0, true);
        }}
      />
    </div>
  );
}
