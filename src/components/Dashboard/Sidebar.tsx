import React from "react";
import { motion, AnimatePresence } from "motion/react";
import { navigate } from "../../App";
import { auth, signOut } from "../../lib/firebaseClient";
import { isAdminEmail } from "../../lib/admin";
import { 
  Search, LayoutGrid, Bookmark, Calendar, Wallet, TrendingUp, Settings,
  Compass, Award, ShieldCheck, DollarSign, X, Inbox, User, Users, Briefcase
} from "lucide-react";

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  role: 'seeker' | 'earner';
  userProfile?: any;
  activeTab?: string;
  setActiveTab?: (tab: string) => void;
}

export function Sidebar({ isOpen, onClose, role, userProfile, activeTab, setActiveTab }: SidebarProps) {
  
  const isAuthorizedUser = isAdminEmail(userProfile?.email);

  const seekerItems = [
    { icon: LayoutGrid, label: "Overview", id: "dashboard" },
    { icon: User, label: "Profile", id: "profile" },
    { icon: Compass, label: "Marketplace", id: "marketplace" },
    { icon: Briefcase, label: "Live Jobs", id: "jobs" },
    { icon: Bookmark, label: "Saved blueprints", id: "saved" },
    { icon: Calendar, label: "Consultations", id: "consultations" },
    { icon: Wallet, label: "Billing", id: "wallet" },
    { icon: TrendingUp, label: "Progress", id: "progress" },
    ...(isAuthorizedUser ? [{ icon: Users, label: "Waitlist Registry", id: "waitlist" }] : []),
    { icon: Settings, label: "Settings", id: "settings" },
  ];

  const earnerItems = [
    { icon: LayoutGrid, label: "Overview", id: "earnings" },
    { icon: User, label: "Public profile", id: "profile" },
    { icon: Compass, label: "Blueprints", id: "blueprints" },
    { icon: Calendar, label: "Bookings", id: "queue" },
    { icon: Inbox, label: "Inbox", id: "gmail" }, 
    { icon: Award, label: "Success score", id: "success" },
    { icon: DollarSign, label: "Payouts", id: "payouts" },
    { icon: ShieldCheck, label: "Verification", id: "verification" },
    ...(isAuthorizedUser ? [{ icon: Users, label: "Waitlist Registry", id: "waitlist" }] : []),
    { icon: Settings, label: "Settings", id: "settings" },
  ];

  return (
    <>
      {/* Mobile Overlay */}
      <AnimatePresence>
        {isOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-[#111827]/40 backdrop-blur-sm z-40 lg:hidden"
            onClick={onClose}
          />
        )}
      </AnimatePresence>

      <div className={`
        fixed inset-y-0 left-0 z-50 w-[85vw] max-w-[280px] bg-[#FAFAFA] border-r border-[#E5E7EB] flex flex-col shrink-0 transition-transform duration-300 ease-in-out lg:relative lg:w-[240px] lg:translate-x-0
        ${isOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        {/* Top Header & Brand */}
        <div className="h-16 flex items-center justify-between px-5 shrink-0 border-b border-[#E5E7EB] bg-[#FAFAFA]">
          <button 
            onClick={() => navigate("/")}
            className="flex items-center gap-2 group cursor-pointer hover:opacity-80 transition-opacity"
          >
            <div className="flex items-end gap-[3px] shrink-0 h-5">
              <div className="w-[3px] h-2 bg-[#111827] rounded-sm" />
              <div className="w-[3px] h-3.5 bg-[#4B5563] rounded-sm" />
              <div className="w-[3px] h-5 bg-[#9CA3AF] rounded-sm" />
            </div>
            <span className="text-[#111827] font-semibold text-lg tracking-tight">HIDI</span>
            <span className="bg-[#F3F4F6] text-[#4B5563] text-[10px] font-medium px-2 py-0.5 rounded-md border border-[#E5E7EB] ml-1">Pro</span>
          </button>
          <button 
            onClick={onClose}
            className="lg:hidden p-2 text-[#9CA3AF] hover:text-[#111827] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      
        {/* Search Parameter Indicator */}
        <div className="px-3 pt-4 shrink-0 bg-[#FAFAFA]">
          <div className="relative group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9CA3AF] group-focus-within:text-[#111827] transition-colors" />
            <input 
              type="text" 
              placeholder="Search..." 
              className="w-full bg-white border border-[#E5E7EB] rounded-lg pl-9 pr-3 py-2 text-sm font-medium text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#111827] focus:ring-1 focus:ring-[#111827] transition-all shadow-sm"
            />
          </div>
        </div>

        {/* Navigation Area Frame */}
        <div className="flex-1 overflow-y-auto px-3 pb-6 mt-2 scrollbar-hide bg-[#FAFAFA] py-2 flex flex-col gap-0.5">
          {role === 'seeker' ? (
            seekerItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    if (setActiveTab) setActiveTab(item.id);
                    onClose();
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-md transition-all text-left group ${
                    isActive 
                      ? "text-[#111827] bg-[#F3F4F6] font-medium" 
                      : "text-[#6B7280] bg-transparent hover:text-[#111827] hover:bg-[#F3F4F6] font-medium"
                  }`}
                >
                  <item.icon className={`w-4 h-4 transition-colors ${isActive ? 'text-[#111827]' : 'text-[#9CA3AF] group-hover:text-[#6B7280]'}`} />
                  <span className="text-sm">{item.label}</span>
                </button>
              );
            })
          ) : (
            earnerItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button 
                  key={item.id}
                  onClick={() => {
                    if (setActiveTab) setActiveTab(item.id);
                    onClose();
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-md transition-all text-left group ${
                    isActive 
                      ? "text-[#111827] bg-[#F3F4F6] font-medium" 
                      : "text-[#6B7280] bg-transparent hover:text-[#111827] hover:bg-[#F3F4F6] font-medium"
                  }`}
                >
                  <item.icon className={`w-4 h-4 transition-colors ${isActive ? 'text-[#111827]' : 'text-[#9CA3AF] group-hover:text-[#6B7280]'}`} />
                  <span className="text-sm">{item.label}</span>
                </button>
              );
            })
          )}
        </div>

        {/* Bottom profile area */}
        <div className="p-3 border-t border-[#E5E7EB] bg-[#FAFAFA] shrink-0 space-y-2">
          {role === 'seeker' ? (
            <div className="flex items-center gap-3 p-2 rounded-lg hover:bg-[#F3F4F6] transition-colors cursor-pointer">
              <div className="w-8 h-8 rounded-full bg-white border border-[#E5E7EB] overflow-hidden shrink-0">
                <img src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=256&auto=format&fit=crop" alt="" className="w-full h-full object-cover" />
              </div>
              <div className="flex-1 min-w-0 text-left">
                <p className="text-sm font-medium text-[#111827] truncate">
                  {userProfile?.fullName || "Candidate"}
                </p>
                <div className="flex items-center gap-1.5">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <p className="text-xs text-[#6B7280] truncate">
                    Candidate
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3 p-2 rounded-lg hover:bg-[#F3F4F6] transition-colors cursor-pointer">
                <div className="w-8 h-8 rounded-full bg-[#111827] flex items-center justify-center text-white font-medium text-xs relative shrink-0">
                  <span>{userProfile?.fullName?.charAt(0) || "H"}</span>
                  <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-500 rounded-full border-2 border-[#FAFAFA]" />
                </div>
                <div className="flex-1 min-w-0 text-left">
                  <p className="text-sm font-medium text-[#111827] truncate">
                    {userProfile?.fullName || "HIDI Expert"}
                  </p>
                  <p className="text-xs text-[#6B7280] truncate">
                    Expert
                  </p>
                </div>
            </div>
          )}

          <button
            onClick={async () => {
              try {
                await signOut(auth);
              } catch (e) {
                console.warn("Sign out failed", e);
              }
              localStorage.removeItem('hidi_user_profile');
              localStorage.removeItem('hidi_local_auth_user');
              localStorage.removeItem('hidi_mock_user');
              navigate("/");
            }}
            className="w-full flex items-center justify-center gap-2 text-[#EF4444] hover:bg-[#FEF2F2] py-2 rounded-md text-xs font-medium transition-colors"
          >
            <span>Log out</span>
          </button>
        </div>
      </div>
    </>
  );
}
