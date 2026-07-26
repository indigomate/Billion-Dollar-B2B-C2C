import React, { useState, useEffect } from "react";
import { motion } from "motion/react";
import { 
  Users, Mail, Briefcase, Calendar, Search, ArrowUpDown, Filter, 
  Sparkles, CheckCircle, RefreshCw, AlertCircle, Building, Download, Database, ExternalLink, Info, Trash2
} from "lucide-react";
import { getWaitlistEntries, WaitlistEntry, getDbDiagnostics, DbConnectionDiagnostics, subscribePendingVerificationRequests, reviewVerificationRequest, VerificationRequest } from "../../lib/db-service";
import { useAuth } from "../../hooks/useAuth";
import { navigate } from "../../App";
import { auth } from "../../lib/firebaseClient";
import { isAdminEmail } from "../../lib/admin";
import { getApiUrl } from "../../lib/api-config";

export function AdminWaitlistDashboard() {
  const { user, profile, isReady } = useAuth();
  const [entries, setEntries] = useState<WaitlistEntry[]>([]);
  const [emailLogs, setEmailLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | "seeker" | "earner">("all");
  const [sortBy, setSortBy] = useState<"date_desc" | "date_asc" | "name">("date_desc");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [diagnostics, setDiagnostics] = useState<DbConnectionDiagnostics | null>(null);
  const [verificationQueue, setVerificationQueue] = useState<VerificationRequest[]>([]);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [invitingEmail, setInvitingEmail] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 4200);
  };

  const handleInvite = async (entry: WaitlistEntry) => {
    if (!entry?.email) return;
    setInvitingEmail(entry.email);
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) {
        showToast("Sign in required to send invites.");
        return;
      }
      const res = await fetch(getApiUrl("/api/waitlist/invite"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          email: entry.email,
          full_name: entry.full_name,
          role: entry.role,
          target_role: entry.target_role,
          target_company: entry.target_company,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || `Invite failed for ${entry.email}`);
        return;
      }
      showToast(`Invite emailed to ${entry.email}`);
      await fetchEmailLogs();
    } catch (err: any) {
      showToast(err?.message || "Invite failed");
    } finally {
      setInvitingEmail(null);
    }
  };

  useEffect(() => {
    if (isReady && (!user || !isAdminEmail(profile?.email))) {
      navigate("/");
    }
  }, [user, profile, isReady]);

  const fetchEmailLogs = async () => {
    try {
      const token = await auth.currentUser?.getIdToken();
      const res = await fetch(getApiUrl("/api/waitlist/welcome-logs"), {
        headers: {
          "Authorization": `Bearer ${token}`
        }
      });
      if (res.ok) {
        const data = await res.json();
        setEmailLogs(data);
      }
    } catch (err) {
      console.warn("Failed to fetch welcome email logs from backend:", err);
    }
  };

  const handleClearEmailLogs = async () => {
    if (window.confirm("Are you sure you want to clear all backend welcome email dispatch logs?")) {
      try {
        const token = await auth.currentUser?.getIdToken();
        const res = await fetch(getApiUrl("/api/waitlist/clear-logs"), { 
          method: "POST",
          headers: {
            "Authorization": `Bearer ${token}`
          }
        });
        if (res.ok) {
          setEmailLogs([]);
        }
      } catch (err) {
        console.warn("Failed to clear email logs:", err);
      }
    }
  };

  const fetchEntries = async (showRefreshIndicator = false) => {
    if (showRefreshIndicator) {
      setIsRefreshing(true);
    } else {
      setLoading(true);
    }
    setError("");
    try {
      console.log("AdminWaitlistDashboard [Table Verification]: Querying waitlist on Firebase...");
      
      // Proceed to get the entries from db-service (which handles Firebase beautifully)
      const data = await getWaitlistEntries();
      setEntries(data);
      setDiagnostics(getDbDiagnostics());
      await fetchEmailLogs();
    } catch (err: any) {
      console.error("AdminWaitlistDashboard [Data Fetching Exception Caught]:", {
        message: err.message || String(err),
        stack: err.stack,
        errorObject: err
      });
      setError(err.message || "Failed to retrieve waitlist entries.");
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchEntries();
  }, []);

  useEffect(() => {
    if (!isReady || !isAdminEmail(profile?.email)) return;
    const unsub = subscribePendingVerificationRequests(setVerificationQueue);
    return () => unsub();
  }, [isReady, profile?.email]);

  const handleReviewVerification = async (req: VerificationRequest, decision: "approved" | "rejected") => {
    setReviewingId(req.id);
    try {
      await reviewVerificationRequest(
        req.id,
        req.uid,
        decision,
        decision === "rejected" ? "Documents incomplete or unverifiable" : "Credentials verified"
      );
    } catch (err: any) {
      showToast(err?.message || "Failed to update verification request");
    } finally {
      setReviewingId(null);
    }
  };

  const handleClearLocalStorage = () => {
    if (window.confirm("Are you sure you want to clear your local offline waitlist cache? This will NOT delete entries from your remote Firebase Firestore cloud database if any exist.")) {
      localStorage.removeItem("hidi_firestore_waitlist");
      showToast("Local offline waitlist cache cleared.");
      fetchEntries();
    }
  };

  // Filter and sort entries
  const filteredEntries = entries.filter((entry) => {
    const matchesSearch = 
      (entry.email?.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (entry.full_name?.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (entry.target_role?.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (entry.target_company?.toLowerCase().includes(searchQuery.toLowerCase()));
    
    const matchesRole = roleFilter === "all" || entry.role === roleFilter;

    return matchesSearch && matchesRole;
  });

  const sortedEntries = [...filteredEntries].sort((a, b) => {
    if (sortBy === "date_desc") {
      const dateA = a.created_at ? new Date(a.created_at).getTime() : 0;
      const dateB = b.created_at ? new Date(b.created_at).getTime() : 0;
      return dateB - dateA;
    } else if (sortBy === "date_asc") {
      const dateA = a.created_at ? new Date(a.created_at).getTime() : 0;
      const dateB = b.created_at ? new Date(b.created_at).getTime() : 0;
      return dateA - dateB;
    } else if (sortBy === "name") {
      const nameA = a.full_name || a.email;
      const nameB = b.full_name || b.email;
      return nameA.localeCompare(nameB);
    }
    return 0;
  });

  const totalCount = entries.length;
  const seekersCount = entries.filter(e => e.role === "seeker").length;
  const earnersCount = entries.filter(e => e.role === "earner").length;

  const handleExportCSV = () => {
    if (entries.length === 0) return;
    const headers = ["Email", "Full Name", "Role", "Target Role", "Target Company", "Signed Up At"];
    const rows = entries.map(e => [
      e.email,
      e.full_name || "",
      e.role,
      e.target_role || "",
      e.target_company || "",
      e.created_at || ""
    ]);
    
    const csvContent = [
      headers.join(","),
      ...rows.map(r => r.map(val => `"${val.replace(/"/g, '""')}"`).join(","))
    ].join("\n");
    
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `hidi_waitlist_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const navigateToHome = () => {
    window.history.pushState({}, '', '/');
    window.dispatchEvent(new Event('pushstate'));
  };

  if (!isReady) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex flex-col items-center justify-center p-6 font-sans">
        <RefreshCw className="w-8 h-8 text-gray-500 animate-spin mb-2" />
        <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Verifying Admin Access...</p>
      </div>
    );
  }

  if (!user || !isAdminEmail(profile?.email)) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex flex-col items-center justify-center p-6 font-sans text-center">
        <div className="w-12 h-12 rounded-full bg-red-50 text-red-500 flex items-center justify-center mb-4">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-gray-900">Access Denied</h2>
        <p className="text-xs text-gray-500 mt-1">You are not authorized to view the HIDI admin dashboard.</p>
        <button
          onClick={navigateToHome}
          className="mt-6 px-4 py-2 text-xs font-bold text-white bg-gray-900 rounded-lg hover:bg-gray-800 transition-colors"
        >
          Return to Homepage
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col font-sans text-[#0F2934]">
      {toast && (
        <div className="fixed bottom-6 right-6 z-[200] max-w-sm rounded-xl bg-gray-900 text-white px-4 py-3 text-xs font-medium shadow-lg">
          {toast}
        </div>
      )}
      {/* Mini Nav / Header banner */}
      <header className="bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between sticky top-0 z-50 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex flex-col gap-0.5">
            <div className="w-5 h-1 bg-gray-900 rounded-full"></div>
            <div className="w-4 h-1 bg-[#1ABC9C] rounded-full"></div>
            <div className="w-3 h-1 bg-gray-900 rounded-full"></div>
          </div>
          <span 
            onClick={navigateToHome} 
            className="text-lg font-black tracking-widest text-gray-900 cursor-pointer hover:text-[#1ABC9C] transition-colors"
          >
            HIDI
          </span>
          <span className="text-xs bg-gray-100 text-gray-600 font-bold px-2.5 py-1 rounded-full uppercase tracking-wider">
            ADMIN PANEL
          </span>
        </div>
        <button
          onClick={navigateToHome}
          className="text-xs font-semibold text-gray-500 hover:text-gray-900 flex items-center gap-1 transition-colors"
        >
          Back to Homepage <ExternalLink className="w-3 h-3" />
        </button>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-8 space-y-6">
        
        {/* Title Block */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-gray-100 pb-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="p-1.5 bg-emerald-500/10 text-emerald-600 rounded-lg">
                <Database className="w-5 h-5" />
              </span>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900 font-sans">
                Admin Waitlist Dashboard
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-gray-500 font-medium">
              Real-time directory of candidates and vetted experts awaiting verification and access invitations.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => fetchEntries(true)}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-gray-700 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin text-emerald-600" : ""}`} />
              {isRefreshing ? "Syncing..." : "Sync Database"}
            </button>

            <button
              onClick={handleExportCSV}
              disabled={entries.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-emerald-600 border border-emerald-700 rounded-xl hover:bg-emerald-700 transition-colors disabled:opacity-50 shadow-xs cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download CSV
            </button>
          </div>
        </div>

        {/* HIDI Vetted Verification Queue */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wide">HIDI Vetted Review Queue</h2>
              <p className="text-[11px] text-gray-500 font-medium mt-0.5">Document review workflow for expert verification badges</p>
            </div>
            <span className="text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200 px-2.5 py-1 rounded-full">
              {verificationQueue.length} pending
            </span>
          </div>
          {verificationQueue.length === 0 ? (
            <div className="p-6 text-xs text-gray-400 font-medium">No pending verification requests.</div>
          ) : (
            <div className="divide-y divide-gray-50">
              {verificationQueue.map((req) => (
                <div key={req.id} className="p-5 flex flex-col lg:flex-row lg:items-start gap-4 justify-between">
                  <div className="space-y-2 text-xs min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-gray-900">{req.email || req.uid}</span>
                      <span className="px-2 py-0.5 rounded bg-gray-100 text-gray-600 font-semibold">{req.track}</span>
                    </div>
                    <p className="text-gray-600 leading-relaxed">{req.notes}</p>
                    <div className="flex flex-wrap gap-3 text-[11px]">
                      <span className="text-gray-400">Proof: <span className="font-mono text-emerald-700">{req.proof_name || "—"}</span></span>
                      {req.proof_url && (
                        <a href={req.proof_url} target="_blank" rel="noreferrer" className="text-[#107A65] font-bold underline">
                          Open document
                        </a>
                      )}
                      <span className="text-gray-400">Submitted {new Date(req.created_at).toLocaleString()}</span>
                    </div>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <button
                      disabled={reviewingId === req.id}
                      onClick={() => handleReviewVerification(req, "approved")}
                      className="px-3 py-2 rounded-xl text-[10px] font-bold uppercase tracking-wider bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      Approve
                    </button>
                    <button
                      disabled={reviewingId === req.id}
                      onClick={() => handleReviewVerification(req, "rejected")}
                      className="px-3 py-2 rounded-xl text-[10px] font-bold uppercase tracking-wider bg-red-600 text-white hover:bg-red-700 disabled:opacity-50"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Analytics Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-xs flex items-center justify-between">
            <div className="space-y-1.5">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Total Waitlist Rows</span>
              <p className="text-2xl sm:text-3xl font-black text-gray-900 font-mono">{totalCount}</p>
            </div>
            <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 text-gray-700 shrink-0">
              <Users className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-xs flex items-center justify-between">
            <div className="space-y-1.5">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Candidates (Seekers)</span>
              <p className="text-2xl sm:text-3xl font-black text-emerald-600 font-mono">{seekersCount}</p>
            </div>
            <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-100 text-emerald-600 shrink-0">
              <Briefcase className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-xs flex items-center justify-between">
            <div className="space-y-1.5">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Vetted Experts (Earners)</span>
              <p className="text-2xl sm:text-3xl font-black text-indigo-600 font-mono">{earnersCount}</p>
            </div>
            <div className="p-3 bg-indigo-50 rounded-xl border border-indigo-100 text-indigo-600 shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* Dynamic Connection Diagnostics & Explanation Panel */}
        {diagnostics && (
          <div className="space-y-4">
            {diagnostics.lastUsedSource === 'firestore_local' ? (
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 space-y-4 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="flex gap-3">
                    <div className="p-2.5 bg-amber-100 rounded-xl text-amber-800 shrink-0 self-start">
                      <AlertCircle className="w-5 h-5" />
                    </div>
                    <div className="space-y-1 flex-1">
                      <h3 className="text-sm font-bold text-amber-900">
                        Operating in Local Offline / Storage Fallback Mode
                      </h3>
                      <p className="text-xs text-amber-700 leading-relaxed">
                      The application is saving and loading waitlist sign-ups locally in your browser's <strong>LocalStorage</strong> because a connection to Firestore could not be fully established. 
                    </p>
                    {diagnostics.lastError && (
                      <div className="mt-2 p-2 bg-amber-100/50 rounded-lg text-[11px] font-mono text-amber-900 max-w-3xl break-all">
                        <strong>Technical Detail:</strong> {diagnostics.lastError}
                      </div>
                    )}
                  </div>
                </div>
                <button
                  onClick={handleClearLocalStorage}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-semibold self-start whitespace-nowrap transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear Local Cache
                </button>
              </div>

              <div className="border-t border-amber-200/60 pt-3.5 flex items-start gap-2 text-xs text-amber-800">
                <Info className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-bold">Why does the app say my email already exists?</p>
                  <p className="text-[11px] text-amber-700 leading-relaxed">
                    Sign-ups were saved locally in this browser. Clear the local cache below, then try again so new entries write to Firestore.
                  </p>
                  <ol className="list-decimal pl-4 text-[11px] text-amber-700 space-y-0.5">
                    <li>Confirm Firebase/Firestore access for this project.</li>
                    <li>Click the <strong>Clear Local Cache</strong> button above.</li>
                    <li>Try registering again.</li>
                  </ol>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-3.5 bg-slate-900 text-slate-100 rounded-2xl border border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs">
                <div className="flex items-center gap-2">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                  </span>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
                    <span className="font-bold text-slate-200">Live Firebase Firestore Connection Active</span>
                    <span className="text-[10px] text-slate-400 font-mono">(Direct writes to waitlist collection)</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono text-slate-500">firestore.waitlist</span>
                  <button
                    onClick={handleClearLocalStorage}
                    className="text-[10px] text-slate-400 hover:text-slate-200 flex items-center gap-1 bg-slate-800 px-2.5 py-1 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-3 h-3" /> Clear Local Testing Cache
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Filter Toolbar Panel */}
        <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Search Input Box */}
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search by name, email, target role..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-gray-50/50 border border-gray-200 rounded-xl pl-10 pr-4 py-2 text-xs font-semibold text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all"
            />
          </div>

          {/* Filters and Sort Controls */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1">
                <Filter className="w-3.5 h-3.5" />
                Type:
              </span>
              <div className="inline-flex rounded-lg border border-gray-200 p-0.5 bg-gray-50">
                {(["all", "seeker", "earner"] as const).map((r) => (
                  <button
                    key={r}
                    onClick={() => setRoleFilter(r)}
                    className={`px-2.5 py-1 text-[10px] font-bold uppercase rounded-md transition-all ${
                      roleFilter === r
                        ? "bg-white text-gray-900 shadow-xs border border-gray-100"
                        : "text-gray-500 hover:text-gray-900"
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1">
                <ArrowUpDown className="w-3.5 h-3.5" />
                Sort:
              </span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="bg-white border border-gray-200 rounded-lg px-2 py-1 text-xs font-bold text-gray-700 focus:outline-none focus:border-emerald-500"
              >
                <option value="date_desc">Latest First</option>
                <option value="date_asc">Oldest First</option>
                <option value="name">Name (A-Z)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Entries List Area */}
        {loading ? (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-16 flex flex-col items-center justify-center gap-3">
            <RefreshCw className="w-8 h-8 text-emerald-500 animate-spin" />
            <p className="text-xs font-bold text-gray-500">Querying waitlist database records...</p>
          </div>
        ) : error ? (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-12 flex flex-col items-center justify-center text-center gap-3">
            <AlertCircle className="w-10 h-10 text-red-500" />
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-gray-900">Database Query Failed</h3>
              <p className="text-xs text-gray-500 max-w-sm">{error}</p>
            </div>
            <button
              onClick={() => fetchEntries()}
              className="mt-2 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-xs font-bold uppercase"
            >
              Retry Query
            </button>
          </div>
        ) : sortedEntries.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-16 flex flex-col items-center justify-center text-center gap-3">
            <div className="w-12 h-12 rounded-full bg-gray-50 border border-gray-100 flex items-center justify-center text-xl">
              📭
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-gray-900">No Waitlist Entries Found</h3>
              <p className="text-xs text-gray-500 max-w-xs">
                {searchQuery || roleFilter !== "all" 
                  ? "No entries match your search query or filter criteria." 
                  : "The waitlist table is currently empty."}
              </p>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50/70 border-b border-gray-100 text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                    <th className="py-3 px-5">User</th>
                    <th className="py-3 px-5">Role Type</th>
                    <th className="py-3 px-5">Target Ambition</th>
                    <th className="py-3 px-5">Signed Up At</th>
                    <th className="py-3 px-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 text-xs font-medium text-gray-700">
                  {sortedEntries.map((entry, idx) => (
                    <tr 
                      key={entry.email + idx} 
                      className="hover:bg-gray-50/40 transition-colors"
                    >
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center font-bold text-gray-600 uppercase shrink-0">
                            {(entry.full_name || entry.email)[0]}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-gray-900 truncate">
                              {entry.full_name || "Anonymous Sign-up"}
                            </p>
                            <span className="text-[10px] text-gray-400 flex items-center gap-1">
                              <Mail className="w-3 h-3" />
                              {entry.email}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-5">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                          entry.role === "seeker" 
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-100" 
                            : "bg-indigo-50 text-indigo-700 border border-indigo-100"
                        }`}>
                          {entry.role === "seeker" ? "Candidate" : "Vetted Expert"}
                        </span>
                      </td>
                      <td className="py-3.5 px-5">
                        {entry.target_role || entry.target_company ? (
                          <div className="space-y-0.5 min-w-0">
                            <p className="text-xs font-semibold text-gray-900 truncate">
                              {entry.target_role || "Target Role Unspecified"}
                            </p>
                            {(entry.target_company) && (
                              <span className="text-[10px] text-gray-400 flex items-center gap-1 truncate">
                                <Building className="w-3 h-3" />
                                {entry.target_company}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-gray-400 italic text-[11px]">Unspecified</span>
                        )}
                      </td>
                      <td className="py-3.5 px-5 text-gray-400 text-[11px] font-mono">
                        {entry.created_at ? (
                          <span className="flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5" />
                            {new Date(entry.created_at).toLocaleDateString(undefined, {
                              month: "short",
                              day: "numeric",
                              year: "numeric"
                            })}
                          </span>
                        ) : (
                          "Recently"
                        )}
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <button
                          onClick={() => handleInvite(entry)}
                          disabled={invitingEmail === entry.email}
                          className="bg-white border border-gray-200 hover:border-gray-300 text-gray-700 px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase transition-colors disabled:opacity-50"
                        >
                          {invitingEmail === entry.email ? "Sending…" : "Invite"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Email Automation Logs Section */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-gray-100 pb-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="p-1.5 bg-indigo-50 text-indigo-600 rounded-lg">
                  <Mail className="w-4 h-4" />
                </span>
                <h2 className="text-sm font-bold text-gray-900">
                  Welcome Email Automation Outbox
                </h2>
              </div>
              <p className="text-xs text-gray-500">
                Real-time monitor of automated welcome emails generated via Gemini and dispatched to new waitlist registrants.
              </p>
            </div>
            {emailLogs.length > 0 && (
              <button
                onClick={handleClearEmailLogs}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 rounded-xl text-[10px] font-bold uppercase transition-colors shrink-0 self-start"
              >
                <Trash2 className="w-3 h-3" />
                Clear Mail Logs
              </button>
            )}
          </div>

          {emailLogs.length === 0 ? (
            <div className="py-8 text-center text-gray-400 text-xs flex flex-col items-center justify-center gap-2">
              <div className="w-10 h-10 rounded-full bg-indigo-50 border border-indigo-100/50 flex items-center justify-center text-indigo-500">
                <Mail className="w-4 h-4" />
              </div>
              <div className="space-y-0.5">
                <p className="font-bold text-gray-600">No welcome emails dispatched yet</p>
                <p className="text-[10px] text-gray-400">Sign up a new user on the waitlist to trigger real-time dispatch.</p>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {emailLogs.map((log) => (
                <div key={log.id} className="border border-gray-100 rounded-xl bg-gray-50/50 hover:bg-gray-50 overflow-hidden transition-all">
                  <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-gray-900">{log.fullName}</span>
                        <span className="text-gray-400 font-mono">({log.email})</span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-100">
                          {log.id}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-100">
                          Dispatched
                        </span>
                      </div>
                      <p className="font-semibold text-gray-700 flex items-center gap-1">
                        <span className="text-gray-400">Subject:</span> {log.subject}
                      </p>
                    </div>
                    <span className="text-[10px] text-gray-400 font-mono shrink-0">
                      {new Date(log.sentAt).toLocaleTimeString()} - {new Date(log.sentAt).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="border-t border-gray-100 p-4 bg-white">
                    <div className="text-[11px] text-gray-600 leading-relaxed font-mono whitespace-pre-wrap p-3 bg-gray-50 rounded-lg border border-gray-100/50 max-h-48 overflow-y-auto">
                      {log.body}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
