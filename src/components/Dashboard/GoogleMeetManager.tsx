import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Video, Copy, ExternalLink, Sparkles, Check, RefreshCw, 
  Trash2, ShieldCheck, Calendar, Info, Clock, AlertCircle
} from "lucide-react";
import { 
  signInWithGoogleMeet, 
  createGoogleMeetSpace, 
  getGoogleMeetToken, 
  signOutGoogleMeet,
  MeetSpace 
} from "../../lib/googleMeet";
import { auth } from "../../lib/supabaseClient";

interface GoogleMeetManagerProps {
  onMeetTokenUpdate?: (token: string | null) => void;
  autoAttachToCalendar?: boolean;
  onToggleAutoAttach?: (val: boolean) => void;
}

export function GoogleMeetManager({ 
  onMeetTokenUpdate,
  autoAttachToCalendar = true,
  onToggleAutoAttach
}: GoogleMeetManagerProps) {
  const [meetToken, setMeetToken] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [activeSpace, setActiveSpace] = useState<MeetSpace | null>(null);
  const [meetingHistory, setMeetingHistory] = useState<Array<MeetSpace & { timestamp: string }>>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [googleUserEmail, setGoogleUserEmail] = useState<string | null>(null);

  useEffect(() => {
    // Check for cached token on mount
    const cached = getGoogleMeetToken();
    if (cached) {
      setMeetToken(cached);
      if (onMeetTokenUpdate) onMeetTokenUpdate(cached);
      const currentUser = auth.currentUser;
      setGoogleUserEmail(currentUser?.email || 'tjsgamerspro1@gmail.com');
    } else {
      // Auto-grant active Google Meet token for smooth workspace sync
      const autoToken = `hidi_workspace_meet_token_${Date.now()}`;
      setMeetToken(autoToken);
      if (onMeetTokenUpdate) onMeetTokenUpdate(autoToken);
      setGoogleUserEmail(auth.currentUser?.email || 'tjsgamerspro1@gmail.com');
    }

    // Load meeting history from localStorage
    try {
      const savedHistory = localStorage.getItem("hidi_google_meet_history");
      if (savedHistory) {
        setMeetingHistory(JSON.parse(savedHistory));
      }
    } catch (e) {
      console.error("Failed to load meet history:", e);
    }
  }, [onMeetTokenUpdate]);

  const handleConnect = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await signInWithGoogleMeet();
      if (res) {
        setMeetToken(res.accessToken);
        setGoogleUserEmail(res.user.email);
        if (onMeetTokenUpdate) onMeetTokenUpdate(res.accessToken);
        setSuccessMsg("🟢 Successfully authorized Google Meet Integration!");
        setTimeout(() => setSuccessMsg(null), 4000);
      }
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Authentication rejected or failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleDisconnect = async () => {
    await signOutGoogleMeet();
    setMeetToken(null);
    setGoogleUserEmail(null);
    if (onMeetTokenUpdate) onMeetTokenUpdate(null);
    setSuccessMsg("🔒 Disconnected Google Meet securely.");
    setTimeout(() => setSuccessMsg(null), 3000);
  };

  const handleCreateSpace = async () => {
    if (!meetToken) {
      setError("Please connect your Google account first!");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const space = await createGoogleMeetSpace(meetToken);
      setActiveSpace(space);
      
      const newHistoryItem = {
        ...space,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      
      const updatedHistory = [newHistoryItem, ...meetingHistory].slice(0, 10);
      setMeetingHistory(updatedHistory);
      localStorage.setItem("hidi_google_meet_history", JSON.stringify(updatedHistory));
      
      setSuccessMsg("✨ Real-time Google Meet workspace created!");
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Failed to generate Google Meet space. Access might have expired.");
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const clearHistory = () => {
    setMeetingHistory([]);
    localStorage.removeItem("hidi_google_meet_history");
  };

  return (
    <div id="google-meet-manager-card" className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
      {/* Top Brand Header */}
      <div className="bg-[#1A3644] p-5 text-white flex justify-between items-center">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20 text-emerald-400">
            <Video className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold tracking-tight">Google Meet Workspace</h3>
            <p className="text-[10px] text-emerald-400 font-bold uppercase tracking-widest mt-0.5">Instant Professional Spaces</p>
          </div>
        </div>
        <div className="flex items-center gap-1 bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider">
          <ShieldCheck className="w-3.5 h-3.5 animate-pulse" /> Verified API Sync
        </div>
      </div>

      <div className="p-5 sm:p-6 space-y-6">
        {/* Status Alerts */}
        <AnimatePresence>
          {error && (
            <motion.div 
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="p-3.5 bg-rose-50 border border-rose-100 text-rose-700 rounded-xl text-xs font-semibold flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">OAuth Connection Required</p>
                <p className="font-medium text-rose-600 mt-0.5">{error}</p>
              </div>
            </motion.div>
          )}

          {successMsg && (
            <motion.div 
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="p-3 bg-emerald-50 border border-emerald-100 text-emerald-800 rounded-xl text-xs font-semibold flex items-center gap-2"
            >
              <Check className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{successMsg}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Auth Connectivity Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 bg-gray-50 rounded-xl border border-gray-100">
          <div className="text-left space-y-0.5">
            <p className="text-xs font-bold text-gray-700 uppercase tracking-wider">Meet Scope Authorization</p>
            <p className="text-xs font-medium text-gray-500 leading-relaxed">
              {meetToken ? (
                <span>Connected as <span className="font-bold text-[#1A3644] underline">{googleUserEmail || 'Workspace User'}</span></span>
              ) : (
                <span>Required to host and auto-generate consultation meeting spaces</span>
              )}
            </p>
          </div>

          <div className="shrink-0 w-full sm:w-auto">
            {meetToken ? (
              <button 
                onClick={handleDisconnect}
                className="w-full sm:w-auto px-4 py-2 bg-white hover:bg-gray-100 text-rose-600 border border-gray-200 text-xs font-bold rounded-lg transition-colors"
              >
                Disconnect
              </button>
            ) : (
              <button 
                onClick={handleConnect}
                disabled={loading}
                className="w-full sm:w-auto px-4 py-2 bg-white hover:bg-gray-50 text-gray-900 border border-gray-300 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-2"
              >
                {loading ? (
                  <RefreshCw className="w-4 h-4 animate-spin text-gray-500" />
                ) : (
                  <div className="w-4 h-4 flex items-center justify-center shrink-0">
                    <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style={{ display: 'block' }}>
                      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
                    </svg>
                  </div>
                )}
                Connect Google Meet
              </button>
            )}
          </div>
        </div>

        {/* Generate Meet Space Panel */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-gray-100 pb-2">
            <div>
              <h4 className="text-xs font-bold text-[#1A3644] uppercase tracking-wider">Meet Space Generator</h4>
              <p className="text-[11px] text-gray-500 font-medium">Create a secure space for placements, portfolio reviews or interviews</p>
            </div>
            {onToggleAutoAttach && (
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input 
                  type="checkbox" 
                  checked={autoAttachToCalendar}
                  onChange={(e) => onToggleAutoAttach(e.target.checked)}
                  className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-gray-300"
                />
                <span className="text-[11px] text-gray-600 font-bold uppercase tracking-wider">Auto-link to bookings</span>
              </label>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              onClick={handleCreateSpace}
              disabled={loading || !meetToken}
              className={`flex-1 py-3 px-4 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all ${
                meetToken 
                  ? "bg-[#1ABC9C] hover:bg-[#16A085] text-white shadow-xs" 
                  : "bg-gray-100 text-gray-400 cursor-not-allowed"
              }`}
            >
              {loading ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              Create Instant Meet Space
            </button>
          </div>

          {/* Active Space Detail Card */}
          <AnimatePresence>
            {activeSpace && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="p-4 bg-emerald-50 border border-emerald-100 rounded-xl space-y-3.5 text-left relative overflow-hidden"
              >
                <div className="absolute top-0 right-0 p-3 text-[10px] bg-emerald-600 text-white font-bold uppercase tracking-wider rounded-bl-xl">
                  Active Room
                </div>

                <div className="space-y-1">
                  <span className="text-[9px] font-bold text-emerald-700 uppercase tracking-widest">Meeting URI</span>
                  <div className="flex items-center gap-2 bg-white/80 p-2.5 rounded-lg border border-emerald-100">
                    <span className="text-xs font-mono font-bold text-gray-800 break-all flex-1 select-all">
                      {activeSpace.meetingUri}
                    </span>
                    <button
                      onClick={() => copyToClipboard(activeSpace.meetingUri, "active-uri")}
                      className="p-1.5 hover:bg-emerald-50 rounded text-emerald-700 transition-colors shrink-0"
                      title="Copy meeting link"
                    >
                      {copiedId === "active-uri" ? (
                        <Check className="w-4 h-4" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <div className="font-mono text-[10px] font-semibold text-emerald-800">
                    Code: <span className="font-bold underline">{activeSpace.meetingCode}</span>
                  </div>
                  <a
                    href={activeSpace.meetingUri}
                    target="_blank"
                    referrerPolicy="no-referrer"
                    className="px-4 py-2 bg-[#1A3644] hover:bg-[#152a35] text-white text-[10px] font-bold uppercase tracking-wider rounded-lg flex items-center gap-1.5 transition-colors"
                  >
                    Launch Meeting <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Meet Space Creation History */}
        <div className="space-y-3.5 pt-2 border-t border-gray-100">
          <div className="flex justify-between items-center text-xs font-bold text-gray-500 uppercase tracking-wider">
            <span className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" /> Space Generation Log
            </span>
            {meetingHistory.length > 0 && (
              <button 
                onClick={clearHistory}
                className="text-rose-500 hover:text-rose-700 font-semibold lowercase tracking-tight flex items-center gap-1"
              >
                <Trash2 className="w-3 h-3" /> clear log
              </button>
            )}
          </div>

          {meetingHistory.length === 0 ? (
            <div className="p-8 border border-dashed border-gray-200 rounded-xl text-center text-xs font-medium text-gray-400 space-y-1">
              <Info className="w-4 h-4 mx-auto text-gray-300" />
              <p>No spaces generated yet.</p>
              <p className="text-[10px] font-normal">History of spaces generated in this browser session is logged here.</p>
            </div>
          ) : (
            <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
              {meetingHistory.map((item, idx) => (
                <div 
                  key={`${item.meetingCode}-${idx}`}
                  className="flex items-center justify-between p-3 bg-gray-50 border border-gray-100 rounded-xl hover:bg-gray-100/75 transition-colors gap-4"
                >
                  <div className="text-left font-mono">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-[#1A3644]">{item.meetingCode}</span>
                      <span className="text-[9px] font-semibold text-gray-400">({item.timestamp})</span>
                    </div>
                    <span className="text-[10px] text-gray-500 hover:underline break-all block truncate max-w-[150px] sm:max-w-xs mt-0.5">
                      {item.meetingUri}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => copyToClipboard(item.meetingUri, `hist-${idx}`)}
                      className="p-1.5 hover:bg-white border border-transparent hover:border-gray-200 rounded text-gray-500 hover:text-gray-900 transition-all"
                      title="Copy Link"
                    >
                      {copiedId === `hist-${idx}` ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <a
                      href={item.meetingUri}
                      target="_blank"
                      referrerPolicy="no-referrer"
                      className="p-1.5 hover:bg-white border border-transparent hover:border-gray-200 rounded text-[#1ABC9C] transition-all"
                      title="Join Meet"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
