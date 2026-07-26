import { 
  Menu, BarChart3, Users, Edit3, DollarSign, Calendar, 
  ExternalLink, Copy, CheckCircle2, ChevronRight, Settings,
  Clock, Share2, Plus, FileText, Star, X, Check, ArrowUpRight,
  AlertCircle, ShieldCheck, Trash2, Search, Filter, ShieldAlert,
  SlidersHorizontal, CheckSquare, Sparkles, RefreshCw, Send, Terminal,
  TrendingUp, Wallet, Award, ArrowRight, HardDrive, FolderUp, Cloud, Mail
} from "lucide-react";
import { useState, FormEvent, useMemo, useEffect } from "react";

// --- PADDLE TYPES ---
declare global {
  interface Window {
    Paddle?: any;
  }
}
import { motion, AnimatePresence } from "motion/react";
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer 
} from "recharts";
import { 
  signInWithGoogleCalendar, 
  signOutGoogleCalendar, 
  fetchUpcomingCalendarEvents, 
  createCalendarEvent, 
  getGoogleAccessToken,
  CalendarEvent 
} from "../../lib/googleCalendar";
import { 
  signInWithGoogleDrive, 
  signOutGoogleDrive, 
  fetchDriveFiles, 
  saveFileToDrive, 
  getGoogleDriveToken, 
  setGoogleDriveToken, 
  DriveFile 
} from "../../lib/googleDrive";
import {
  signInWithGmail,
  signOutGmail,
  fetchRecentEmails,
  sendGmailMessage,
  getGmailToken,
  GmailMessage
} from "../../lib/googleGmail";
import { 
  getGoogleMeetToken, 
  createGoogleMeetSpace 
} from "../../lib/googleMeet";
import { GoogleMeetManager } from "./GoogleMeetManager";
import { auth, onAuthStateChanged, User } from "../../lib/firebaseClient";
import { VerifiedBadge, FileUpload } from "../ui/Library";
import { ProfileView } from "./ProfileView";
import { WaitlistManager } from "./WaitlistManager";
import { AccountSettings } from "./AccountSettings";
import { getApiUrl } from "../../lib/api-config";
import { useChartContainerReady } from "../../hooks/useChartContainerReady";
import { uploadUserFile } from "../../lib/storage";
import { isAdminEmail } from "../../lib/admin";
import {
  uploadBlueprint,
  fetchBlueprintsByGuide,
  submitVerificationRequest,
  fetchMyVerificationRequest,
  reviewVerificationRequest,
  subscribeEngagementsByRole,
  subscribeSalesByEarner,
  recordEngagement,
  SaleEvent,
  VettedStatus,
} from "../../lib/db-service";

interface WorkspaceProps {
  onMenuClick: () => void;
  initialData?: any;
  userProfile?: any;
  onUpdateProfile?: (data: any) => void;
  activeTab?: string;
  setActiveTab?: (tab: string) => void;
}

interface SeekerTrack {
  id: string;
  name: string;
  origin: string;
  destination: string;
  bookingType: string;
  accomplishment: "CV Passed Screener" | "Interview Match" | "Processing Initial Application";
  reviewScore: number;
  reviewText: string;
  dateString: string;
}

interface BlueprintAsset {
  id: string;
  name: string;
  downloads: number;
  quality: "Verified" | "Elite Match" | "In Review";
  category: string;
  documentUrl?: string;
}

interface TransactionLog {
  id: string;
  desc: string;
  amount: number;
  type: "credit" | "payout";
  date: string;
}

