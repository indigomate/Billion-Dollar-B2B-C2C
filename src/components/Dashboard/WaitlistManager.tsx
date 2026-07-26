import React, { useState, useEffect } from "react";
import { motion } from "motion/react";
import { 
  Users, Mail, Briefcase, Calendar, Search, ArrowUpDown, Filter, 
  Sparkles, CheckCircle, RefreshCw, AlertCircle, Building, Download, Database, Info, Trash2
} from "lucide-react";
import { getWaitlistEntries, WaitlistEntry, getDbDiagnostics, DbConnectionDiagnostics } from "../../lib/db-service";
import { getApiUrl } from "../../lib/api-config";
import { auth } from "../../lib/firebaseClient";

export function WaitlistManager() {
  const [entries, setEntries] = useState<WaitlistEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | "seeker" | "earner">("all");
  const [sortBy, setSortBy] = useState<"date_desc" | "date_asc" | "name">("date_desc");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [diagnostics, setDiagnostics] = useState<DbConnectionDiagnostics | null>(null);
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
    } catch (err: any) {
      showToast(err?.message || "Invite failed");
    } finally {
      setInvitingEmail(null);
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
      const data = await getWaitlistEntries();
      setEntries(data);
      setDiagnostics(getDbDiagnostics());
    } catch (err: any) {
      setError(err.message || "Failed to retrieve waitlist entries.");
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchEntries();
  }, []);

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

  // Handle mock export to CSV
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

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-6 space-y-6" id="waitlist-manager-container">
      {toast && (
        <div className="fixed bottom-6 right-6 z-[200] max-w-sm rounded-xl bg-gray-900 text-white px-4 py-3 text-xs font-medium shadow-lg">
          {toast}
        </div>
      )}
      {/* Header Panel */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-gray-100 pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="p-1.5 bg-emerald-500/10 text-emerald-600 rounded-lg">
              <Database className="w-5 h-5" />
            </span>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900 font-sans">
              Waitlist Registry Hub
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-gray-500 font-medium">
            Review and manage candidates who signed up for early access.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => fetchEntries(true)}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-gray-700 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors disabled:opacity-50"
            id="waitlist-refresh-btn"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin text-emerald-600" : ""}`} />
            {isRefreshing ? "Syncing..." : "Sync Database"}
          </button>

          <button
            onClick={handleExportCSV}
            disabled={entries.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-emerald-600 border border-emerald-700 rounded-xl hover:bg-emerald-700 transition-colors disabled:opacity-50 shadow-xs cursor-pointer"
            id="waitlist-export-btn"
          >
            <Download className="w-3.5 h-3.5" />
            Download CSV
          </button>
        </div>
      </div>

      {/* Analytics Counter Widgets */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4" id="waitlist-stats-grid">
        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-xs flex items-center justify-between">
          <div className="space-y-1.5">
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Total Sign-ups</span>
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
            id="waitlist-search-input"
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
              id="waitlist-sort-select"
            >
              <option value="date_desc">Latest First</option>
              <option value="date_asc">Oldest First</option>
              <option value="name">Name (A-Z)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Entries List Render Area */}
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
                : "The waitlist table is currently empty. Direct new sign-ups via the public waitlist page!"}
            </p>
          </div>
        </div>
      ) : (
        /* Responsive Table & Cards Grid */
        <div className="bg-white rounded-2xl border border-gray-100 shadow-xs overflow-hidden">
          {/* Desktop Table View */}
          <div className="hidden sm:block overflow-x-auto">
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
                        Invite
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Card Layout View */}
          <div className="sm:hidden divide-y divide-gray-100">
            {sortedEntries.map((entry, idx) => (
              <div key={entry.email + idx} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center font-bold text-gray-600 uppercase shrink-0">
                      {(entry.full_name || entry.email)[0]}
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-xs font-bold text-gray-900 truncate">
                        {entry.full_name || "Anonymous User"}
                      </h4>
                      <p className="text-[10px] text-gray-400 truncate">{entry.email}</p>
                    </div>
                  </div>

                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold uppercase ${
                    entry.role === "seeker" 
                      ? "bg-emerald-50 text-emerald-700" 
                      : "bg-indigo-50 text-indigo-700"
                  }`}>
                    {entry.role === "seeker" ? "Candidate" : "Expert"}
                  </span>
                </div>

                <div className="bg-gray-50/50 p-2.5 rounded-lg text-[11px] text-gray-600 space-y-1">
                  <div className="flex justify-between">
                    <span className="text-gray-400 font-semibold">Target role:</span>
                    <span className="font-bold text-gray-900">{entry.target_role || "Unspecified"}</span>
                  </div>
                  {entry.target_company && (
                    <div className="flex justify-between">
                      <span className="text-gray-400 font-semibold">Target company:</span>
                      <span className="font-bold text-gray-900">{entry.target_company}</span>
                    </div>
                  )}
                  {entry.created_at && (
                    <div className="flex justify-between">
                      <span className="text-gray-400 font-semibold">Signed Up:</span>
                      <span className="font-mono">{new Date(entry.created_at).toLocaleDateString()}</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-end">
                  <button
                    onClick={() => handleInvite(entry)}
                    disabled={invitingEmail === entry.email}
                    className="w-full bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 py-1.5 rounded-lg text-[10px] font-bold uppercase transition-all disabled:opacity-50"
                  >
                    {invitingEmail === entry.email ? "Sending…" : "Send Invitation"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