export function EarnerWorkspace({ 
  onMenuClick, 
  initialData, 
  userProfile,
  onUpdateProfile,
  activeTab = "earnings", 
  setActiveTab 
}: WorkspaceProps) {
  const isPlusSubscriber = userProfile?.subscription_status === 'plus_subscriber';
  const charLimit = isPlusSubscriber ? 5000 : 280;
  const maxVideoBytes = isPlusSubscriber ? 1073741824 : 52428800; // 1GB or 50MB
  const videoLimitLabel = isPlusSubscriber ? "1GB Max" : "50MB Max";

  // --- LIVE BILLING UPGRADE (Stripe/Paddle hosted checkout) ---
  const handleUpgrade = async () => {
    triggerToast("🟢 Opening HIDI Plus checkout...");
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) {
        triggerToast("❌ Sign in required to upgrade.");
        return;
      }
      const preferredProvider = (import.meta as any).env?.VITE_PAYMENT_PROVIDER || 'stripe';
      const res = await fetch(getApiUrl('/api/billing/checkout'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          provider: preferredProvider,
          blueprintId: 'hidi_plus',
          blueprintTitle: 'HIDI Plus Subscription',
          amount: 29,
          currency: 'USD',
          productType: 'plus',
          earnerId: auth.currentUser?.uid || '',
          successUrl: `${window.location.origin}/dashboard?purchase=success&product=hidi_plus`,
          cancelUrl: `${window.location.origin}/dashboard?purchase=cancelled`,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        triggerToast(data?.error || "❌ Checkout unavailable. Try again shortly.");
        return;
      }
      if (data.mode === 'live' && data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }
      triggerToast("❌ Live checkout is required. Payment provider is not ready.");
    } catch (e) {
      console.error(e);
      triggerToast("❌ Failed to start upgrade checkout");
    }
  };

  // After Stripe redirects back, confirm session so Plus unlocks even if webhook was delayed (Render cold start).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("purchase") !== "success") return;
    const sessionId = params.get("session_id");
    if (!sessionId) return;

    let cancelled = false;
    (async () => {
      try {
        const token = await auth.currentUser?.getIdToken();
        if (!token || cancelled) return;
        const res = await fetch(getApiUrl("/api/billing/confirm-session"), {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ sessionId }),
        });
        const data = await res.json().catch(() => ({}));
        if (!cancelled && res.ok) {
          triggerToast("🔓 HIDI Plus activated — refreshing access.");
          if (onUpdateProfile && data.productType === "plus") {
            onUpdateProfile({ subscription_status: "plus_subscriber" });
          }
        } else if (!cancelled && data?.error) {
          console.warn("Plus session confirm:", data.error);
        }
      } catch (err) {
        console.warn("Plus session confirm failed:", err);
      } finally {
        window.history.replaceState({}, "", window.location.pathname);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const [bioText, setBioText] = useState("Successfully managed job placement from Lagos, Nigeria to London, UK under standard Tech Nation Tier 1 Global Talent Visa routing.");
  
  // --- STATE MANAGEMENT ---
  const [seekerList, setSeekerList] = useState<SeekerTrack[]>([]);

  // --- GOOGLE CALENDAR ACTIONS & STATE ---
  const [googleUser, setGoogleUser] = useState<User | null>(auth.currentUser);
  const [googleToken, setGoogleToken] = useState<string | null>(getGoogleAccessToken());
  const [googleMeetToken, setGoogleMeetToken] = useState<string | null>(getGoogleMeetToken());
  const [autoMeetLink, setAutoMeetLink] = useState<boolean>(true);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([]);
  const [isLoadingEvents, setIsLoadingEvents] = useState(false);
  const [showConfirmSchedule, setShowConfirmSchedule] = useState(false);
  
  // Schedule Form states
  const [scheduleSummary, setScheduleSummary] = useState("Vetting Prep Consultation - HIDI");
  const [scheduleDesc, setScheduleDesc] = useState("Mock preparation, documentation vetting, and resume critique for target global hiring tracks.");
  const [scheduleDate, setScheduleDate] = useState("");
  const [scheduleStartTime, setScheduleStartTime] = useState("14:00");
  const [scheduleEndTime, setScheduleEndTime] = useState("15:00");
  const [scheduleAttendee, setScheduleAttendee] = useState("");

  const loadEvents = async (token: string) => {
    setIsLoadingEvents(true);
    try {
      const events = await fetchUpcomingCalendarEvents(token, 8);
      setCalendarEvents(events);
    } catch (err) {
      console.error("Failed to load Google Calendar events:", err);
      triggerToast("⚠️ Access expired. Please connect Google Calendar again.");
      setGoogleToken(null);
    } finally {
      setIsLoadingEvents(false);
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      const res = await signInWithGoogleCalendar();
      if (res) {
        setGoogleUser(res.user);
        setGoogleToken(res.accessToken);
        triggerToast("🟢 Google Calendar sync established successfully!");
        loadEvents(res.accessToken);
      }
    } catch (error: any) {
      console.warn("Google Calendar authentication notice:", error?.message || error);
      triggerToast(error?.message || "❌ Google Authentication rejected.");
    }
  };

  const handleGoogleSignOut = async () => {
    await signOutGoogleCalendar();
    setGoogleUser(null);
    setGoogleToken(null);
    setCalendarEvents([]);
    triggerToast("🔒 Connected Google Calendar disconnected.");
  };

  const requestCreateEventConfirmation = (e: FormEvent) => {
    e.preventDefault();
    if (!googleToken) {
      triggerToast("⚠️ Please connect Google Calendar first!");
      return;
    }
    if (!scheduleDate || !scheduleStartTime || !scheduleEndTime) {
      triggerToast("⚠️ Date, Start time, and End time are required!");
      return;
    }
    setShowConfirmSchedule(true);
  };
  
  const handleConfirmedCreateEvent = async () => {
    setShowConfirmSchedule(false);
    if (!googleToken) return;
    
    try {
      const startIso = `${scheduleDate}T${scheduleStartTime}:00`;
      const endIso = `${scheduleDate}T${scheduleEndTime}:00`;
      
      let updatedDesc = scheduleDesc;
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

      const newEvent = await createCalendarEvent(googleToken, {
        summary: scheduleSummary,
        description: updatedDesc,
        location: computedLocation,
        startTime: new Date(startIso).toISOString(),
        endTime: new Date(endIso).toISOString(),
        attendeeEmail: scheduleAttendee || undefined
      });
      
      triggerToast(`📅 Appointment created on your real Google Calendar!`);
      
      if (scheduleAttendee) {
        const attendeeName = scheduleAttendee.split('@')[0];
        const newSeeker: SeekerTrack = {
          id: `S-${Date.now().toString().slice(-3)}`,
          name: attendeeName.charAt(0).toUpperCase() + attendeeName.slice(1),
          origin: "Google Invite",
          destination: "Verified Event Sync",
          bookingType: scheduleSummary,
          accomplishment: "CV Passed Screener",
          reviewScore: 5,
          reviewText: "Mentoring session dynamically synced with Expert's real Google Calendar.",
          dateString: "Today"
        };
        setSeekerList(prev => [newSeeker, ...prev]);
        
        // Add transaction ledger log
        setLedgerLogs(prev => [
          {
            id: `TX-${Date.now().toString().slice(-3)}`,
            desc: `Google Calendar matching consultation: ${attendeeName}`,
            amount: 150.00,
            type: "credit",
            date: "Today"
          },
          ...prev
        ]);
        setEarningsBalance(prev => prev + 150.00);
      }
      
      loadEvents(googleToken);
      setScheduleDate("");
      setScheduleAttendee("");
    } catch (err: any) {
      console.error(err);
      triggerToast(`❌ Write rejected: ${err.message || err}`);
    }
  };

  // --- GOOGLE DRIVE ACTIONS & STATE FOR EARNER ---
  const [googleDriveToken, setGoogleDriveTokenState] = useState<string | null>(getGoogleDriveToken());
  const [driveFiles, setDriveFiles] = useState<DriveFile[]>([]);
  const [isLoadingDrive, setIsLoadingDrive] = useState(false);
  const [isExportingBlueprintId, setIsExportingBlueprintId] = useState<string | null>(null);

  const loadDriveFiles = async (token: string) => {
    setIsLoadingDrive(true);
    try {
      const files = await fetchDriveFiles(token, 10);
      setDriveFiles(files);
    } catch (err: any) {
      console.error("Failed to fetch Google Drive files:", err);
      triggerToast("⚠️ Google Drive sync issues. Please connect again.");
      setGoogleDriveTokenState(null);
    } finally {
      setIsLoadingDrive(false);
    }
  };

  const handleGoogleDriveSignIn = async () => {
    try {
      const res = await signInWithGoogleDrive();
      if (res) {
        setGoogleDriveTokenState(res.accessToken);
        triggerToast("🟢 Google Drive storage connected safely!");
        loadDriveFiles(res.accessToken);
      }
    } catch (error: any) {
      console.warn("Google Drive authentication notice:", error?.message || error);
      triggerToast(error?.message || "❌ Google Drive connection rejected.");
    }
  };

  const handleGoogleDriveSignOut = () => {
    signOutGoogleDrive();
    setGoogleDriveTokenState(null);
    setDriveFiles([]);
    triggerToast("🔒 Google Drive storage disconnected.");
  };

  // --- GOOGLE GMAIL ACTIONS & STATE FOR EARNER ---
  const [googleGmailToken, setGoogleGmailTokenState] = useState<string | null>(getGmailToken());
  const [gmailEmails, setGmailEmails] = useState<GmailMessage[]>([]);
  const [isLoadingEmails, setIsLoadingEmails] = useState(false);
  const [selectedEmail, setSelectedEmail] = useState<GmailMessage | null>(null);
  
  // Quick Reply composition states
  const [replyMessageText, setReplyMessageText] = useState("");
  const [isSendingReply, setIsSendingReply] = useState(false);

  // New Email Composition states
  const [showComposeModal, setShowComposeModal] = useState(false);
  const [composeTo, setComposeTo] = useState("");
  const [composeSubject, setComposeSubject] = useState("");
  const [composeBody, setComposeBody] = useState("");
  const [isSendingCompose, setIsSendingCompose] = useState(false);

  const loadEmails = async (token: string) => {
    setIsLoadingEmails(true);
    try {
      const messages = await fetchRecentEmails(token, 8);
      setGmailEmails(messages);
    } catch (err) {
      console.error("Failed to load Gmail messages:", err);
      triggerToast("⚠️ Gmail feed error. Access token may need refreshing.");
      setGoogleGmailTokenState(null);
    } finally {
      setIsLoadingEmails(false);
    }
  };

  const handleGoogleGmailSignIn = async () => {
    try {
      const res = await signInWithGmail();
      if (res) {
        setGoogleGmailTokenState(res.accessToken);
        triggerToast("🟢 Google Gmail correspondence feed synced successfully!");
        loadEmails(res.accessToken);
      }
    } catch (error: any) {
      console.warn("Google Gmail authentication notice:", error?.message || error);
      triggerToast(error?.message || "❌ Google Gmail authentication failed.");
    }
  };

  const handleGoogleGmailSignOut = () => {
    signOutGmail();
    setGoogleGmailTokenState(null);
    setGmailEmails([]);
    setSelectedEmail(null);
    triggerToast("🔒 Google Gmail mail feed disconnected.");
  };

  const handleSendGmailReply = async () => {
    if (!googleGmailToken || !selectedEmail) return;
    if (!replyMessageText.trim()) {
      triggerToast("⚠️ Reply body cannot be empty!");
      return;
    }

    setIsSendingReply(true);
    try {
      const replySubject = selectedEmail.subject.toLowerCase().startsWith("re:") 
        ? selectedEmail.subject 
        : `Re: ${selectedEmail.subject}`;
        
      // Extract clean email address from sender format like "Name <email@domain.com>"
      let targetEmail = selectedEmail.sender;
      const bracketMatch = targetEmail.match(/<([^>]+)>/);
      if (bracketMatch && bracketMatch[1]) {
        targetEmail = bracketMatch[1];
      }

      const htmlContent = `
        <div style="font-family: sans-serif; font-size: 14px; color: #0b2530; max-width: 600px; line-height: 1.6;">
          <p>${replyMessageText.replace(/\n/g, "<br/>")}</p>
          <hr style="border: none; border-top: 1px solid #E2E8F0; margin: 20px 0;"/>
          <p style="font-size: 12px; color: #718096; font-style: italic;">In response to correspondence: "${selectedEmail.subject}" from ${selectedEmail.sender} on HIDI Professional Network.</p>
        </div>
      `;

      await sendGmailMessage(googleGmailToken, targetEmail, replySubject, htmlContent);
      triggerToast(`📨 Reply dispatched successfully to ${targetEmail}!`);
      setReplyMessageText("");
      setSelectedEmail(null);
      // Wait slightly and refresh inbox
      setTimeout(() => loadEmails(googleGmailToken), 1500);
    } catch (error: any) {
      console.error(error);
      triggerToast(`❌ Failed to send reply: ${error.message || error}`);
    } finally {
      setIsSendingReply(false);
    }
  };

  const handleSendNewGmailCompose = async (e: FormEvent) => {
    e.preventDefault();
    if (!googleGmailToken) return;
    if (!composeTo.trim() || !composeSubject.trim() || !composeBody.trim()) {
      triggerToast("⚠️ To, Subject, and Body are required fields!");
      return;
    }

    setIsSendingCompose(true);
    try {
      const htmlContent = `
        <div style="font-family: sans-serif; font-size: 14px; color: #0b2530; max-width: 600px; line-height: 1.6;">
          <p>${composeBody.replace(/\n/g, "<br/>")}</p>
          <hr style="border: none; border-top: 1px solid #E2E8F0; margin: 20px 0;"/>
          <p style="font-size: 11px; color: #718096;">Dispatched via HIDI Google Professional workspace integration tool.</p>
        </div>
      `;

      await sendGmailMessage(googleGmailToken, composeTo, composeSubject, htmlContent);
      triggerToast(`📨 Email dispatched successfully to ${composeTo}!`);
      setComposeTo("");
      setComposeSubject("");
      setComposeBody("");
      setShowComposeModal(false);
      // Refresh inbox
      setTimeout(() => loadEmails(googleGmailToken), 1500);
    } catch (error: any) {
      console.error(error);
      triggerToast(`❌ Compose failed to route: ${error.message || error}`);
    } finally {
      setIsSendingCompose(false);
    }
  };

  const handleImportFileAsBlueprint = (file: DriveFile) => {
    const cleanName = file.name.replace(/\.[^/.]+$/, ""); // Strip file extension
    const newId = `B-0${blueprintList.length + 1}`;
    const newBlueprint: BlueprintAsset = {
      id: newId,
      name: cleanName,
      downloads: 0,
      quality: "Verified",
      category: "Accounting"
    };
    setBlueprintList([newBlueprint, ...blueprintList]);
    triggerToast(`📥 Imported "${file.name}" from Google Drive as a HIDI Career Blueprint!`);
  };

  const handleBackupBlueprintToDrive = async (blueprint: BlueprintAsset) => {
    if (!googleDriveToken) {
      triggerToast("⚠️ Connect Google Drive first in the Workspace Cloud Vault below!");
      return;
    }

    setIsExportingBlueprintId(blueprint.id);
    try {
      const formattedContent = `HIDI VERIFIED CAREER BLUEPRINT\n\n` +
        `Asset ID: ${blueprint.id}\n` +
        `Blueprint Title: ${blueprint.name}\n` +
        `Category Segment: ${blueprint.category}\n` +
        `Quality Level: ${blueprint.quality}\n` +
        `Total Downloads: ${blueprint.downloads}\n\n` +
        `----------------------------------------\n` +
        `Exported/Synced on: ${new Date().toLocaleDateString()}\n` +
        `HIDI Global Career Consultation Network\n` +
        `----------------------------------------\n\n` +
        `This digital blueprint certifies the holder is using an approved high-performance resume structure modeled after real executive placements. Keep this template stored in your personal Google Drive for easy access.`;

      await saveFileToDrive(googleDriveToken, `HIDI_Blueprint_${blueprint.id}.txt`, formattedContent);
      triggerToast(`💾 Saved and synchronized "${blueprint.name}" to Google Drive!`);
    } catch (error: any) {
      console.error(error);
      triggerToast(`❌ Google Drive transaction failed: ${error.message || error}`);
    } finally {
      setIsExportingBlueprintId(null);
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setGoogleUser(user);
      const activeToken = getGoogleAccessToken();
      setGoogleToken(activeToken);
      if (user && activeToken) {
        loadEvents(activeToken);
      }
      
      const activeDriveToken = getGoogleDriveToken();
      setGoogleDriveTokenState(activeDriveToken);
      if (user && activeDriveToken) {
        loadDriveFiles(activeDriveToken);
      }

      const activeGmailToken = getGmailToken();
      setGoogleGmailTokenState(activeGmailToken);
      if (user && activeGmailToken) {
        loadEmails(activeGmailToken);
      }

      setGoogleMeetToken(getGoogleMeetToken());
    });
    
    const existingToken = getGoogleAccessToken();
    if (existingToken) {
      setGoogleToken(existingToken);
      loadEvents(existingToken);
    }

    const existingDriveToken = getGoogleDriveToken();
    if (existingDriveToken) {
      setGoogleDriveTokenState(existingDriveToken);
      loadDriveFiles(existingDriveToken);
    }

    const existingGmailToken = getGmailToken();
    if (existingGmailToken) {
      setGoogleGmailTokenState(existingGmailToken);
      loadEmails(existingGmailToken);
    }

    setGoogleMeetToken(getGoogleMeetToken());
    
    return () => unsubscribe();
  }, []);

  const [blueprintList, setBlueprintList] = useState<BlueprintAsset[]>([]);
  const [newBlueprintFile, setNewBlueprintFile] = useState<File | null>(null);
  const [isPublishingBlueprint, setIsPublishingBlueprint] = useState(false);
  const [vettingProofFile, setVettingProofFile] = useState<File | null>(null);
  const [activeVerificationId, setActiveVerificationId] = useState<string | null>(null);
  const isAdminUser = isAdminEmail(userProfile?.email || auth.currentUser?.email);

  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;

    fetchBlueprintsByGuide(uid)
      .then((rows) => {
        setBlueprintList(
          rows.map((b) => ({
            id: b.blueprint_id,
            name: b.role_title,
            downloads: b.downloads || 0,
            quality: (b.quality as BlueprintAsset["quality"]) || "Verified",
            category: b.category || "General",
            documentUrl: b.blueprint_document_url,
          }))
        );
      })
      .catch((err) => console.warn("Failed to load earner blueprints:", err));

    fetchMyVerificationRequest(uid)
      .then((req) => {
        if (!req) return;
        setActiveVerificationId(req.id);
        setVettedStatus(req.status === "approved" ? "approved" : req.status === "rejected" ? "rejected" : "pending");
        setVettingTrack(req.track || "Tech Nation Visa Guide");
        setVettingProofName(req.proof_name || "");
        setVettingNotes(req.notes || "");
      })
      .catch(() => {});
  }, [auth.currentUser?.uid]);

  // Live booking + sale listeners
  useEffect(() => {
    const uid = googleUser?.uid || auth.currentUser?.uid;
    if (!uid) return;
    let lastSaleId: string | null = null;
    let lastBookingId: string | null = null;

    const unsubEngagements = subscribeEngagementsByRole(uid, "earner", (rows) => {
      const mapped: SeekerTrack[] = rows.map((e) => ({
        id: e.engagement_id,
        name: e.seeker_name || "Seeker",
        origin: e.origin || "—",
        destination: e.destination || "—",
        bookingType: e.booking_type || "1-on-1 Session",
        accomplishment:
          e.milestone_status === "interview_secured"
            ? "Interview Match"
            : e.milestone_status === "cv_passed_screener"
            ? "CV Passed Screener"
            : "Processing Initial Application",
        reviewScore: e.review_stars || 5,
        reviewText: e.review_text_feedback || "Live booking from realtime listener.",
        dateString: new Date(e.created_at).toLocaleDateString(),
      }));
      setSeekerList(mapped);

      const newest = rows[0];
      if (newest && newest.engagement_id !== lastBookingId) {
        lastBookingId = newest.engagement_id;
        const timestamp = new Date(newest.created_at).toLocaleTimeString();
        setWebhookLogs((prev) => {
          const line = `[Live ${timestamp}] Booking: ${newest.seeker_name || "Seeker"} — ${newest.booking_type}`;
          return [line, ...prev].slice(0, 40);
        });
        setToastMessage(`🔔 New booking: ${newest.seeker_name || "Seeker"}`);
        setTimeout(() => setToastMessage(null), 3500);
      }
    });

    const unsubSales = subscribeSalesByEarner(uid, (sales: SaleEvent[]) => {
      const credits = sales.map((s) => ({
        id: s.id,
        desc: `${s.blueprint_title || "Blueprint"} purchase royalty`,
        amount: s.amount,
        type: "credit" as const,
        date: new Date(s.created_at).toLocaleDateString(),
      }));
      setLedgerLogs((prev) => {
        const payoutRows = prev.filter((p) => p.type === "payout");
        return [...credits, ...payoutRows];
      });
      const total = sales.reduce((sum, s) => sum + (s.amount || 0), 0);
      if (!payoutRequested) {
        setEarningsBalance(total);
      }

      const latest = sales[0];
      if (latest && latest.id !== lastSaleId) {
        lastSaleId = latest.id;
        setToastMessage(`💰 Live sale: ${latest.blueprint_title || "Blueprint"} (+$${latest.amount.toFixed(2)})`);
        setTimeout(() => setToastMessage(null), 3500);
      }
    });

    return () => {
      unsubEngagements();
      unsubSales();
    };
  }, [googleUser?.uid]);

  // Vetting Status Credentials (Interactive States)
  const [linkedinVerified, setLinkedinVerified] = useState(true);
  const [cvPdfStatus, setCvPdfStatus] = useState<"Active" | "Pending" | "Empty">("Active");
  const [webhookConnected, setWebhookConnected] = useState(true);

  // HIDI Vetted Status System state
  const [vettedStatus, setVettedStatus] = useState<VettedStatus>(
    userProfile?.vettedStatus || userProfile?.vetted_status || (userProfile?.profile_verified ? "approved" : "not_requested")
  );
  const [vettingTrack, setVettingTrack] = useState("Tech Nation Visa Guide");
  const [vettingProofName, setVettingProofName] = useState("");
  const [vettingNotes, setVettingNotes] = useState("");
  const [isSubmittingVetting, setIsSubmittingVetting] = useState(false);

  const handleUpdateVettedStatus = (status: VettedStatus) => {
    setVettedStatus(status);
    if (onUpdateProfile) {
      onUpdateProfile({
        ...userProfile,
        vettedStatus: status,
        vetted_status: status,
        profile_verified: status === "approved",
        badge_visible: status === "approved",
      });
    }
  };

  const handleSubmitVettingRequest = async (e: FormEvent) => {
    e.preventDefault();
    const uid = googleUser?.uid || auth.currentUser?.uid;
    if (!uid) {
      triggerToast("⚠️ Sign in required to submit verification.");
      return;
    }
    if (!vettingProofFile && !vettingProofName) {
      triggerToast("⚠️ Please upload a visa stamp, offer letter, or passport record document!");
      return;
    }
    if (!vettingNotes.trim()) {
      triggerToast("⚠️ Please add a short expert narrative.");
      return;
    }

    setIsSubmittingVetting(true);
    try {
      let proofUrl = "";
      let proofName = vettingProofName;
      if (vettingProofFile) {
        const uploaded = await uploadUserFile(vettingProofFile, "verification");
        proofUrl = uploaded.url;
        proofName = vettingProofFile.name;
        setVettingProofName(proofName);
      }
      const requestId = await submitVerificationRequest({
        uid,
        email: userProfile?.email || auth.currentUser?.email || "",
        track: vettingTrack,
        proof_url: proofUrl,
        proof_name: proofName,
        notes: vettingNotes.trim(),
      });
      setActiveVerificationId(requestId);
      handleUpdateVettedStatus("pending");
      triggerToast("⏳ Verification request submitted to Trust & Safety.");
    } catch (err: any) {
      console.error(err);
      triggerToast(`❌ ${err?.message || "Failed to submit verification request"}`);
    } finally {
      setIsSubmittingVetting(false);
    }
  };

  // Earnings balance ledger — start at 0; live sales listener fills real data
  const [earningsBalance, setEarningsBalance] = useState(0);
  const [payoutRequested, setPayoutRequested] = useState(false);
  
  // Ledger History list
  const [ledgerLogs, setLedgerLogs] = useState<TransactionLog[]>([]);

  // Search/Filters states
  const [traineeQuery, setTraineeQuery] = useState("");
  const [traineeDestFilter, setTraineeDestFilter] = useState("All");

  // Recharts period state
  const [chartPeriod, setChartPeriod] = useState<"month" | "year" | "all">("month");
  const { ref: earningsChartRef, ready: earningsChartReady } = useChartContainerReady();

  // New track form states (Modal)
  const [showUploadTrack, setShowUploadTrack] = useState(false);
  const [newTrackName, setNewTrackName] = useState("");
  const [newTrackOrigin, setNewTrackOrigin] = useState("India");
  const [newTrackDestination, setNewTrackDestination] = useState("UK");
  const [newTrackBooking, setNewTrackBooking] = useState("1-on-1 Mock Vetting Screening");
  const [newTrackAccomplishment, setNewTrackAccomplishment] = useState<"CV Passed Screener" | "Interview Match" | "Processing Initial Application">("CV Passed Screener");
  const [newTrackReviewScore, setNewTrackReviewScore] = useState(5);
  const [newTrackReviewText, setNewTrackReviewText] = useState("");

  // New blueprint modal state
  const [showAddBlueprint, setShowAddBlueprint] = useState(false);
  const [newBlueprintName, setNewBlueprintName] = useState("");
  const [newBlueprintCategory, setNewBlueprintCategory] = useState("Accounting");

  // Webhook event triggers & logs space for Calendly
  const [webhookLogs, setWebhookLogs] = useState<string[]>([]);

  useEffect(() => {
    const comp = userProfile?.currentCompany || userProfile?.onboardingData?.employer || userProfile?.onboardingData?.company || "Google UK";
    setWebhookLogs([
      "[System] Calendly listener listening on /api/webhooks/calendly...",
      `[System] Gateway ready representing ${comp} mentorship scope.`,
    ]);
  }, [userProfile]);

  // Toast feedback
  const [copiedLink, setCopiedLink] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // --- ACTIONS ---
  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleCopyPartnerUrl = () => {
    navigator.clipboard.writeText("hidi.app/partner/s-j-google");
    setCopiedLink(true);
    triggerToast("🔗 Public Hub Monetization URL copied to clipboard!");
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleRequestPayout = () => {
    if (earningsBalance <= 0) {
      triggerToast("⚠️ Balance is $0.00. No payout to request at this time.");
      return;
    }
    const currentBal = earningsBalance;
    setPayoutRequested(true);
    setEarningsBalance(0);
    setLedgerLogs([
      {
        id: `TX-${Date.now().toString().slice(-3)}`,
        desc: "Instant Payout Transfer Initiation",
        amount: currentBal,
        type: "payout",
        date: "Today"
      },
      ...ledgerLogs
    ]);
    triggerToast(`💸 Payout of $${currentBal.toFixed(2)} USD successfully initiated to your linked Stripe account!`);
  };

  const handleAddTrack = (e: FormEvent) => {
    e.preventDefault();
    if (!newTrackName.trim()) {
      triggerToast("⚠️ Seeker Name is required!");
      return;
    }
    const track: SeekerTrack = {
      id: `S-${Date.now().toString().slice(-3)}`,
      name: newTrackName,
      origin: newTrackOrigin,
      destination: newTrackDestination,
      bookingType: newTrackBooking,
      accomplishment: newTrackAccomplishment,
      reviewScore: Number(newTrackReviewScore),
      reviewText: newTrackReviewText.trim() || "Consistently professional advice regarding pathway placement.",
      dateString: "Today"
    };

    setSeekerList([track, ...seekerList]);
    setShowUploadTrack(false);
    
    // Auto-credit earnings balance for custom interactive feel!
    setEarningsBalance(prev => prev + 120.0);
    setLedgerLogs([
      {
        id: `TX-${Date.now().toString().slice(-3)}`,
        desc: `New consultation ledger booking: ${newTrackName}`,
        amount: 120.00,
        type: "credit",
        date: "Today"
      },
      ...ledgerLogs
    ]);

    triggerToast(`🟢 Seeker trace created! +$120.00 credited for ${newTrackName}`);
    
    // reset form
    setNewTrackName("");
    setNewTrackReviewText("");
  };

  const handleAddBlueprintSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!newBlueprintName.trim()) {
      triggerToast("⚠️ Blueprint Name is required!");
      return;
    }
    const uid = googleUser?.uid || auth.currentUser?.uid;
    if (!uid) {
      triggerToast("⚠️ Sign in required to publish blueprints.");
      return;
    }

    setIsPublishingBlueprint(true);
    try {
      let documentUrl = "";
      if (newBlueprintFile) {
        const uploaded = await uploadUserFile(newBlueprintFile, "blueprints");
        documentUrl = uploaded.url;
      }

      const newId = await uploadBlueprint({
        guide_id: uid,
        role_title: newBlueprintName.trim(),
        company_name: userProfile?.currentCompany || userProfile?.onboardingData?.employer || "",
        destination_country: userProfile?.onboardingData?.destination || "Global",
        blueprint_document_url: documentUrl,
        blueprint_status: "active",
        category: newBlueprintCategory,
        experience_min: 0,
        experience_max: 20,
        quality: "Verified",
        downloads: 0,
        token_price: 15,
      });

      setBlueprintList([{
        id: newId,
        name: newBlueprintName.trim(),
        downloads: 0,
        quality: "Verified",
        category: newBlueprintCategory,
        documentUrl,
      }, ...blueprintList]);
      
      setShowAddBlueprint(false);
      triggerToast(`📂 Published blueprint "${newBlueprintName}" to cloud storage.`);
      setNewBlueprintName("");
      setNewBlueprintFile(null);
    } catch (err: any) {
      console.error(err);
      triggerToast(`❌ ${err?.message || "Failed to save blueprint"}`);
    } finally {
      setIsPublishingBlueprint(false);
    }
  };

  // Persist a real engagement (and optionally simulate Calendly-style webhook traffic)
  const handleSimulateBooking = async () => {
    if (!webhookConnected) {
      triggerToast("❌ Webhook simulator disabled. Connect Calendly integration webhook first.");
      return;
    }
    const uid = googleUser?.uid || auth.currentUser?.uid;
    const randomSeekers = [
      { name: "John Bradley", origin: "Nigeria", destination: "Canada", type: "CV Structural Analysis" },
      { name: "Aria Tanaka", origin: "Japan", destination: "USA", type: "1-on-1 Mock Vetting Screening" },
      { name: "Yussef Al-Sudani", origin: "UAE", destination: "UK", type: "1-on-1 Mock Vetting Screening" }
    ];
    const chosen = randomSeekers[Math.floor(Math.random() * randomSeekers.length)];
    
    const timestamp = new Date().toLocaleTimeString();
    const mockLog = `[Calendly Webhook ${timestamp}] Received slot selection from: ${chosen.name} (${chosen.origin})`;
    setWebhookLogs(prev => [mockLog, ...prev]);

    if (uid) {
      try {
        await recordEngagement({
          seeker_id: uid,
          earner_id: uid,
          seeker_name: chosen.name,
          origin: chosen.origin,
          destination: chosen.destination,
          scheduling_url: "https://calendly.com/hidi-demo",
          booking_type: chosen.type,
          milestone_status: "application_submitted",
          created_at: new Date().toISOString(),
          source: "webhook",
          gross_booking: 120,
        });
        triggerToast(`🔔 Live booking recorded for ${chosen.name}!`);
        return;
      } catch (err) {
        console.warn("Failed to persist engagement, falling back to local row:", err);
      }
    }

    const newTrack: SeekerTrack = {
      id: `S-${Date.now().toString().slice(-3)}`,
      name: chosen.name,
      origin: chosen.origin,
      destination: chosen.destination,
      bookingType: chosen.type,
      accomplishment: "Processing Initial Application",
      reviewScore: 5,
      reviewText: "Awaiting consultation slot feedback.",
      dateString: "Just Now"
    };

    setSeekerList(prev => [newTrack, ...prev]);
    triggerToast(`🔔 Calendly Sync: Simulated new booking from ${chosen.name}!`);
  };

  // Recharts Data Source mapping
  const chartData = useMemo(() => {
    const dataMap = {
      month: [
        { name: "Week 01", Earnings: 45, Downloads: 8 },
        { name: "Week 02", Earnings: 165, Downloads: 22 },
        { name: "Week 03", Earnings: 235, Downloads: 35 },
        { name: "Week 04", Earnings: 320, Downloads: 54 },
      ],
      year: [
        { name: "Jan", Earnings: 40, Downloads: 12 },
        { name: "Feb", Earnings: 95, Downloads: 28 },
        { name: "Mar", Earnings: 150, Downloads: 45 },
        { name: "Apr", Earnings: 210, Downloads: 62 },
        { name: "May", Earnings: 280, Downloads: 84 },
        { name: "Jun", Earnings: 320, Downloads: 112 },
      ],
      all: [
        { name: "2024", Earnings: 680, Downloads: 240 },
        { name: "2025", Earnings: 1950, Downloads: 680 },
        { name: "2026 (YTD)", Earnings: 3200, Downloads: 1042 },
      ]
    };
    return dataMap[chartPeriod];
  }, [chartPeriod]);

  // Seeker matching filtering mechanics
  const filteredSeekers = useMemo(() => {
    return seekerList.filter(s => {
      const matchQuery = s.name.toLowerCase().includes(traineeQuery.toLowerCase()) || 
                         s.origin.toLowerCase().includes(traineeQuery.toLowerCase()) ||
                         s.destination.toLowerCase().includes(traineeQuery.toLowerCase());
      const matchDest = traineeDestFilter === "All" || s.destination === traineeDestFilter;
      return matchQuery && matchDest;
    });
  }, [seekerList, traineeQuery, traineeDestFilter]);

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-gray-50" id="hidi-earner-workspace">
      
      {/* Dynamic Notification Hub */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div 
            initial={{ opacity: 0, y: -40, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="fixed top-5 left-1/2 -translate-x-1/2 bg-gray-900 text-white px-5 py-3 rounded-2xl z-[100] font-sans font-semibold text-xs  shadow-lg border border-white/10 flex items-center gap-3 w-[90%] max-w-md"
            id="toast-notification-panel"
          >
            <div className="w-2.5 h-2.5 rounded-full bg-gray-100 animate-pulse shrink-0" />
            <span className="flex-1 text-left line-clamp-2 leading-snug">{toastMessage}</span>
            <button onClick={() => setToastMessage(null)} className="p-1 text-white/50 hover:text-white transition-colors shrink-0">
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Banner spacing layout */}
      <header className="h-14 px-6 flex items-center justify-between shrink-0 bg-white border-b border-gray-200 z-20">
        <div className="flex items-center gap-4">
          <button 
            onClick={onMenuClick} 
            className="lg:hidden p-1.5 text-gray-600 hover:text-gray-900 transition-colors shrink-0"
            title="Open Menu"
            id="mobile-nav-toggle-btn"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2 select-none" id="expert-indicator-header">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 hidden sm:inline-block" />
            <span className="text-sm font-bold text-[#0B2530] flex items-center gap-1">
              {userProfile?.fullName || userProfile?.onboardingData?.fullName || "Sarah J."} {isPlusSubscriber && <Award className="w-4 h-4 text-[#7C3AED]" />} {(userProfile?.profile_verified || vettedStatus === "approved") && <VerifiedBadge size="xs" showTooltip={true} className="ml-1" />} <span className="text-gray-500 ml-0.5 font-medium">@ {userProfile?.currentCompany || userProfile?.onboardingData?.employer || userProfile?.onboardingData?.company || "Google UK"}</span>
            </span>
          </div>
        </div>

        {/* Action center links */}
        <div className="flex items-center gap-4">
          <div className="hidden sm:flex items-center gap-1.5 bg-gray-50 px-2 py-1 rounded-md border border-gray-200">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span className="text-xs font-medium text-gray-700 whitespace-nowrap">Enterprise Expert</span>
          </div>
          <button 
            onClick={handleCopyPartnerUrl}
            className="text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors flex items-center gap-1.5"
            title="Copy Public Link"
            id="partner-url-copy-btn"
          >
            <Share2 className="w-4 h-4" />
            <span className="hidden md:inline">Share Hub</span>
          </button>
        </div>
      </header>

      {!isPlusSubscriber && (
        <div className="bg-[#0B2530] text-white px-4 py-3 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 sticky top-0 z-30 shadow-md">
          <p className="text-sm font-medium tracking-wide flex-1 leading-snug">
            <span className="font-bold text-amber-400 mr-2">⚡</span> 
            Unlock Your Creator Independence: Upgrade to HIDI Plus for $49/mo to cut your platform commission from 30% to 20%, verify your profile badge, upload long-form video pitches, and pin your profile to the top of the seeker feed.
          </p>
          <button 
            onClick={handleUpgrade}
            className="bg-[#046A55] hover:bg-[#035443] text-white px-6 py-2.5 rounded font-bold text-sm transition-colors whitespace-nowrap shadow-sm shrink-0 shadow-[#046A55]/30"
          >
            Unlock Plus Features
          </button>
        </div>
      )}

      {/* Main Responsive Area container */}
      <main className="flex-1 overflow-y-auto w-full max-w-7xl mx-auto px-6 py-8 space-y-8">
        
        {/* =========================================
            TAB: DYNAMIC PROFILE MANAGEMENT
            ========================================= */}
        {activeTab === "profile" && (
           <ProfileView 
              role="earner" 
              userProfile={userProfile} 
              onUpdate={(data) => onUpdateProfile && onUpdateProfile(data)} 
            />
        )}

        {activeTab === "waitlist" && (
          isAdminEmail(userProfile?.email) ? <WaitlistManager /> : null
        )}

        {/* =========================================
            TAB 1: EARNINGS OVERVIEW
            ========================================= */}
        {activeTab === "earnings" && (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6 sm:space-y-8"
            id="tab-content-earnings"
          >
            {/* Horizontal autolayout grid for metrics cards (highly mobile-first) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              
              {/* Card 1: Revenue */}
              <div className="bg-white border border-gray-200 rounded-lg p-6 flex flex-col justify-between shadow-sm hover:border-gray-300 transition-colors">
                <div className="space-y-2 w-full">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-gray-500">Revenue</span>
                    <span className="text-xs font-medium text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100">
                      Cleared
                    </span>
                  </div>
                  <div className="pt-2">
                    <span className="text-3xl font-semibold text-gray-900 tracking-tight">
                      ${earningsBalance.toFixed(2)}
                    </span>
                    <span className="text-sm text-gray-500 ml-1">USD</span>
                  </div>
                  <div className="flex items-center justify-between pt-2">
                    <span className="text-sm text-gray-500 flex items-center gap-1.5">
                      <TrendingUp className="w-4 h-4 text-emerald-500" />
                      +12% this month
                    </span>
                    <button 
                      onClick={handleRequestPayout}
                      disabled={earningsBalance === 0}
                      className={`text-sm font-medium transition-colors ${
                        earningsBalance > 0
                          ? "text-gray-900 hover:text-gray-600"
                          : "text-gray-300 cursor-not-allowed"
                      }`}
                      id="payout-action-btn"
                    >
                      Payout →
                    </button>
                  </div>
                </div>
              </div>

              {/* Card 2: HIDI Success Index */}
              <div className="bg-white border border-gray-200 rounded-lg p-6 flex flex-col justify-between shadow-sm hover:border-gray-300 transition-colors">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-gray-500">Success Score</span>
                    <Award className="w-4 h-4 text-gray-400" />
                  </div>
                  <div className="pt-2">
                    <p className="text-3xl font-semibold text-gray-900 tracking-tight">94%</p>
                  </div>
                  <div className="grid grid-cols-2 gap-y-3 gap-x-2 pt-4">
                    <div className="flex flex-col">
                      <span className="text-xs text-gray-500">CV Passes</span>
                      <span className="text-sm font-medium text-gray-900">42</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-xs text-gray-500">Interviews</span>
                      <span className="text-sm font-medium text-gray-900">18</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-xs text-gray-500">Offers Received</span>
                      <span className="text-sm font-medium text-gray-900">6</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-xs text-gray-500">Blueprint Unlocks</span>
                      <span className="text-sm font-medium text-gray-900">124</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Card 3: Mentorship Volume */}
              <div className="bg-white border border-gray-200 rounded-lg p-6 flex flex-col justify-between shadow-sm sm:col-span-2 lg:col-span-1 hover:border-gray-300 transition-colors">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-gray-500">Consultations</span>
                    <Users className="w-4 h-4 text-gray-400" />
                  </div>
                  <div className="pt-2">
                    <p className="text-3xl font-semibold text-gray-900 tracking-tight">18</p>
                  </div>
                  <div className="flex items-center gap-1.5 pt-6">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    <p className="text-sm text-gray-500">Active Seekers Mentored</p>
                  </div>
                </div>
              </div>

            </div>

            {/* DYNAMIC RECHARTS VISUALIZER WITH GRAPH */}
            <div className="bg-white border border-gray-200 rounded-lg p-6 shadow-sm space-y-6" id="earnings-trends-panel">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-200 pb-4">
                <div className="space-y-1">
                  <h3 className="text-base font-semibold text-gray-900 tracking-tight">Performance</h3>
                  <p className="text-sm text-gray-500">Estimated revenue and template metrics</p>
                </div>
                {/* Duration select filters */}
                <div className="flex items-center gap-1 bg-gray-50 p-1 rounded-md border border-gray-200" id="chart-period-tabs">
                  {[
                    { id: "month", label: "Month" },
                    { id: "year", label: "Year" },
                    { id: "all", label: "All-Time" }
                  ].map((p) => (
                    <button
                      key={p.id}
                      onClick={() => setChartPeriod(p.id as any)}
                      className={`px-3 py-1.5 rounded text-sm font-medium transition-colors select-none ${
                        chartPeriod === p.id 
                          ? "bg-white text-gray-900 shadow-sm border border-gray-200" 
                          : "text-gray-500 hover:text-gray-900"
                      }`}
                      id={`chart-btn-${p.id}`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Chart container */}
              <div ref={earningsChartRef} className="w-full h-[240px] sm:h-[300px] min-h-[200px] min-w-0" id="recharts-wrapper-box">
                {earningsChartReady ? (
                <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={200}>
                  <AreaChart data={chartData} margin={{ top: 15, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorEarnings" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0B2530" stopOpacity={0.15}/>
                        <stop offset="95%" stopColor="#0B2530" stopOpacity={0.0}/>
                      </linearGradient>
                      <linearGradient id="colorDownloads" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#9CA3AF" stopOpacity={0.1}/>
                        <stop offset="95%" stopColor="#9CA3AF" stopOpacity={0.0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#F3F4F6" />
                    <XAxis 
                      dataKey="name" 
                      tickLine={false} 
                      axisLine={false}
                      tick={{ fill: '#6B7280', fontSize: 12, fontWeight: 500 }}
                      dy={10}
                    />
                    <YAxis 
                      tickLine={false} 
                      axisLine={false}
                      tick={{ fill: '#6B7280', fontSize: 12, fontWeight: 500 }}
                      dx={-10}
                    />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: '#ffffff', 
                        borderRadius: '8px', 
                        border: '1px solid #E5E7EB', 
                        color: '#111827',
                        fontSize: '12px',
                        fontWeight: '500',
                        boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)'
                      }}
                      itemStyle={{ color: '#111827' }}
                    />
                    <Area 
                      type="monotone" 
                      dataKey="Earnings" 
                      stroke="#0B2530" 
                      strokeWidth={2} 
                      fillOpacity={1} 
                      fill="url(#colorEarnings)" 
                    />
                    <Area 
                      type="monotone" 
                      dataKey="Downloads" 
                      stroke="#9CA3AF" 
                      strokeWidth={2} 
                      fillOpacity={1} 
                      fill="url(#colorDownloads)" 
                    />
                  </AreaChart>
                </ResponsiveContainer>
                ) : (
                  <div className="h-full w-full flex items-center justify-center text-xs text-gray-400 font-medium">
                    Loading chart…
                  </div>
                )}
              </div>

              {/* Chart Legend info */}
              <div className="flex items-center gap-6 justify-center pt-2">
                <div className="flex items-center gap-2 select-none">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#0B2530]" />
                  <span className="text-sm text-gray-600 font-medium">Revenue</span>
                </div>
                <div className="flex items-center gap-2 select-none">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#9CA3AF]" />
                  <span className="text-sm text-gray-600 font-medium">Refunds</span>
                </div>
              </div>
            </div>

            {/* MANDATORY CREDENTIALS CHECKPOINT ALERT BOX */}
            <section className="bg-amber-50 rounded-lg border border-amber-200 p-6 space-y-4" id="mandatory-vetting-module">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-md bg-amber-100 flex items-center justify-center text-amber-600 shrink-0">
                    <ShieldAlert className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-gray-900 tracking-tight">Requirement Checklist</h3>
                    <p className="text-sm text-gray-500 mt-1">
                      {(!linkedinVerified || cvPdfStatus !== "Active" || !webhookConnected) ? (
                        <span className="text-amber-700">Missing required credentials. Complete verification to activate profile.</span>
                      ) : (
                        <span className="text-emerald-700">All credentials verified. Account is ready for placement.</span>
                      )}
                    </p>
                  </div>
                </div>
                
                <div className="shrink-0">
                  <span className={`inline-block px-2.5 py-1 text-xs font-semibold rounded-md ${
                    (!linkedinVerified || cvPdfStatus !== "Active" || !webhookConnected) 
                      ? "bg-amber-100 text-amber-700" 
                      : "bg-emerald-50 text-emerald-700"
                  }`}>
                    {(!linkedinVerified || cvPdfStatus !== "Active" || !webhookConnected) ? "Action Required" : "Compliant"}
                  </span>
                </div>
              </div>

              {/* Interactive Credentials Toggles in a multi-col layout */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-amber-200/50">
                
                {/* Toggle 1 */}
                <button 
                  onClick={() => {
                    setLinkedinVerified(!linkedinVerified);
                    triggerToast(linkedinVerified ? "LinkedIn verification disconnected" : "LinkedIn profile verified!");
                  }}
                  className={`px-4 py-3 rounded-md border text-left flex flex-col gap-1 transition-colors ${
                    linkedinVerified 
                      ? "bg-white border-gray-200 text-gray-900 hover:border-gray-300" 
                      : "bg-white border-amber-200 hover:bg-amber-100/50"
                  }`}
                  id="vet-linkedin-toggle"
                >
                  <div className="flex items-center justify-between w-full">
                    <span className={`text-sm font-semibold ${linkedinVerified ? "text-gray-900" : "text-amber-900"}`}>LinkedIn Auth</span>
                    {linkedinVerified ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <AlertCircle className="w-4 h-4 text-amber-500" />}
                  </div>
                  <span className={`text-xs ${linkedinVerified ? "text-gray-500" : "text-amber-700"}`}>
                    {linkedinVerified ? "Connected" : "Required"}
                  </span>
                </button>

                {/* Toggle 2 */}
                <button 
                  onClick={() => {
                    const nextSt = cvPdfStatus === "Active" ? "Empty" : "Active";
                    setCvPdfStatus(nextSt);
                    triggerToast(nextSt === "Active" ? "CV Blueprint verified" : "CV Blueprint pending");
                  }}
                  className={`px-4 py-3 rounded-md border text-left flex flex-col gap-1 transition-colors ${
                    cvPdfStatus === "Active" 
                      ? "bg-white border-gray-200 text-gray-900 hover:border-gray-300" 
                      : "bg-white border-amber-200 hover:bg-amber-100/50"
                  }`}
                  id="vet-cv-toggle"
                >
                  <div className="flex items-center justify-between w-full">
                    <span className={`text-sm font-semibold ${cvPdfStatus === "Active" ? "text-gray-900" : "text-amber-900"}`}>Upload CV</span>
                    {cvPdfStatus === "Active" ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <AlertCircle className="w-4 h-4 text-amber-500" />}
                  </div>
                  <span className={`text-xs ${cvPdfStatus === "Active" ? "text-gray-500" : "text-amber-700"}`}>
                    {cvPdfStatus === "Active" ? "Verified" : "Pending PDF"}
                  </span>
                </button>

                {/* Toggle 3 */}
                <button 
                  onClick={() => {
                    setWebhookConnected(!webhookConnected);
                    triggerToast(webhookConnected ? "Calendly sync paused" : "Calendly connected");
                  }}
                  className={`px-4 py-3 rounded-md border text-left flex flex-col gap-1 transition-colors ${
                    webhookConnected 
                      ? "bg-white border-gray-200 text-gray-900 hover:border-gray-300" 
                      : "bg-white border-amber-200 hover:bg-amber-100/50"
                  }`}
                  id="vet-webhook-toggle"
                >
                  <div className="flex items-center justify-between w-full">
                    <span className={`text-sm font-semibold ${webhookConnected ? "text-gray-900" : "text-amber-900"}`}>Calendly Sync</span>
                    {webhookConnected ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <AlertCircle className="w-4 h-4 text-amber-500" />}
                  </div>
                  <span className={`text-xs ${webhookConnected ? "text-gray-500" : "text-amber-700"}`}>
                    {webhookConnected ? "Active" : "Disconnected"}
                  </span>
                </button>
              </div>
            </section>

            {/* TRANSACTION HISTORY LEDGER */}
            <div className="bg-white border border-gray-200 rounded-lg p-6 shadow-sm space-y-4" id="ledger-history-panel">
              <h4 className="text-base font-semibold text-gray-900 tracking-tight">Recent Activity</h4>
              
              <div className="divide-y divide-gray-100" id="ledger-history-table">
                {ledgerLogs.map((log) => (
                  <div key={log.id} className="py-3 flex items-center justify-between gap-4">
                    <div className="min-w-0 flex flex-col gap-0.5">
                      <p className="text-sm font-medium text-gray-900 truncate">{log.desc}</p>
                      <div className="flex items-center gap-2 text-xs text-gray-500">
                        <span>{log.id}</span>
                        <span>•</span>
                        <span>{log.date}</span>
                      </div>
                    </div>
                    <span className={`text-sm font-medium shrink-0 ${log.type === "credit" ? "text-emerald-700" : "text-gray-900"}`}>
                      {log.type === "credit" ? `+$${log.amount.toFixed(2)}` : `-$${log.amount.toFixed(2)}`}
                    </span>
                  </div>
                ))}
              </div>
            </div>

          </motion.div>
        )}

        {/* =========================================
            TAB 2: CLIENT CONSULTATION QUEUE
            ========================================= */}
        {activeTab === "queue" && (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
            id="tab-content-queue"
          >
            {/* SEARCH AND DESTINATION FILTER PANEL (Highly requested mobile responsive) */}
            <div className="bg-white border border-gray-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4 shadow-xs" id="queue-search-filter-controls">
              
              {/* Search text input */}
              <div className="flex-1 relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                <input 
                  type="text" 
                  placeholder="Filter seekers by name, country of origin, path..."
                  value={traineeQuery}
                  onChange={(e) => setTraineeQuery(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-10 pr-4 py-3 text-xs font-semibold text-gray-900 placeholder:text-gray-900/30 focus:outline-none focus:border-gray-800 transition-colors"
                  id="seeker-text-search-input"
                />
              </div>

              {/* Destination Filter Tab selections */}
              <div className="flex items-center gap-2 overflow-x-auto scrollbar-none py-1" id="path-selection-filters">
                <span className="text-xs font-semibold text-gray-500  shrink-0">Path Filter:</span>
                {["All", "UK", "USA", "Canada"].map((dest) => (
                  <button
                    key={dest}
                    onClick={() => setTraineeDestFilter(dest)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium text-xs text-gray-500 uppercase tracking-wide shrink-0 transition-all ${
                      traineeDestFilter === dest 
                        ? "bg-gray-900 text-white" 
                        : "bg-gray-50 border border-gray-200 text-gray-500 hover:text-gray-900"
                    }`}
                    id={`dest-filter-btn-${dest}`}
                  >
                    {dest}
                  </button>
                ))}
              </div>
            </div>

            {/* SELECTION ACTIONS HEADER CARD */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-gray-900 tracking-tight">Active Consultations</h3>
                <p className="text-sm text-gray-500">
                  Showing {filteredSeekers.length} active records
                </p>
              </div>
              <button 
                onClick={() => setShowUploadTrack(true)}
                className="bg-gray-900 hover:bg-gray-800 text-white px-4 py-2 rounded-md text-sm font-medium transition-colors self-start sm:self-center shrink-0 flex items-center gap-1.5"
                id="open-upload-track-modal-btn"
              >
                <Plus className="w-4 h-4" />
                <span>New Seeker Track</span>
              </button>
            </div>

            {/* DUAL DISPLAY - TABLE ON DESKTOP, CARDS ON MOBILE */}
            <div id="seeker-list-dual-display-wrapper">
              
              {/* DESKTOP VIEWPORT: Elegant Wide Data Table with plenty of spaces */}
              <div className="hidden md:block bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden" id="desktop-seekers-table">
                <table className="w-full text-left whitespace-nowrap">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="px-6 py-3 text-xs font-medium text-gray-500 bg-gray-50 w-[28%] border-b border-gray-200">Seeker Profile</th>
                      <th className="px-6 py-3 text-xs font-medium text-gray-500 bg-gray-50 w-[25%] border-b border-gray-200">Booking Details</th>
                      <th className="px-6 py-3 text-xs font-medium text-gray-500 bg-gray-50 w-[22%] border-b border-gray-200">Status</th>
                      <th className="px-6 py-3 text-xs font-medium text-gray-500 bg-gray-50 w-[25%] border-b border-gray-200">Assessment</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-sm text-gray-900">
                    {filteredSeekers.map((seeker) => (
                      <tr key={seeker.id} className="group hover:bg-gray-50 transition-colors">
                        
                        {/* Avatar abbreviation */}
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-gray-100 border border-gray-200 flex items-center justify-center font-medium text-gray-700 text-xs shrink-0 uppercase select-none">
                              {seeker.name.split(' ').map(n => n[0]).join('')}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-gray-900">{seeker.name}</p>
                              <p className="text-xs text-gray-500 mt-0.5">
                                {seeker.origin} → {seeker.destination}
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* Booking Tracker style */}
                        <td className="px-6 py-4">
                          <div className="flex flex-col gap-0.5">
                            <span className="text-sm font-medium text-gray-900">{seeker.bookingType}</span>
                            <span className="text-xs text-gray-500 font-mono">
                              ID: {seeker.id.substring(0,6)}
                            </span>
                          </div>
                        </td>

                        {/* Accomplishment with status color codes */}
                        <td className="px-6 py-4">
                          {seeker.accomplishment === "CV Passed Screener" ? (
                            <span className="inline-flex items-center px-2 py-1 rounded border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-medium">
                              CV Passed Screener
                            </span>
                          ) : seeker.accomplishment === "Interview Match" ? (
                            <span className="inline-flex items-center px-2 py-1 rounded border border-teal-200 bg-teal-50 text-teal-700 text-xs font-medium">
                              Interview Match
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-1 rounded border border-amber-200 bg-amber-50 text-amber-700 text-xs font-medium">
                              Processing Intake
                            </span>
                          )}
                        </td>

                        {/* Review text space */}
                        <td className="px-6 py-4">
                          <div className="space-y-1 max-w-xs">
                            <div className="flex items-center gap-1">
                              <span className="text-amber-400 text-[10px] select-none tracking-tight">
                                {"★".repeat(seeker.reviewScore)}
                              </span>
                              <span className="text-xs text-gray-500 font-medium">({seeker.reviewScore}.0)</span>
                            </div>
                            <p className="text-xs text-gray-600 truncate">
                              "{seeker.reviewText}"
                            </p>
                          </div>
                        </td>

                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* MOBILE VIEWPORT: Beautiful Responsive Client Cards */}
              <div className="block md:hidden space-y-4" id="mobile-seekers-cards-list">
                {filteredSeekers.map((seeker) => (
                  <div key={seeker.id} className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm space-y-4 relative">
                    {/* Header */}
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-gray-100 border border-gray-200 flex items-center justify-center font-medium text-gray-700 text-sm shrink-0 uppercase">
                        {seeker.name.split(' ').map(n => n[0]).join('')}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-gray-900 truncate">{seeker.name}</p>
                        <p className="text-xs text-gray-500 font-mono mt-0.5">
                          ID: {seeker.id.substring(0,8)}
                        </p>
                      </div>
                      
                      {/* Trash action button */}
                      <button 
                        onClick={() => {
                          setSeekerList(seekerList.filter(s => s.id !== seeker.id));
                          triggerToast(`Deleted seeker profile: ${seeker.name}`);
                        }}
                        className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded bg-white transition-colors border border-transparent hover:border-red-100"
                        title="Delete track"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Information Grid */}
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div className="space-y-1">
                        <span className="text-xs text-gray-500 font-medium">Pathway</span>
                        <p className="font-medium text-gray-900">{seeker.origin} → {seeker.destination}</p>
                      </div>
                      <div className="space-y-1">
                        <span className="text-xs text-gray-500 font-medium">Intake Setup</span>
                        <p className="font-medium text-gray-900">{seeker.bookingType}</p>
                      </div>
                    </div>

                    {/* Status & Review */}
                    <div className="flex items-center justify-between border-t border-gray-100 pt-3">
                      <div>
                        {seeker.accomplishment === "CV Passed Screener" ? (
                          <span className="inline-flex items-center px-2 py-1 rounded border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-medium">
                            CV Passed
                          </span>
                        ) : seeker.accomplishment === "Interview Match" ? (
                          <span className="inline-flex items-center px-2 py-1 rounded border border-teal-200 bg-teal-50 text-teal-700 text-xs font-medium">
                            Interview Match
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-1 rounded border border-amber-200 bg-amber-50 text-amber-700 text-xs font-medium">
                            Processing
                          </span>
                        )}
                      </div>
                      
                      {seeker.reviewText && (
                         <div className="flex items-center gap-1">
                           <span className="text-amber-400 text-xs select-none">{"★".repeat(seeker.reviewScore)}</span>
                         </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

            </div>

            {filteredSeekers.length === 0 && (
              <div className="p-10 border border-dashed border-gray-200 rounded-xl text-center text-gray-900/30 font-medium text-xs text-gray-500 uppercase tracking-wide text-xs">
                No matching seeker records found
              </div>
            )}
          </motion.div>
        )}

        {/* =========================================
            TAB 3: MY CV BLUEPRINTS
            ========================================= */}
        {activeTab === "blueprints" && (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6 sm:space-y-8"
            id="tab-content-blueprints"
          >
            {/* Action headers */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-gray-900 tracking-tight">Active Blueprints</h3>
                <p className="text-sm text-gray-500">
                  Manage high-performing resumes distributed for monetization
                </p>
              </div>
              <button 
                onClick={() => setShowAddBlueprint(true)}
                className="bg-gray-900 hover:bg-gray-800 text-white px-4 py-2 rounded-md font-medium text-sm transition-colors self-start sm:self-center shrink-0 flex items-center gap-1.5"
                id="create-blueprint-action-btn"
              >
                <Plus className="w-4 h-4" />
                <span>Host Blueprint</span>
              </button>
            </div>

            {/* Quick blueprint analytics statistics metrics */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4" id="blueprint-stats-counters">
              <div className="bg-white border border-gray-200 p-5 rounded-lg shadow-sm">
                <p className="text-sm font-medium text-gray-500">Total Downloads</p>
                <p className="text-2xl font-semibold text-gray-900 mt-2">170</p>
              </div>
              <div className="bg-white border border-gray-200 p-5 rounded-lg shadow-sm">
                <p className="text-sm font-medium text-gray-500">Total Revenue</p>
                <p className="text-2xl font-semibold text-gray-900 mt-2">$425.00</p>
              </div>
              <div className="bg-white border border-gray-200 p-5 rounded-lg shadow-sm">
                <p className="text-sm font-medium text-gray-500">Conversion Rate</p>
                <p className="text-2xl font-semibold text-gray-900 mt-2">82%</p>
              </div>
              <div className="bg-white border border-gray-200 p-5 rounded-lg shadow-sm flex flex-col justify-center items-start">
                <p className="text-sm font-medium text-gray-500 mb-2">Status</p>
                <span className="inline-flex items-center px-2 py-1 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
                  Verified Guide
                </span>
              </div>
            </div>

            {/* =========================================
                GOOGLE DRIVE PORTAL CONTAINER Block
                ========================================= */}
            <div className="bg-white border border-gray-200 rounded-lg p-6 shadow-sm space-y-4" id="google-drive-earner-portal">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-md bg-gray-100 flex items-center justify-center border border-gray-200 shadow-sm">
                    <Cloud className="w-5 h-5 text-gray-700" />
                  </div>
                  <div className="text-left">
                    <h4 className="text-sm font-semibold text-gray-900 tracking-tight">HIDI Google Drive Vault</h4>
                    <p className="text-xs text-gray-500 font-medium mt-0.5">
                      Sync CV Blueprints directly between HIDI and Google Drive
                    </p>
                  </div>
                </div>

                {googleDriveToken ? (
                  <button 
                    onClick={handleGoogleDriveSignOut}
                    className="bg-white border border-gray-200 text-red-600 hover:bg-gray-50 px-4 py-2 rounded-md font-medium text-sm transition-colors text-center shrink-0 cursor-pointer"
                    id="earner-drive-disconnect-btn"
                  >
                    Disconnect Drive
                  </button>
                ) : (
                  <button 
                    type="button"
                    onClick={handleGoogleDriveSignIn}
                    className="bg-gray-900 hover:bg-gray-800 text-white px-4 py-2 rounded-md font-medium text-sm transition-colors text-center shrink-0 flex items-center gap-2 cursor-pointer"
                    id="earner-drive-connect-btn"
                  >
                    <Cloud className="w-4 h-4" />
                    <span>Connect Google Drive</span>
                  </button>
                )}
              </div>

              {googleDriveToken ? (
                <div className="border-t border-gray-100 pt-4 space-y-3" id="google-drive-files-browser">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-gray-900 flex items-center gap-1.5 select-none">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
                      <span>{googleUser?.email || 'Active Account'}</span>
                    </p>
                    <button 
                      type="button"
                      onClick={() => loadDriveFiles(googleDriveToken)}
                      disabled={isLoadingDrive}
                      className="text-gray-500 hover:text-gray-900 text-xs font-medium flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <RefreshCw className={`w-3 h-3 ${isLoadingDrive ? 'animate-spin' : ''}`} />
                      <span>Refresh</span>
                    </button>
                  </div>

                  {isLoadingDrive ? (
                    <div className="py-6 text-center text-xs text-gray-500 font-medium select-none">
                      Reading Google Drive cloud assets...
                    </div>
                  ) : driveFiles.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-56 overflow-y-auto pr-1">
                      {driveFiles.map((file) => (
                        <div key={file.id} className="bg-white hover:bg-gray-50 border border-gray-200 p-3 rounded-md flex items-center justify-between gap-3 transition-colors">
                          <div className="flex items-center gap-2 overflow-hidden">
                            {file.iconLink ? (
                              <img src={file.iconLink} alt="" className="w-4 h-4 object-contain origin-center shrink-0" referrerPolicy="no-referrer" />
                            ) : (
                              <FileText className="w-4 h-4 text-gray-400 shrink-0" />
                            )}
                            <div className="text-left overflow-hidden">
                              <p className="text-gray-900 text-xs font-medium truncate max-w-[130px] sm:max-w-[180px]">{file.name}</p>
                            </div>
                          </div>
                          <button 
                            type="button"
                            onClick={() => handleImportFileAsBlueprint(file)}
                            className="bg-gray-100 hover:bg-gray-200 text-gray-900 px-2.5 py-1 rounded text-xs font-medium transition-colors select-none text-center cursor-pointer"
                            title="Host file on HIDI platform"
                          >
                            Import
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="bg-gray-50/50 border border-gray-200/30 rounded-md py-6 px-4 text-center text-xs font-medium text-gray-500">
                      No files located. Upload a document to your Google Drive to see it here.
                    </div>
                  )}
                </div>
              ) : (
                <div className="bg-gray-50 border border-gray-100 rounded-md p-4 text-center text-sm text-gray-500 font-medium max-w-2xl mx-auto">
                  Connect your personal Google Drive account to import files as blueprints.
                </div>
              )}
            </div>

            {/* Interactive Grid matching */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4" id="resume-blueprint-grid">
              {blueprintList.map((asset) => (
                <div key={asset.id} className="bg-white border border-gray-200 rounded-lg p-5 flex flex-col justify-between group hover:border-gray-300 shadow-sm transition-colors relative">
                  
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="w-10 h-10 bg-gray-50 border border-gray-100 rounded-md flex items-center justify-center text-gray-700">
                        <FileText className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-medium text-gray-500 bg-gray-50 px-2 py-1 rounded">
                        {asset.quality}
                      </span>
                    </div>

                    <div>
                      <span className="inline-block bg-gray-50 text-gray-500 px-2 py-0.5 rounded text-xs mb-2">
                        {asset.category}
                      </span>
                      <h4 className="text-sm font-semibold text-gray-900 line-clamp-1">{asset.name}</h4>
                      <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
                        <span>{asset.downloads} downloads</span>
                        <span>$15.00</span>
                      </div>
                    </div>
                  </div>

                   {/* Actions list */}
                  <div className="flex items-center gap-2 mt-6">
                    <button 
                      onClick={() => triggerToast(`Opening blueprint workspace for: ${asset.name}`)}
                      className="flex-1 bg-white border border-gray-200 py-2 rounded-md text-sm font-medium text-gray-700 hover:text-gray-900 hover:bg-gray-50 transition-colors flex items-center justify-center gap-1.5"
                      id={`edit-blueprint-btn-${asset.id}`}
                    >
                      <Edit3 className="w-4 h-4" />
                      <span>Edit</span>
                    </button>
                    <button 
                      type="button"
                      onClick={() => handleBackupBlueprintToDrive(asset)}
                      disabled={isExportingBlueprintId === asset.id}
                      className={`p-2 bg-white border border-gray-200 text-gray-600 hover:bg-gray-50 rounded-md transition-colors flex items-center justify-center ${isExportingBlueprintId === asset.id ? 'opacity-50' : ''}`}
                      title="Backup Blueprint to Google Drive"
                      id={`backup-drive-btn-${asset.id}`}
                    >
                      <HardDrive className="w-4 h-4" />
                    </button>
                    <button 
                      onClick={() => {
                        navigator.clipboard.writeText(`hidi.app/blueprint/sarah-j-${asset.id}`);
                        triggerToast(`Hub link copied!`);
                      }}
                      className="p-2 bg-white border border-gray-200 text-gray-600 hover:bg-gray-50 rounded-md transition-colors"
                      title="Copy sharing link"
                      id={`share-blueprint-btn-${asset.id}`}
                    >
                      <Share2 className="w-4 h-4" />
                    </button>
                    <button 
                      onClick={() => {
                        setBlueprintList(blueprintList.filter(b => b.id !== asset.id));
                        triggerToast(`Deleted blueprint`);
                      }}
                      className="p-2 bg-white border border-gray-200 text-gray-400 hover:text-red-600 hover:border-red-200 hover:bg-red-50 rounded-md transition-colors"
                      title="Delete document"
                      id={`delete-blueprint-btn-${asset.id}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                </div>
              ))}
            </div>

          </motion.div>
        )}

        {/* =========================================
            TAB 4: GOOGLE CALENDAR SYNC & MANAGEMENT
            ========================================= */}
        {activeTab === "calendly" && (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6 sm:space-y-8 animate-fade-in"
            id="tab-content-google-calendar"
          >
            {/* Real Integration Info Banner */}
            <div className="bg-white border border-gray-200 rounded-lg p-6 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-md bg-gray-50 border border-gray-100 flex items-center justify-center text-gray-700">
                  <Calendar className="w-6 h-6 text-gray-700" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 tracking-tight">Calendar Connectivity</h3>
                  <p className="text-xs text-gray-500 font-medium mt-0.5">
                    {googleToken ? (
                      <span className="text-emerald-700">Connected: <span className="underline">{googleUser?.email}</span></span>
                    ) : (
                      <span>Connect your Google account to synchronize consultations</span>
                    )}
                  </p>
                </div>
              </div>
              
              <div>
                {googleToken ? (
                  <button 
                    onClick={handleGoogleSignOut}
                    className="bg-white border border-gray-200 text-red-600 hover:bg-gray-50 px-4 py-2 rounded-md text-sm font-medium transition-colors"
                    id="google-disconnect-btn"
                  >
                    Disconnect Calendar
                  </button>
                ) : (
                  <button 
                    onClick={handleGoogleSignIn}
                    className="bg-white border border-gray-200 hover:bg-gray-50 text-gray-900 px-4 py-2 rounded-md text-sm font-medium transition-colors flex items-center gap-2"
                    id="google-connect-btn"
                  >
                    <div className="w-4 h-4 shrink-0 flex items-center justify-center">
                      <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style={{ display: 'block' }}>
                        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
                      </svg>
                    </div>
                    Connect Google Calendar
                  </button>
                )}
              </div>
            </div>

            {/* Split Grid Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 sm:gap-8">
              
              {/* Column 1: Live Schedule Calendar Scheduler */}
              <div className="lg:col-span-3 bg-white border border-gray-200 rounded-2xl p-5 sm:p-6 shadow-xs space-y-5">
                <div className="flex items-center justify-between border-b border-gray-200/60 pb-3">
                  <div>
                    <h3 className="text-xs sm:text-sm font-semibold text-gray-900 ">Schedule Placement consultation</h3>
                    <p className="text-[9.5px] font-extrabold text-gray-500  mt-0.5">Push slots directly to Google Calendar API</p>
                  </div>
                  <span className="text-base select-none">✏️</span>
                </div>

                <form onSubmit={requestCreateEventConfirmation} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Session Summary Title */}
                    <div className="space-y-1.5">
                      <label className="text-[9.5px] font-medium text-sm text-gray-900 text-gray-500">Event Title Summary</label>
                      <input 
                        type="text" 
                        value={scheduleSummary}
                        onChange={(e) => setScheduleSummary(e.target.value)}
                        placeholder="e.g. Meta L6 PM Resume Vetting"
                        className="w-full bg-gray-50 border border-gray-200 focus:border-gray-800 focus:bg-white rounded-xl px-3.5 py-3 text-xs font-semibold text-gray-900 outline-none transition-all"
                        required
                      />
                    </div>

                    {/* Target Seeker Participant Email */}
                    <div className="space-y-1.5">
                      <label className="text-[9.5px] font-medium text-sm text-gray-900 text-gray-500">Seeker Attendee Email (Google Sync)</label>
                      <input 
                        type="email" 
                        value={scheduleAttendee}
                        onChange={(e) => setScheduleAttendee(e.target.value)}
                        placeholder="e.g. candidate@gmail.com"
                        className="w-full bg-gray-50 border border-gray-200 focus:border-gray-800 focus:bg-white rounded-xl px-3.5 py-3 text-xs font-semibold text-gray-900 outline-none transition-all"
                      />
                    </div>
                  </div>

                  {/* Description Box */}
                  <div className="space-y-1.5">
                    <label className="text-[9.5px] font-medium text-sm text-gray-900 text-gray-500">Syllabus Details (Description)</label>
                    <textarea 
                      value={scheduleDesc}
                      onChange={(e) => setScheduleDesc(e.target.value)}
                      rows={2}
                      className="w-full bg-gray-50 border border-gray-200 focus:border-gray-800 focus:bg-white rounded-xl px-3.5 py-3 text-xs font-semibold text-gray-900 outline-none transition-all resize-none"
                    />
                  </div>

                  {/* Date & Start/End time */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[9.5px] font-medium text-sm text-gray-900 text-gray-500">Target Date</label>
                      <input 
                        type="date" 
                        value={scheduleDate}
                        onChange={(e) => setScheduleDate(e.target.value)}
                        className="w-full bg-gray-50 border border-gray-200 focus:border-gray-800 focus:bg-white rounded-xl px-3.5 py-3 text-xs font-semibold text-gray-900 outline-none transition-all"
                        required
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[9.5px] font-medium text-sm text-gray-900 text-gray-500">Start Time</label>
                      <input 
                        type="time" 
                        value={scheduleStartTime}
                        onChange={(e) => setScheduleStartTime(e.target.value)}
                        className="w-full bg-gray-50 border border-gray-200 focus:border-gray-800 focus:bg-white rounded-xl px-3.5 py-3 text-xs font-semibold text-gray-900 outline-none transition-all"
                        required
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[9.5px] font-medium text-sm text-gray-900 text-gray-500">End Time</label>
                      <input 
                        type="time" 
                        value={scheduleEndTime}
                        onChange={(e) => setScheduleEndTime(e.target.value)}
                        className="w-full bg-gray-50 border border-gray-200 focus:border-gray-800 focus:bg-white rounded-xl px-3.5 py-3 text-xs font-semibold text-gray-900 outline-none transition-all"
                        required
                      />
                    </div>
                  </div>

                  <button 
                    type="submit"
                    disabled={!googleToken}
                    className="w-full bg-gray-900 hover:bg-[#035443] disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed text-white py-4 rounded-2xl font-semibold text-xs  transition-all shadow-md shadow-[#046A55]/10 active:scale-95 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>Schedule to Google Calendar</span>
                    <ArrowRight className="w-5 h-5" />
                  </button>
                </form>
              </div>

              {/* Column 2: Live Scheduled Events Feed */}
              <div className="lg:col-span-2 bg-white border border-gray-200 rounded-2xl p-5 sm:p-6 shadow-xs flex flex-col justify-between">
                <div className="space-y-4 w-full h-full flex flex-col">
                  
                  <div className="flex items-center justify-between border-b border-gray-200/60 pb-3 shrink-0">
                    <span className="text-xs font-semibold text-gray-500 uppercase tracking-[0.18em] flex items-center gap-1.5">
                      <Terminal className="w-3.5 h-3.5 text-indigo-500" />
                      Live Feed (Google API List)
                    </span>
                    <span className={`w-2.5 h-2.5 rounded-full select-none ${googleToken ? "bg-emerald-500 animate-pulse" : "bg-red-400"}`} />
                  </div>

                  {/* Upcoming event items */}
                  <div className="flex-1 overflow-y-auto max-h-[340px] space-y-3 min-h-[220px] py-1 text-xs font-semibold" id="live-events-feed-list">
                    {!googleToken ? (
                      <div className="h-full flex flex-col items-center justify-center text-center p-4 space-y-3">
                        <span className="text-3xl select-none">🔒</span>
                        <p className="text-xs font-semibold text-gray-500 ">No Active Connection Detected</p>
                        <p className="text-xs text-gray-900/50 max-w-xs font-medium">Coordinate, fetch, and track actual consultation sessions directly from your primary Google Account.</p>
                      </div>
                    ) : isLoadingEvents ? (
                      <div className="h-full flex flex-col items-center justify-center text-center p-4 space-y-2">
                        <RefreshCw className="w-6 h-6 text-gray-900 animate-spin" />
                        <p className="text-xs font-medium text-gray-900 ">Syncing events via Google API...</p>
                      </div>
                    ) : calendarEvents.length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center text-center p-4 space-y-2">
                        <span className="text-2xl select-none">✨</span>
                        <p className="text-xs font-medium text-gray-500 ">No Scheduled Events</p>
                        <p className="text-xs text-gray-900/50 font-medium max-w-xxs">No upcoming consultation slots slots detected for the next 30 days. Use the left scheduler panel to write one.</p>
                      </div>
                    ) : (
                      calendarEvents.map((event) => {
                        const startDt = event.start.dateTime ? new Date(event.start.dateTime) : null;
                        const dateString = startDt ? startDt.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }) : 'All-Day';
                        const timeString = startDt ? startDt.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) : '';
                        
                        return (
                          <div key={event.id} className="bg-gray-50/80 p-3.5 rounded-2xl border border-gray-200/40 space-y-2 transition-all hover:bg-white hover:border-gray-800/25">
                            <div className="flex items-start justify-between gap-3">
                              <h4 className="text-[12.5px] font-semibold text-gray-900 truncate leading-tight">{event.summary || "Consultation Prep"}</h4>
                              <span className="shrink-0 bg-gray-900/10 text-gray-900 px-2 py-0.5 rounded text-[8.5px] font-medium text-sm text-gray-900">
                                {dateString}
                              </span>
                            </div>
                            
                            {event.description && (
                              <p className="text-[10.5px] text-gray-900/50 font-medium line-clamp-1 italic text-left">
                                "{event.description}"
                              </p>
                            )}
                            
                            <div className="flex items-center justify-between gap-4 text-xs font-medium text-xs text-gray-500 uppercase tracking-wide border-t border-gray-200/50 pt-2">
                              <span>⏰ {timeString || "All-Day"}</span>
                              {event.attendees && event.attendees.length > 0 && (
                                <span className="truncate max-w-[120px]">👥 {event.attendees[0].email}</span>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>

            </div>

            {/* Google Meet Manager Integration Panel */}
            <div className="mt-8 max-w-3xl">
              <GoogleMeetManager 
                onMeetTokenUpdate={setGoogleMeetToken}
                autoAttachToCalendar={autoMeetLink}
                onToggleAutoAttach={setAutoMeetLink}
              />
            </div>
          </motion.div>
        )}

        {/* =========================================
            TAB 5: GMAIL WORKSPACE CORRESPONDENCE INBOX
            ========================================= */}
        {activeTab === "gmail" && (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6 sm:space-y-8"
            id="tab-content-gmail"
          >
            {/* Top Integration Control Box */}
            <div className="bg-white border border-gray-200 rounded-xl p-5 sm:p-6 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xl">📨</span>
                  <h3 className="text-sm sm:text-base font-semibold text-gray-900 ">Gmail Correspondence Hub</h3>
                </div>
                <p className="text-xs font-semibold text-gray-500  leading-relaxed">
                  Connect your business Gmail account to sync, read, and compose candidate intake ticket responses in real-time.
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {googleGmailToken ? (
                  <>
                    <button 
                      onClick={() => setShowComposeModal(true)}
                      className="bg-gray-900 hover:bg-[#035443] text-white px-4 py-2.5 rounded-xl font-semibold text-xs  active:scale-95 transition-all text-center flex items-center justify-center gap-2 cursor-pointer"
                      id="gmail-compose-trigger"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Compose Mail
                    </button>
                    <button 
                      onClick={() => loadEmails(googleGmailToken)}
                      disabled={isLoadingEmails}
                      className="bg-white border border-gray-200 hover:bg-gray-50 text-gray-900/75 p-2.5 rounded-xl text-center active:scale-95 transition-all flex items-center justify-center cursor-pointer"
                      title="Reload Inbox Feed"
                      id="gmail-refresh-btn"
                    >
                      <RefreshCw className={`w-4 h-4 ${isLoadingEmails ? 'animate-spin' : ''}`} />
                    </button>
                    <button 
                      onClick={handleGoogleGmailSignOut}
                      className="bg-red-50 hover:bg-red-100/60 text-red-600 border border-red-100 px-4 py-2.5 rounded-xl font-semibold text-xs  active:scale-95 transition-colors cursor-pointer"
                      id="gmail-disconnect-btn"
                    >
                      Disconnect
                    </button>
                  </>
                ) : (
                  <button 
                    onClick={handleGoogleGmailSignIn}
                    className="bg-gray-900 hover:bg-[#035443] text-white px-5 py-3 rounded-xl font-semibold text-xs  active:scale-95 transition-all flex items-center gap-2 cursor-pointer"
                    id="gmail-connect-btn"
                  >
                    <Mail className="w-4 h-4" />
                    Connect Google Gmail
                  </button>
                )}
              </div>
            </div>

            {/* Main content viewport: Split Pane on Desktop (left: List, right: Details) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 balance-row">
              {/* Left Pane: Inbox message feed (cols 5) */}
              <div className="lg:col-span-5 bg-white border border-gray-200 rounded-xl p-5 space-y-4 shadow-xs flex flex-col h-[550px] overflow-hidden">
                <div className="flex items-center justify-between border-b border-gray-200 pb-3 shrink-0">
                  <h4 className="text-xs font-medium tracking-normal text-gray-900 uppercase">Correspondence Stream</h4>
                  {googleGmailToken && (
                    <span className="bg-emerald-50 text-gray-900 text-[8px] font-medium text-sm text-gray-900 px-2 py-0.5 rounded border border-emerald-100 shrink-0">
                      Live Vetted Feed
                    </span>
                  )}
                </div>

                <div className="flex-1 overflow-y-auto space-y-3 pr-1 scrollbar-thin">
                  {!googleGmailToken ? (
                    <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-3 font-sans">
                      <div className="w-12 h-12 rounded-full bg-gray-50 flex items-center justify-center text-xl text-gray-400 mx-auto">
                        🔒
                      </div>
                      <p className="text-xs font-semibold text-gray-900/50 max-w-xs leading-relaxed mx-auto">
                        Gmail security auth required. Please trigger "Connect Google Gmail" above to fetch messages matching candidate queries automatically.
                      </p>
                    </div>
                  ) : isLoadingEmails ? (
                    <div className="h-full flex flex-col items-center justify-center space-y-2 py-10">
                      <RefreshCw className="w-7 h-7 text-gray-900 animate-spin mx-auto" />
                      <p className="text-xs font-medium text-xs text-gray-500 uppercase tracking-wide text-center">Scanning Gmail Resources...</p>
                    </div>
                  ) : gmailEmails.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-3 font-sans font-sans">
                      <div className="w-12 h-12 rounded-full bg-emerald-50 flex items-center justify-center text-lg text-emerald-600 mx-auto">
                        📬
                      </div>
                      <p className="text-xs font-semibold text-gray-900/50 max-w-xs leading-relaxed mx-auto">
                        No recent matching candidate emails found containing keyword "HIDI" in your feed. Ensure you have emails sent from HIDI or candidates.
                      </p>
                    </div>
                  ) : (
                    gmailEmails.map((email) => {
                      const isSelected = selectedEmail?.id === email.id;
                      return (
                        <div 
                          key={email.id}
                          onClick={() => setSelectedEmail(email)}
                          className={`p-3.5 rounded-2xl border text-left cursor-pointer transition-all ${
                            isSelected 
                              ? "bg-emerald-50/50 border-gray-800/30 shadow-xs" 
                              : "bg-white border-gray-200 hover:bg-gray-50/60"
                          }`}
                        >
                          <div className="flex justify-between items-start gap-2 mb-1.5">
                            <span className="text-xs font-semibold text-gray-900 truncate max-w-[140px] leading-none uppercase">
                              {email.sender.split("<")[0].trim() || "Unknown"}
                            </span>
                            <span className="text-[8px] font-semibold text-gray-500  shrink-0 bg-gray-50 px-1.5 py-0.5 rounded">
                              {email.date}
                            </span>
                          </div>
                          <h5 className="text-xs font-extrabold text-gray-900 line-clamp-1 mb-1">{email.subject}</h5>
                          <p className="text-xs text-gray-500 line-clamp-2 leading-normal">{email.snippet}</p>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Right Pane: Message Viewer & Dispatcher (cols 7) */}
              <div className="lg:col-span-7 bg-white border border-gray-200 rounded-xl p-5 sm:p-6 shadow-xs flex flex-col h-[550px] overflow-hidden">
                {!selectedEmail ? (
                  <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-3 font-sans">
                    <div className="w-16 h-16 rounded-full bg-gray-50 flex items-center justify-center text-2xl mx-auto">
                      📂
                    </div>
                    <p className="text-xs font-semibold text-gray-500 max-w-sm leading-relaxed  mx-auto font-sans">
                      Select a message from the Left Correspondence feed stream to read, write responses, and approve candidate intakes.
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col h-full overflow-hidden space-y-4">
                    {/* Header profile info */}
                    <div className="border-b border-gray-200 pb-4 shrink-0 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="space-y-0.5">
                          <p className="text-xs font-semibold text-gray-500  text-left">SENDER IDENTITY</p>
                          <h4 className="text-xs sm:text-sm font-semibold text-gray-900 text-left">{selectedEmail.sender}</h4>
                        </div>
                        <span className="text-xs font-medium text-gray-500">{selectedEmail.date}</span>
                      </div>
                      
                      <div className="space-y-0.5">
                        <p className="text-xs font-semibold text-gray-500  text-left">SUBJECT</p>
                        <h4 className="text-xs sm:text-sm font-extrabold text-gray-900 text-left">{selectedEmail.subject}</h4>
                      </div>
                    </div>

                    {/* Email body (snippet context) */}
                    <div className="flex-1 bg-gray-50 rounded-2xl p-4 overflow-y-auto text-xs text-gray-900/80 leading-relaxed font-sans border border-gray-200/30 select-all text-left">
                      <p className="font-extrabold text-[9.5px] uppercase text-gray-500 tracking-normal mb-2.5 bg-white/60 inline-block px-2 py-0.5 rounded border border-gray-100">
                        Received Snippet Context
                      </p>
                      <div className="whitespace-pre-wrap">{selectedEmail.snippet}</div>
                    </div>

                    {/* Quick Response text area with send button */}
                    <div className="space-y-3 pt-2 border-t border-gray-200 shrink-0">
                      <textarea
                        rows={3}
                        value={replyMessageText}
                        onChange={(e) => setReplyMessageText(e.target.value)}
                        placeholder={`Draft reply directly to ${selectedEmail.sender.split("<")[0].trim()}...`}
                        className="w-full bg-gray-50 border border-gray-200 focus:border-gray-800 focus:bg-white rounded-2xl p-4 text-xs font-medium text-gray-900 placeholder:text-gray-500 outline-none transition-all resize-none"
                      />
                      <div className="flex justify-between items-center gap-4">
                        <p className="text-xs font-semibold text-gray-900/35  leading-relaxed text-left">
                          ⚡ Dispatches dynamic verified HTML template to target inbox.
                        </p>
                        <button 
                          onClick={handleSendGmailReply}
                          disabled={isSendingReply}
                          className="bg-gray-900 hover:bg-[#035443] disabled:opacity-55 text-white py-2.5 px-5 rounded-xl font-semibold text-xs  active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer shrink-0"
                        >
                          {isSendingReply ? (
                            <>
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              Routing...
                            </>
                          ) : (
                            <>
                              <Send className="w-3.5 h-3.5" />
                              Send Reply
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {/* =========================================
            SUCCESS SCORE SYSTEM COMPLIANT PANEL
            ========================================= */}
        {activeTab === "success" && (
          <motion.div 
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6 max-w-4xl text-left"
          >
            <div>
              <h2 className="text-xl font-semibold text-gray-900 uppercase tracking-tight">HIDI Success Milestone Metric</h2>
              <p className="text-xs font-semibold text-gray-400 ">Audited outcomes replacing traditional star ratings</p>
            </div>
            
            <div className="bg-white p-7 sm:p-10 rounded-2xl border border-gray-100 flex flex-col md:flex-row items-center gap-8 shadow-xs">
              <div className="w-36 h-36 shrink-0 relative flex items-center justify-center bg-gray-900/5 border-[5px] border-gray-800 rounded-full">
                <div className="text-center">
                  <span className="text-4xl font-semibold text-gray-900">98%</span>
                  <p className="text-[8px] font-semibold text-emerald-600  mt-1">SCORE CODE</p>
                </div>
              </div>
              <div className="space-y-4">
                <span className="bg-emerald-50 text-gray-900 text-xs font-medium uppercase tracking-wide text-gray-500 px-2 py-1 rounded border border-emerald-100">Milestones Active & Verified</span>
                <h3 className="text-base font-medium uppercase tracking-wide text-gray-500 text-gray-900">Audited relational job placement milestones</h3>
                <p className="text-xs text-gray-900/65 leading-relaxed font-semibold">
                  HIDI eliminates standard buyer-seller star ratings in favor of vetted transition results: approved visa submissions, corporate sponsored job placement letters, and case-study document blueprint downloads.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white p-6 rounded-2xl border border-gray-200 space-y-4">
                <h4 className="text-xs font-medium uppercase tracking-wide text-gray-500 text-gray-400 tracking-normal">Scoring Variables Matrix</h4>
                <div className="space-y-3.5">
                  {[
                    { label: "Successful Visa Pass Checklist", val: "+40% Weight", done: true },
                    { label: "Valid Enterprise Contract Sponsor", val: "+30% Weight", done: true },
                    { label: "Document Blueprint downloads (Min 10)", val: "+20% Weight", done: true },
                    { label: "Vetting consultation client feedback (Min 4.8)", val: "+10% Weight", done: true }
                  ].map((it, idx) => (
                    <div key={idx} className="flex justify-between items-center text-xs font-medium">
                      <span className="text-gray-900/70">{it.label}</span>
                      <span className="text-gray-900 font-mono">{it.val}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="bg-white p-6 rounded-2xl border border-gray-200 space-y-3">
                <h4 className="text-xs font-medium uppercase tracking-wide text-gray-500 text-gray-400 tracking-normal">Active Trust Status</h4>
                <p className="text-xs text-gray-900/65 leading-relaxed font-semibold">Maintain a score above 80% to keep your document blueprints unlocked for candidate discovery and hold high booking priority.</p>
                <div className="bg-gray-100/5 p-3 rounded-xl border border-gray-200/10 flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-gray-600 shrink-0" />
                  <span className="text-xs font-medium text-gray-500 text-gray-900">Tier 1 Expert Profile</span>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* =========================================
            STRIPE CONNECT PAYOUT VAULT
            ========================================= */}
        {activeTab === "payouts" && (
          <motion.div 
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6 max-w-4xl text-left"
          >
            <div>
              <h2 className="text-xl font-semibold text-gray-900 uppercase tracking-tight">Stripe Payout Hub</h2>
              <p className="text-xs font-semibold text-gray-400 ">Withdraw and manage job placement consultation earnings securely</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-gray-900 text-white p-7 rounded-xl md:col-span-1 flex flex-col justify-between shadow-sm relative overflow-hidden">
                <div className="space-y-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-gray-500 text-gray-600 tracking-normal">Available Balance</p>
                  <h3 className="text-3xl font-semibold">$450.00 USD</h3>
                </div>
                <button 
                  onClick={() => triggerToast("🟢 Payout dispatched to connected Stripe account!")}
                  className="mt-8 bg-gray-100 hover:bg-gray-100/90 text-white font-semibold py-3 rounded-xl text-xs  w-full cursor-pointer transition-all"
                >
                  Withdraw to Stripe
                </button>
              </div>

              <div className="bg-white rounded-xl p-6 border border-gray-200 md:col-span-2 space-y-4 shadow-xs">
                <h4 className="text-xs font-medium uppercase tracking-wide text-gray-500 text-gray-400 tracking-normal border-b border-gray-50 pb-2">Completed transfer ledger</h4>
                <div className="space-y-3 font-semibold text-xs divide-y divide-gray-50">
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-400">June 15, 2026</span>
                    <span>Stripe Payout initiated</span>
                    <span className="text-gray-900 font-mono font-semibold">$350.00</span>
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-400">June 02, 2026</span>
                    <span>Stripe Payout initiated</span>
                    <span className="text-gray-900 font-mono font-semibold">$600.00</span>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* =========================================
            TRUST VERIFICATION CENTER (HIDI VETTED BADGING)
            ========================================= */}
        {activeTab === "verification" && (
          <motion.div 
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6 max-w-2xl text-left"
          >
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-xl font-bold text-[#0B2530] uppercase tracking-tight">Expert Verification Center</h2>
                {(userProfile?.profile_verified || vettedStatus === "approved") && (
                  <VerifiedBadge size="sm" showTooltip={true} />
                )}
              </div>
              <p className="text-xs font-semibold text-gray-400">Request and manage your official standard HIDI Vetted status</p>
            </div>

            {/* Current Status Banner */}
            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
              <div className="p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Vetting Account Status</span>
                  <span className={`px-2.5 py-1 rounded text-xs font-bold uppercase tracking-wide ${
                    vettedStatus === "approved" 
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200" 
                      : vettedStatus === "pending"
                      ? "bg-amber-50 text-amber-700 border border-amber-200 animate-pulse"
                      : vettedStatus === "rejected"
                      ? "bg-red-50 text-red-700 border border-red-200"
                      : "bg-gray-100 text-gray-600 border border-gray-200"
                  }`}>
                    {vettedStatus === "approved" && "Vetted & Approved"}
                    {vettedStatus === "pending" && "Pending Review"}
                    {vettedStatus === "rejected" && "Verification Rejected"}
                    {vettedStatus === "not_requested" && "Standard Partner"}
                  </span>
                </div>

                {vettedStatus === "approved" && (
                  <div className="flex items-start gap-3 bg-emerald-50/75 text-emerald-800 p-4 rounded-xl border border-emerald-100 animate-fade-in">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="text-xs">
                      <p className="font-bold uppercase tracking-wide text-emerald-900">HIDI Vetted Profile: Active</p>
                      <p className="text-emerald-700 mt-1">Your passport identity records, official corporate sponsorship documents, and past relocation filings match perfectly. Your golden checkmark is now live across the platform!</p>
                    </div>
                  </div>
                )}

                {vettedStatus === "pending" && (
                  <div className="flex items-start gap-3 bg-amber-50 text-amber-800 p-4 rounded-xl border border-amber-100 animate-fade-in">
                    <Clock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                    <div className="text-xs">
                      <p className="font-bold uppercase tracking-wide text-amber-900">Vetting Under Review</p>
                      <p className="text-amber-700 mt-1">Our Trust & Safety compliance team is reviewing your uploaded credentials. Vetting audits are typically processed within 24 hours.</p>
                    </div>
                  </div>
                )}

                {vettedStatus === "rejected" && (
                  <div className="flex items-start gap-3 bg-red-50 text-red-800 p-4 rounded-xl border border-red-100 animate-fade-in">
                    <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                    <div className="text-xs">
                      <p className="font-bold uppercase tracking-wide text-red-900">Vetting Request Denied</p>
                      <p className="text-red-700 mt-1">Your submission could not be approved because your uploaded proof document is blurred, incomplete, or fails to verify your corporate sponsorship. Please re-submit clear documents.</p>
                    </div>
                  </div>
                )}

                {vettedStatus === "not_requested" && (
                  <div className="flex items-start gap-3 bg-gray-50 text-gray-700 p-4 rounded-xl border border-gray-200">
                    <Award className="w-5 h-5 text-gray-500 shrink-0 mt-0.5" />
                    <div className="text-xs">
                      <p className="font-bold uppercase tracking-wide text-gray-900">Get Standard HIDI Vetted</p>
                      <p className="text-gray-500 mt-1">Earn the vetted badge to show seekers you are a verified global mobility expert. Unlock higher marketplace exposure, unlimited career blueprint uploads, and premium consultation pricing.</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Requirements & Submission Form */}
              <div className="border-t border-gray-100 p-6 bg-gray-50/50">
                {vettedStatus === "not_requested" && (
                  <form onSubmit={handleSubmitVettingRequest} className="space-y-4 text-xs">
                    <h3 className="text-sm font-semibold text-gray-800">Submit Vetting Credentials</h3>
                    
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {/* Vetting Track */}
                      <div className="space-y-1 text-left">
                        <label className="font-bold text-gray-600 uppercase tracking-wide">Target Vetting Track</label>
                        <select 
                          value={vettingTrack}
                          onChange={(e) => setVettingTrack(e.target.value)}
                          className="w-full bg-white border border-gray-200 rounded-lg p-2.5 font-medium text-gray-800 focus:outline-none focus:ring-1 focus:ring-[#046A55] transition-colors"
                        >
                          <option value="Tech Nation Visa Guide">Tech Nation Visa (UK)</option>
                          <option value="Skilled Worker Sponsor Tracker">Skilled Worker Sponsor (UK)</option>
                          <option value="O-1 / H-1B Talent Transfer">O-1 / H-1B Transfer (US)</option>
                          <option value="Canada Express Entry Pathway">Canada Express Entry</option>
                        </select>
                      </div>

                      <div className="space-y-1 text-left sm:col-span-1">
                        <FileUpload
                          label="Proof of Relocation Success"
                          accept=".pdf,.png,.jpg,.jpeg,.docx"
                          onFileSelect={(file) => {
                            setVettingProofFile(file);
                            setVettingProofName(file.name);
                            triggerToast(`📂 Attached: ${file.name}`);
                          }}
                        />
                        {vettingProofName && (
                          <p className="text-[10px] font-semibold text-emerald-700 truncate">{vettingProofName}</p>
                        )}
                      </div>
                    </div>

                    {/* Qualifications / Brief Note */}
                    <div className="space-y-1 text-left">
                      <label className="font-bold text-gray-600 uppercase tracking-wide">Relocation & Expert Narrative</label>
                      <textarea 
                        required
                        value={vettingNotes}
                        onChange={(e) => setVettingNotes(e.target.value)}
                        placeholder="Briefly summarize your relocation journey (e.g. 'Successfully obtained Tech Nation endorsement from India in 2024. Now advising and vetting PM candidates.')"
                        className="w-full bg-white border border-gray-200 rounded-lg p-3 font-medium text-gray-800 min-h-[90px] resize-none focus:outline-none focus:ring-1 focus:ring-[#046A55] transition-colors"
                      />
                    </div>

                    <button 
                      type="submit"
                      disabled={isSubmittingVetting}
                      className="w-full bg-[#0B2530] text-white py-3 px-6 rounded-lg font-bold text-xs uppercase tracking-wide hover:bg-opacity-90 transition-colors flex items-center justify-center gap-2"
                    >
                      {isSubmittingVetting ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          Uploading & Submitting...
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4" />
                          Submit Standard Vetting Request
                        </>
                      )}
                    </button>
                  </form>
                )}

                {vettedStatus === "pending" && (
                  <div className="space-y-4 text-xs animate-fade-in">
                    <div className="bg-white p-4 rounded-lg border border-gray-200 text-left space-y-2.5">
                      <h4 className="font-bold text-gray-800">Submission Details</h4>
                      <div className="grid grid-cols-2 gap-2 text-[11px]">
                        <span className="text-gray-400">Selected Track:</span>
                        <span className="font-semibold text-gray-800">{vettingTrack}</span>
                        <span className="text-gray-400">Attached Proof:</span>
                        <span className="font-semibold text-emerald-700 font-mono truncate">{vettingProofName}</span>
                      </div>
                      <div className="text-[11px] pt-1.5 border-t border-gray-100">
                        <span className="text-gray-400 block mb-1">Expert Narrative:</span>
                        <p className="italic text-gray-600 bg-gray-50 p-2 rounded">{vettingNotes || "No narrative note attached."}</p>
                      </div>
                    </div>

                    {isAdminUser && activeVerificationId && (
                      <div className="border border-amber-200 bg-amber-50/50 rounded-lg p-4 text-left space-y-3">
                        <div className="flex items-center gap-2 text-amber-900">
                          <Terminal className="w-4 h-4 text-amber-600" />
                          <span className="font-bold uppercase tracking-wider text-[10px]">Admin Compliance Review</span>
                        </div>
                        <p className="text-[11px] text-amber-700 leading-normal">Approve or decline this HIDI Vetting request. Approval grants the verified badge on the guide profile.</p>
                        
                        <div className="grid grid-cols-2 gap-2">
                          <button 
                            onClick={async () => {
                              try {
                                await reviewVerificationRequest(activeVerificationId, googleUser?.uid || auth.currentUser?.uid || "", "approved");
                                handleUpdateVettedStatus("approved");
                                triggerToast("🎉 HIDI Vetted Status GRANTED!");
                              } catch (err: any) {
                                triggerToast(`❌ ${err?.message || "Approval failed"}`);
                              }
                            }}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2 px-3 rounded text-[10px] uppercase tracking-wider transition-colors"
                          >
                            Approve Request
                          </button>
                          <button 
                            onClick={async () => {
                              try {
                                await reviewVerificationRequest(activeVerificationId, googleUser?.uid || auth.currentUser?.uid || "", "rejected", "Documents incomplete or unverifiable");
                                handleUpdateVettedStatus("rejected");
                                triggerToast("⚠️ Vetting Request DECLINED!");
                              } catch (err: any) {
                                triggerToast(`❌ ${err?.message || "Decline failed"}`);
                              }
                            }}
                            className="bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-3 rounded text-[10px] uppercase tracking-wider transition-colors"
                          >
                            Decline Request
                          </button>
                        </div>
                      </div>
                    )}

                    {!isAdminUser && (
                      <p className="text-[11px] text-gray-500 bg-white border border-gray-200 rounded-lg p-3">
                        Trust & Safety typically reviews submissions within 24 hours. You will see your HIDI Vetted badge here once approved.
                      </p>
                    )}
                  </div>
                )}

                {vettedStatus === "approved" && (
                  <div className="space-y-4 text-xs animate-fade-in">
                    <div className="bg-emerald-50/50 p-4 rounded-lg border border-emerald-100 text-left space-y-2.5">
                      <div className="flex items-center gap-2 text-emerald-900">
                        <Award className="w-4 h-4 text-emerald-600" />
                        <span className="font-bold">Active Benefits Unlocked</span>
                      </div>
                      <ul className="space-y-1.5 list-disc pl-4 text-gray-700 text-[11px]">
                        <li>Standard verified profile badge active globally.</li>
                        <li><strong>HIDI Plus Commission</strong> Tier downscale capabilities ready.</li>
                        <li>High exposure placement on the seeker discover hub directory.</li>
                        <li>Credentials validated: <span className="font-mono font-bold text-gray-900">{vettingTrack}</span></li>
                      </ul>
                    </div>

                    <button 
                      onClick={() => {
                        handleUpdateVettedStatus("not_requested");
                        setVettingProofName("");
                        setVettingNotes("");
                        triggerToast("🔄 Sandbox Mode: Vetting status reset successfully.");
                      }}
                      className="w-full bg-white hover:bg-gray-50 text-gray-600 border border-gray-300 py-2 rounded-lg font-bold text-[10px] uppercase tracking-wider transition-colors"
                    >
                      Reset Verification State (Test Flow)
                    </button>
                  </div>
                )}

                {vettedStatus === "rejected" && (
                  <div className="text-xs space-y-3">
                    <button 
                      onClick={() => {
                        handleUpdateVettedStatus("not_requested");
                        triggerToast("🔄 State reset. Please provide clean verification materials.");
                      }}
                      className="w-full bg-[#0B2530] text-white py-3 px-6 rounded-lg font-bold text-xs uppercase tracking-wide hover:bg-opacity-90 transition-colors"
                    >
                      Re-submit New Vetting Request
                    </button>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {/* =========================================
            EXPERT PREFERENCES & SETTINGS MODULE
            ========================================= */}
        {activeTab === "settings" && (
          <motion.div 
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6 max-w-3xl text-left"
          >
            <div>
              <h2 className="text-2xl font-bold text-[#0B2530] uppercase tracking-tight">Creator Toolkit Utilities</h2>
              <p className="text-sm font-medium text-[#0B2530]/60 mt-1">Manage feature utilities, bio limits, and premium syncs.</p>
            </div>

            {/* Profile Bio Editor (Tiered Logic limits) */}
            <div className="bg-white p-6 sm:p-8 rounded-xl border border-gray-200 space-y-4 shadow-sm">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                 <h3 className="text-base font-bold text-[#0B2530]">TextExpansion Limit</h3>
                 {isPlusSubscriber ? (
                   <span className="bg-[#7C3AED]/10 text-[#7C3AED] px-3 py-1 rounded-full text-xs font-bold leading-none">Limit: 5,000 characters</span>
                 ) : (
                   <span className="bg-gray-100 text-gray-600 px-3 py-1 rounded-full text-xs font-bold leading-none">Limit: 280 characters</span>
                 )}
              </div>
              
              <div className="space-y-2 relative pt-2">
                <label className="text-xs font-bold text-[#0B2530]/70 uppercase tracking-wide">Public Biography & Strategy Summary</label>
                <textarea 
                  value={bioText}
                  onChange={(e) => {
                    if (e.target.value.length <= charLimit) {
                       setBioText(e.target.value);
                    }
                  }}
                  className="w-full bg-[#F8F9FA] border border-gray-200 rounded-lg px-4 py-4 text-sm font-medium text-[#0B2530] min-h-[140px] resize-none focus:outline-none focus:border-[#046A55] focus:ring-1 focus:ring-[#046A55] transition-colors"
                />
                <div className={`absolute bottom-6 right-4 text-xs font-bold ${bioText.length >= charLimit ? "text-red-500" : "text-[#0B2530]/50"}`}>
                  {bioText.length} / {charLimit}
                </div>
              </div>

              {!isPlusSubscriber && bioText.length >= 280 && (
                <p className="text-xs font-medium text-amber-600 mt-2 bg-amber-50 p-2 rounded">
                   To unlock detailed TextExpansion strategies for seekers (up to 5,000 chars), upgrade to HIDI Plus.
                </p>
              )}

              <button 
                onClick={() => triggerToast("🟢 Expert strategy summary saved!")}
                className="bg-[#0B2530] text-white py-2.5 px-6 rounded font-bold text-sm hover:bg-[#0B2530]/90 transition-colors shadow-sm"
              >
                Save Biography
              </button>
            </div>

            {/* Async Media Upload Track */}
            <div className="bg-white p-6 sm:p-8 rounded-xl border border-gray-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                 <h3 className="text-base font-bold text-[#0B2530]">Async Media Intros</h3>
                 {isPlusSubscriber ? (
                   <span className="bg-[#7C3AED]/10 text-[#7C3AED] px-3 py-1 rounded-full text-xs font-bold leading-none">HD Cap: {videoLimitLabel}</span>
                 ) : (
                   <span className="bg-gray-100 text-gray-600 px-3 py-1 rounded-full text-xs font-bold leading-none">Standard Cap: {videoLimitLabel}</span>
                 )}
              </div>
              
              <div className="py-4">
                <label className="text-xs font-bold text-[#0B2530]/70 uppercase tracking-wide mb-3 block">Upload Video Pitch Track</label>
                <div className="border-2 border-dashed border-gray-300 rounded-xl p-8 bg-[#F8F9FA] flex flex-col items-center justify-center text-center cursor-pointer hover:border-[#046A55] transition-colors group">
                    <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center shadow-sm mb-4 text-gray-400 group-hover:text-[#046A55] transition-colors">
                      <FolderUp className="w-6 h-6" />
                    </div>
                    <p className="text-sm font-bold text-[#0B2530] mb-1">Drag and drop your video file</p>
                    <p className="text-xs font-medium text-[#0B2530]/60 mb-4">MP4, MOV encoded to {videoLimitLabel}</p>
                    
                    <button onClick={(e) => {
                       e.stopPropagation();
                       if (!isPlusSubscriber) {
                          triggerToast("❌ Media exceeds 50MB fallback tier! Verify length or upgrade to Plus for 1GB capabilities.");
                       } else {
                          triggerToast("🟢 1GB Async pitch processed perfectly!");
                       }
                    }} className="bg-[#white] border border-gray-200 text-[#0B2530] px-4 py-2 rounded text-sm font-bold shadow-sm hover:bg-gray-50">
                       Browse Files
                    </button>
                </div>
              </div>
            </div>

            {/* Edit Button Safe-Gate Simulator */}
            <div className="bg-white p-6 sm:p-8 rounded-xl border border-gray-200 shadow-sm space-y-4">
              <div className="border-b border-gray-100 pb-3 mb-4">
                 <h3 className="text-base font-bold text-[#0B2530]">Live Architecture Timeline</h3>
                 <p className="text-xs font-medium text-gray-500 mt-1">Review active published blueprints</p>
              </div>

              <div className="border border-gray-100 rounded-lg p-5 bg-[#F8F9FA] flex items-center justify-between">
                <div>
                   <h4 className="text-sm font-bold text-[#0B2530]">Senior Data Scientist Cover Blueprint</h4>
                   <p className="text-xs font-medium text-gray-500 mt-0.5">Published 2 minutes ago</p>
                </div>
                <button 
                  onClick={() => triggerToast("✏️ Edit gate opened (Safe-Gate TTL Active)")}
                  className="bg-[#046A55] bg-opacity-10 text-[#046A55] hover:bg-opacity-20 px-4 py-2 rounded text-xs font-bold transition-colors"
                >
                  Undo / Edit Blueprint (4:59)
                </button>
              </div>
            </div>

            <div className="bg-white p-6 sm:p-8 rounded-xl border border-gray-200 shadow-sm">
              <AccountSettings userProfile={userProfile} />
            </div>

          </motion.div>
        )}

      </main>

      {/* =========================================
          MODAL 4 (NEW): COMPOSE EMAIL MODAL (GMAIL HUB)
          ========================================= */}
      <AnimatePresence>
        {showComposeModal && (
          <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-xs flex items-center justify-center z-[130] p-4 animate-fade-in" id="google-compose-email-modal-overlay">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-xl border border-gray-200 w-full max-w-lg overflow-hidden shadow-lg p-6 sm:p-8 space-y-5"
              id="google-compose-email-modal-container"
            >
              <div className="flex items-center justify-between border-b border-gray-200 pb-3">
                <div className="text-left">
                  <h3 className="text-sm sm:text-base font-semibold text-gray-900 ">Compose Brand Communication</h3>
                  <p className="text-[9.5px] font-semibold text-gray-500  mt-0.5">Dispatched securely via connected Gmail account</p>
                </div>
                <button 
                  onClick={() => setShowComposeModal(false)}
                  className="p-1.5 text-gray-500 hover:text-gray-900 hover:bg-gray-50 rounded-xl transition-colors cursor-pointer"
                  title="Close Modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSendNewGmailCompose} className="space-y-4 animate-fade-in" id="google-compose-email-form">
                {/* To Recipient */}
                <div className="space-y-1.5 text-left">
                  <label className="text-[9.5px] font-medium text-sm text-gray-900 text-gray-500">Candidate / Partner Email (To)</label>
                  <input 
                    type="email"
                    required
                    value={composeTo}
                    onChange={(e) => setComposeTo(e.target.value)}
                    placeholder="e.g. candidate@example.com"
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-xs font-semibold text-gray-900 focus:outline-none focus:border-gray-800 transition-colors"
                  />
                </div>

                {/* Subject */}
                <div className="space-y-1.5 text-left">
                  <label className="text-[9.5px] font-medium text-sm text-gray-900 text-gray-500">Subject Header</label>
                  <input 
                    type="text"
                    required
                    value={composeSubject}
                    onChange={(e) => setComposeSubject(e.target.value)}
                    placeholder="e.g. HIDI Vetting Review & Resume Feedback Checklist"
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-xs font-semibold text-gray-900 focus:outline-none focus:border-gray-800 transition-colors"
                  />
                </div>

                {/* Body Content */}
                <div className="space-y-1.5 text-left">
                  <label className="text-[9.5px] font-medium text-sm text-gray-900 text-gray-500">Message Body Context</label>
                  <textarea 
                    rows={6}
                    required
                    value={composeBody}
                    onChange={(e) => setComposeBody(e.target.value)}
                    placeholder="Type your formal candidate feedback message, structural corrections, or mock call calendar links here..."
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-xs font-semibold text-gray-900 focus:outline-none focus:border-gray-800 transition-colors resize-none"
                  />
                </div>

                <div className="flex gap-4 pt-2">
                  <button 
                    type="button"
                    onClick={() => setShowComposeModal(false)}
                    className="flex-1 bg-white border border-gray-200 hover:bg-gray-50 text-gray-900/75 py-3.5 rounded-2xl font-semibold text-xs  transition-all active:scale-95 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit"
                    disabled={isSendingCompose}
                    className="flex-1 bg-gray-900 hover:bg-[#035443] text-white py-3.5 rounded-2xl font-semibold text-xs  transition-all active:scale-95 shadow-lg shadow-[#046A55]/15 cursor-pointer flex items-center justify-center gap-2"
                  >
                    {isSendingCompose ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        Dispatches App...
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        Dispatch Email
                      </>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* =========================================
          MODAL 1: ADD NEW SEEKER TRACKING RECORD
          ========================================= */}
      {/* =========================================
          MODAL 3: GOOGLE CALENDAR CREATION CONFIRMATION DIALOG (MANDATORY)
          ========================================= */}
      <AnimatePresence>
        {showConfirmSchedule && (
          <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-xs flex items-center justify-center z-[130] p-4 animate-fade-in" id="google-confirm-schedule-dialog-overlay">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-xl border border-gray-200 w-full max-w-md shadow-lg p-6 sm:p-8 space-y-6 text-center z-[131]"
              id="google-confirm-schedule-dialog-container"
            >
              <div className="w-16 h-16 rounded-full bg-amber-500/10 border border-amber-500/25 text-amber-600 flex items-center justify-center text-2xl mx-auto animate-pulse">
                ⚠️
              </div>
              
              <div className="space-y-2 text-center">
                <h3 className="text-base sm:text-lg font-semibold text-gray-900 ">Confirm Google Calendar Sync?</h3>
                <p className="text-xs font-medium text-gray-900/65 leading-relaxed">
                  You are scheduling a live Placement Consultation session titled <span className="font-extrabold text-gray-900">"{scheduleSummary}"</span> on <span className="font-extrabold text-gray-900">{scheduleDate}</span> from <span className="font-extrabold text-gray-900">{scheduleStartTime} to {scheduleEndTime}</span>.
                </p>
                <p className="text-xs font-medium text-gray-500  bg-gray-50 p-3 rounded-xl border border-gray-100 italic">
                  This action will dynamically write a new event on your Google Calendar account ({googleUser?.email}).
                </p>
              </div>

              <div className="flex gap-4">
                <button 
                  onClick={() => setShowConfirmSchedule(false)}
                  className="flex-1 bg-white border border-gray-200 hover:bg-gray-50 text-gray-900/75 py-3.5 rounded-2xl font-semibold text-xs  transition-all active:scale-95 cursor-pointer"
                  id="confirm-schedule-cancel-btn"
                >
                  Cancel
                </button>
                <button 
                  onClick={handleConfirmedCreateEvent}
                  className="flex-1 bg-gray-900 hover:bg-[#035443] text-white py-3.5 rounded-2xl font-semibold text-xs  transition-all active:scale-95 shadow-lg shadow-[#046A55]/15 cursor-pointer"
                  id="confirm-schedule-proceed-btn"
                >
                  Confirm & Sync
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showUploadTrack && (
          <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-xs flex items-center justify-center z-[110] p-4" id="upload-track-modal-overlay">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-xl border border-gray-200 w-full max-w-lg overflow-y-auto max-h-[90vh] shadow-lg p-5 sm:p-7 space-y-5"
              id="upload-track-modal-container"
            >
              <div className="flex items-center justify-between border-b border-gray-200 pb-3" id="upload-track-modal-header">
                <div>
                  <h3 className="text-sm sm:text-base font-semibold text-gray-900 ">Host New Seeker Record</h3>
                  <p className="text-[9.5px] font-semibold text-gray-500  mt-0.5">Append customer tracking ledger registry</p>
                </div>
                <button 
                  onClick={() => setShowUploadTrack(false)}
                  className="p-1.5 text-gray-500 hover:text-gray-900 hover:bg-gray-50 rounded-xl transition-colors"
                  title="Close Modal"
                  id="close-upload-track-modal-btn"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleAddTrack} className="space-y-4" id="upload-track-modal-form">
                
                {/* Name */}
                <div className="space-y-1.5">
                  <label className="text-[9.5px] font-medium text-sm text-gray-900 text-gray-500">Seeker Name</label>
                  <input 
                    type="text" 
                    value={newTrackName}
                    onChange={(e) => setNewTrackName(e.target.value)}
                    placeholder="e.g. Liam Henderson"
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-xs font-semibold text-gray-900 focus:outline-none focus:border-gray-800 transition-colors"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  {/* Origin */}
                  <div className="space-y-1.5">
                    <label className="text-[9.5px] font-medium text-sm text-gray-900 text-gray-500">Origin Country</label>
                    <input 
                      type="text" 
                      value={newTrackOrigin}
                      onChange={(e) => setNewTrackOrigin(e.target.value)}
                      placeholder="e.g. South Africa"
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-xs font-semibold text-gray-900 focus:outline-none focus:border-gray-800"
                    />
                  </div>

                  {/* Destination */}
                  <div className="space-y-1.5">
                    <label className="text-[9.5px] font-medium text-sm text-gray-900 text-gray-500">Destination Path</label>
                    <input 
                      type="text" 
                      value={newTrackDestination}
                      onChange={(e) => setNewTrackDestination(e.target.value)}
                      placeholder="e.g. UK Skilled Worker"
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-xs font-semibold text-gray-900 focus:outline-none focus:border-gray-800"
                    />
                  </div>
                </div>

                {/* Booking */}
                <div className="space-y-1.5">
                  <label className="text-[9.5px] font-medium text-sm text-gray-900 text-gray-500">Booking Type Tracker</label>
                  <select 
                    value={newTrackBooking}
                    onChange={(e) => setNewTrackBooking(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-3 text-xs font-semibold text-gray-900 focus:outline-none focus:border-gray-800 select-style"
                  >
                    <option value="1-on-1 Mock Vetting Screening">1-on-1 Mock Vetting Screening</option>
                    <option value="CV Structural Analysis">CV Structural Analysis</option>
                  </select>
                </div>

                {/* Accomplishment loop flag selector */}
                <div className="space-y-1.5">
                  <label className="text-[9.5px] font-medium text-sm text-gray-900 text-gray-500">Accomplishment Loop Indicator</label>
                  <select 
                    value={newTrackAccomplishment}
                    onChange={(e) => setNewTrackAccomplishment(e.target.value as any)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-3 text-xs font-semibold text-gray-900 focus:outline-none focus:border-gray-800"
                  >
                    <option value="CV Passed Screener">🟢 CV Passed Screener</option>
                    <option value="Interview Match">🔵 Interview Match</option>
                    <option value="Processing Initial Application">🟡 Processing Initial Application</option>
                  </select>
                </div>

                {/* Star rating & Review text details */}
                <div className="grid grid-cols-4 gap-4">
                  <div className="col-span-1 space-y-1.5">
                    <label className="text-[9.5px] font-medium text-sm text-gray-900 text-gray-500">Stars</label>
                    <select 
                      value={newTrackReviewScore}
                      onChange={(e) => setNewTrackReviewScore(Number(e.target.value))}
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-2 py-3 text-xs font-semibold text-gray-900 focus:outline-none focus:border-gray-800"
                    >
                      <option value="5">5 ⭐</option>
                      <option value="4">4 ⭐</option>
                      <option value="3">3 ⭐</option>
                    </select>
                  </div>
                  <div className="col-span-3 space-y-1.5">
                    <label className="text-[9.5px] font-medium text-sm text-gray-900 text-gray-500">Feedback / Review Text</label>
                    <input 
                      type="text" 
                      value={newTrackReviewText}
                      onChange={(e) => setNewTrackReviewText(e.target.value)}
                      placeholder="e.g. Saved me months of visa layout calculations."
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-xs font-semibold text-gray-900 focus:outline-none focus:border-gray-800"
                    />
                  </div>
                </div>

                {/* Submits buttons */}
                <div className="pt-4 flex gap-3">
                  <button 
                    type="button" 
                    onClick={() => setShowUploadTrack(false)}
                    className="flex-1 bg-gray-50 border border-gray-200 py-4 rounded-xl font-semibold text-xs  text-gray-900/75 hover:bg-[#F0F1F2]"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit" 
                    className="flex-1 bg-gray-900 text-white py-4 rounded-xl font-semibold text-xs  hover:bg-[#035443] shadow-lg shadow-[#046A55]/10"
                  >
                    Host Track Row
                  </button>
                </div>

              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* =========================================
          MODAL 2: ADD NEW BLUEPRINT
          ========================================= */}
      <AnimatePresence>
        {showAddBlueprint && (
          <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-xs flex items-center justify-center z-[110] p-4" id="add-blueprint-modal-overlay">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-xl border border-gray-200 w-full max-w-md overflow-hidden shadow-lg p-5 sm:p-7 space-y-5"
              id="add-blueprint-modal-container"
            >
              <div className="flex items-center justify-between border-b border-gray-200 pb-3" id="add-blueprint-header">
                <div>
                  <h3 className="text-sm sm:text-base font-semibold text-gray-900 ">Host Career Blueprint</h3>
                  <p className="text-[9.5px] font-semibold text-gray-500  mt-0.5">Publish anonymized career tracking success resume</p>
                </div>
                <button 
                  onClick={() => setShowAddBlueprint(false)}
                  className="p-1.5 text-gray-500 hover:text-gray-900 hover:bg-gray-50 rounded-xl transition-colors"
                  title="Close Modal"
                  id="close-add-blueprint-modal-btn"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleAddBlueprintSubmit} className="space-y-4" id="add-blueprint-modal-form">
                
                {/* Title */}
                <div className="space-y-1.5">
                  <label className="text-[9.5px] font-medium text-sm text-gray-900 text-gray-500">Anonymized Blueprint Title</label>
                  <input 
                    type="text" 
                    value={newBlueprintName}
                    onChange={(e) => setNewBlueprintName(e.target.value)}
                    placeholder="e.g. Deloitte Senior Audit Blueprint"
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-xs font-semibold text-gray-900 focus:outline-none focus:border-gray-800 transition-colors"
                  />
                  <p className="text-[8.5px] font-medium text-gray-900/35 uppercase">Recommended: Purge all personal email/phone properties from templates</p>
                </div>

                {/* Category selection */}
                <div className="space-y-1.5">
                  <label className="text-[9.5px] font-medium text-sm text-gray-900 text-gray-500">Template Category Classification</label>
                  <select 
                    value={newBlueprintCategory}
                    onChange={(e) => setNewBlueprintCategory(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-3 text-xs font-semibold text-gray-900 focus:outline-none"
                  >
                    <option value="Accounting">Accounting &amp; Audit</option>
                    <option value="Logistics">Logistics &amp; Supply Chain</option>
                    <option value="Legal">Corporate Law &amp; Legal</option>
                    <option value="Consulting">Management Consulting</option>
                    <option value="Finance">Corporate Finance</option>
                    <option value="Engineering">Engineering &amp; Systems</option>
                    <option value="Product">Product Management</option>
                  </select>
                </div>

                <FileUpload
                  label="Blueprint Document (PDF)"
                  accept=".pdf,.docx,.txt"
                  onFileSelect={(file) => {
                    setNewBlueprintFile(file);
                    triggerToast(`📂 Ready to upload: ${file.name}`);
                  }}
                />
                {newBlueprintFile && (
                  <p className="text-[10px] font-semibold text-emerald-700 truncate">{newBlueprintFile.name}</p>
                )}

                <div className="pt-2 flex gap-3">
                  <button 
                    type="button" 
                    onClick={() => setShowAddBlueprint(false)}
                    className="flex-1 bg-gray-50 border border-gray-200 py-3.5 rounded-xl font-semibold text-xs  text-gray-900/75 hover:bg-[#F0F1F2]"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit"
                    disabled={isPublishingBlueprint}
                    className="flex-1 bg-gray-900 text-white py-3.5 rounded-xl font-semibold text-xs  hover:bg-[#035443] shadow-lg shadow-[#046A55]/10 disabled:opacity-60"
                  >
                    {isPublishingBlueprint ? "Publishing..." : "Publish Asset"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
