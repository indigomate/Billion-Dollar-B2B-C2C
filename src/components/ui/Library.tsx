import React, { useState, useRef, ReactNode } from "react";
import { Search, Info, Check, UploadCloud, Calendar as CalendarIcon, ChevronLeft, ChevronRight, X, ShieldCheck, CheckCircle2 } from "lucide-react";

// 1. PRIMARY BUTTON
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  icon?: ReactNode;
  isLoading?: boolean;
  className?: string;
}

export const PrimaryButton = ({ children, icon, isLoading, className = "", ...props }: ButtonProps) => {
  return (
    <button
      className={`px-6 py-3.5 bg-gray-900 text-white rounded-xl font-medium text-sm  hover:bg-[#035443] active:scale-98 transition-all shadow-md shadow-[#046A55]/10 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:pointer-events-none ${className}`}
      {...props}
    >
      {isLoading ? (
        <span className="w-4 h-4 rounded-full border border-white/20 border-t-white animate-spin" />
      ) : (
        icon
      )}
      <span>{children}</span>
    </button>
  );
};

// 2. SECONDARY BUTTON
export const SecondaryButton = ({ children, icon, isLoading, className = "", ...props }: ButtonProps) => {
  return (
    <button
      className={`px-6 py-3.5 bg-white border border-gray-200 text-gray-900 rounded-xl font-medium text-sm  hover:bg-gray-50 hover:border-gray-800/30 active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 ${className}`}
      {...props}
    >
      {isLoading ? (
        <span className="w-4 h-4 rounded-full border border-gray-800/20 border-t-[#0B2530] animate-spin" />
      ) : (
        icon
      )}
      <span>{children}</span>
    </button>
  );
};

// 3. INPUT FIELD
export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  icon?: ReactNode;
  className?: string;
}

export const InputField = ({ label, error, icon, className = "", ...props }: InputProps) => {
  return (
    <div className="flex flex-col gap-1.5 w-full text-left">
      {label && <label className="text-xs font-medium text-gray-500 uppercase tracking-wide text-gray-500">{label}</label>}
      <div className="relative w-full">
        {icon && (
          <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
            {icon}
          </div>
        )}
        <input
          className={`w-full bg-white border border-gray-200 rounded-xl py-3.5 text-sm font-medium text-gray-900 placeholder-[#0B2530]/25 outline-none focus:border-gray-800 focus:ring-4 focus:ring-[#046A55]/5 transition-all shadow-sm ${
            icon ? "pl-11 pr-4" : "px-4"
          } ${error ? "border-red-500 focus:border-red-500 focus:ring-red-500/5" : ""} ${className}`}
          {...props}
        />
      </div>
      {error && <span className="text-xs font-semibold text-red-500 tracking-wide">{error}</span>}
    </div>
  );
};

// 4. SELECT FIELD
export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  options: { value: string; label: string }[];
  error?: string;
  className?: string;
}

export const SelectField = ({ label, options, error, className = "", ...props }: SelectProps) => {
  return (
    <div className="flex flex-col gap-1.5 w-full text-left">
      {label && <label className="text-xs font-medium text-gray-500 uppercase tracking-wide text-gray-500">{label}</label>}
      <select
        className={`w-full bg-white border border-gray-200 rounded-xl px-4 py-3.5 text-sm font-semibold text-gray-900 outline-none focus:border-gray-800 focus:ring-4 focus:ring-[#046A55]/5 transition-all shadow-sm ${
          error ? "border-red-500" : ""
        } ${className}`}
        {...props}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {error && <span className="text-xs font-semibold text-red-500 tracking-wide">{error}</span>}
    </div>
  );
};

// 5. SEARCH BAR
export interface SearchBarProps {
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  onClear?: () => void;
}

export const SearchBar = ({ value, onChange, placeholder = "Search parameters...", onClear }: SearchBarProps) => {
  return (
    <div className="relative w-full">
      <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-gray-900/20" />
      <input
        type="text"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className="w-full bg-white border border-gray-200 rounded-2xl pl-11 pr-10 py-3.5 text-sm font-medium text-gray-900 placeholder-[#0B2530]/20 outline-none focus:border-gray-800 transition-all shadow-sm"
      />
      {value && onClear && (
        <button
          onClick={onClear}
          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1 rounded-full hover:bg-gray-100"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
};

// 6. STANDARD CARD
export const Card = ({ children, className = "" }: { children: ReactNode; className?: string }) => {
  return (
    <div className={`bg-white border border-gray-200 rounded-xl p-6 sm:p-8 shadow-[0_20px_50px_rgba(0,0,0,0.02)] hover:border-gray-800/20 hover:shadow-[0_20px_50px_rgba(0,0,0,0.04)] transition-all duration-300 ${className}`}>
      {children}
    </div>
  );
};

// 7. COMPACT ANALYTICS METRIC CARD
export const MetricCard = ({ title, value, subtext, icon, trend }: { title: string; value: string; subtext?: string; icon?: ReactNode; trend?: string }) => {
  return (
    <div className="bg-white border border-gray-200 rounded-2xl p-5 flex items-start justify-between shadow-xs hover:border-gray-800/30 transition-all duration-300">
      <div className="space-y-3">
        <p className="text-xs font-semibold text-gray-500 ">{title}</p>
        <div className="space-y-1">
          <p className="text-2xl sm:text-3xl font-semibold text-gray-900 tracking-tight">{value}</p>
          {(subtext || trend) && (
            <div className="flex items-center gap-1.5">
              {trend && <span className="text-xs font-semibold text-emerald-600 uppercase">{trend}</span>}
              {subtext && <span className="text-xs font-medium text-gray-900/50 tracking-wide">{subtext}</span>}
            </div>
          )}
        </div>
      </div>
      {icon && (
        <div className="w-10 h-10 rounded-xl bg-gray-900/5 flex items-center justify-center text-gray-900 shrink-0">
          {icon}
        </div>
      )}
    </div>
  );
};

// 8. BLUEPRINT CARD
export interface BlueprintCardProps {
  title: string;
  destination: string;
  role: string;
  employerCategory: string;
  successScore: number;
  unlockCost: number;
  isUnlocked?: boolean;
  onUnlock?: () => void;
  onView?: () => void;
}

export const BlueprintCard = ({
  title,
  destination,
  role,
  employerCategory,
  successScore,
  unlockCost,
  isUnlocked = false,
  onUnlock,
  onView,
}: BlueprintCardProps) => {
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-6 flex flex-col justify-between shadow-sm hover:border-gray-800/30 hover:shadow-md transition-all duration-300 text-left">
      <div className="space-y-4">
        {/* Header Tags */}
        <div className="flex items-start justify-between gap-3">
          <span className="bg-[#E6F4F1] text-gray-900 text-xs font-medium uppercase tracking-wide text-gray-500 px-2.5 py-1 rounded-full tracking-normal border border-gray-800/10">
            {successScore}% Success Score
          </span>
          <span className="text-xs font-medium uppercase tracking-wide text-gray-500 text-gray-900/30 tracking-normal truncate max-w-[120px]">
            {employerCategory}
          </span>
        </div>

        {/* Blueprint Title Details */}
        <div className="space-y-1.5">
          <h4 className="text-base sm:text-lg font-semibold text-gray-900 leading-snug truncate">{title}</h4>
          <p className="text-xs font-medium text-gray-900/50 ">{role}</p>
        </div>

        {/* Pathway Origin/Destination Visual */}
        <div className="py-2.5 px-3.5 bg-gray-50 rounded-xl border border-gray-200/40 flex items-center justify-between text-xs font-semibold">
          <div>
            <p className="text-[8px] text-gray-900/30 ">Destination</p>
            <p className="text-gray-900">{destination}</p>
          </div>
          <ChevronRight className="w-4 h-4 text-gray-300" />
          <div className="text-right">
            <p className="text-[8px] text-gray-900/30 ">Global Intake</p>
            <p className="text-emerald-600">Verified</p>
          </div>
        </div>
      </div>

      <div className="border-t border-gray-200/70 pt-4 mt-5 flex items-center justify-between gap-4">
        <div>
          <p className="text-[8px] font-medium uppercase tracking-wide text-gray-500 tracking-normal">Acquisition Cost</p>
          <p className="text-sm font-semibold text-gray-900 font-mono">{unlockCost} HIDI Tokens</p>
        </div>

        {isUnlocked ? (
          <button
            onClick={onView}
            className="bg-gray-900 text-white hover:bg-gray-900 text-xs uppercase font-semibold tracking-normal px-4.5 py-2.5 rounded-xl transition-all cursor-pointer"
          >
            Open Blueprint
          </button>
        ) : (
          <button
            onClick={onUnlock}
            className="bg-gray-900 text-white hover:bg-[#035443] text-xs uppercase font-semibold tracking-normal px-4.5 py-2.5 rounded-xl transition-all shadow-md shadow-[#046A55]/15 cursor-pointer"
          >
            Unlock Strategy
          </button>
        )}
      </div>
    </div>
  );
};

// 9. STATUS BADGES
export const StatusBadge = ({ state }: { state: "Success" | "Active" | "Pending" | "Error" | "Verified" | "Elite Match" }) => {
  const styles = {
    Success: "bg-gray-100/10 text-gray-600 border-gray-200/20",
    Verified: "bg-emerald-50 text-emerald-700 border-emerald-200",
    Active: "bg-gray-900/10 text-gray-900 border-gray-800/20",
    "Elite Match": "bg-indigo-50 text-indigo-700 border-indigo-200",
    Pending: "bg-amber-50 text-amber-700 border-amber-200",
    Error: "bg-red-50 text-red-700 border-red-200",
  };

  return (
    <span className={`px-2.5 py-1 text-xs font-medium text-xs text-gray-500 uppercase tracking-wide rounded-md border ${styles[state] || styles.Pending}`}>
      {state}
    </span>
  );
};

// 9.5 VERIFIED BADGE COMPONENT FOR USER PROFILES & LISTINGS (Internal Screening Process)
export const VerifiedBadge = ({ size = "sm", className = "", showTooltip = true }: { size?: "xs" | "sm" | "md", className?: string, showTooltip?: boolean }) => {
  const sizeClasses = {
    xs: "px-1.5 py-0.5 text-[8.5px] gap-0.5 font-semibold",
    sm: "px-2 py-0.5 text-[9.5px] gap-1 font-semibold",
    md: "px-3 py-1 text-xs gap-1.5 font-semibold",
  };
  const iconSizes = {
    xs: "w-3 h-3",
    sm: "w-3.5 h-3.5",
    md: "w-4 h-4",
  };

  return (
    <span className={`relative group/verified inline-flex items-center leading-none ${className}`}>
      <span className={`inline-flex items-center  bg-emerald-50 text-gray-900 border border-emerald-500/20 rounded-full transition-all hover:bg-emerald-100/50 hover:border-emerald-500/30 select-none shadow-2xs cursor-help ${sizeClasses[size]}`}>
        <ShieldCheck className={`${iconSizes[size]} text-gray-600 shrink-0`} />
        <span>Vetted</span>
      </span>

      {showTooltip && (
        <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-48 p-3 bg-gray-900 text-white text-[9.5px] rounded-xl opacity-0 pointer-events-none group-hover/verified:opacity-100 group-hover/verified:pointer-events-auto transition-all duration-200 shadow-md z-50 text-left font-sans leading-normal border border-white/10 before:content-[''] before:absolute before:top-full before:left-1/2 before:-translate-x-1/2 before:border-4 before:border-transparent before:border-t-[#0B2530]">
          <span className="block font-extrabold text-gray-600 mb-1">🛡️ HIDI Vetted</span>
          <span className="block text-white/80 font-semibold leading-relaxed">Passed HIDI internal credentials audit, job placement verification, and passport records match screen.</span>
        </span>
      )}
    </span>
  );
};

// 10. PROGRESS INDICATOR
export const ProgressIndicator = ({ value }: { value: number }) => {
  return (
    <div className="w-full space-y-1.5 text-left">
      <div className="flex justify-between items-center text-xs font-medium text-xs text-gray-500 uppercase tracking-wide text-gray-900/50">
        <span>Completion Progress</span>
        <span className="font-mono">{value}%</span>
      </div>
      <div className="w-full h-2 bg-[#E2E8F0] rounded-full overflow-hidden">
        <div
          className="h-full bg-gray-100 rounded-full transition-all duration-500 ease-out"
          style={{ width: `${value}%` }}
        />
      </div>
    </div>
  );
};

// 11. FILE UPLOAD COMPONENT
export interface FileUploadProps {
  onFileSelect: (file: File) => void;
  accept?: string;
  label?: string;
}

export const FileUpload = ({ onFileSelect, accept = ".pdf,.docx,.txt", label }: FileUploadProps) => {
  const [isDragActive, setIsDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setIsDragActive(true);
    } else if (e.type === "dragleave") {
      setIsDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      onFileSelect(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      onFileSelect(e.target.files[0]);
    }
  };

  return (
    <div className="text-left w-full space-y-1.5">
      {label && <label className="text-xs font-medium text-gray-500 uppercase tracking-wide text-gray-500">{label}</label>}
      <div
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`border border-dashed rounded-2xl p-6 sm:p-10 flex flex-col items-center text-center justify-center gap-3.5 transition-all cursor-pointer ${
          isDragActive
            ? "border-gray-800 bg-gray-900/5"
            : "border-gray-200 bg-white hover:border-gray-200 hover:bg-gray-50/50"
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={accept}
          onChange={handleFileChange}
          className="hidden"
        />
        <div className="w-12 h-12 rounded-xl bg-gray-900/5 flex items-center justify-center text-gray-900">
          <UploadCloud className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-semibold text-gray-900">Drag & drop files or click to upload</p>
          <p className="text-xs font-medium text-gray-400 ">Supports PDF, DOCX, TXT up to 10MB</p>
        </div>
      </div>
    </div>
  );
};

// 12. CALENDAR BOOKING SYSTEM
export interface CalendarBookingProps {
  selectedDate: string;
  onDateChange: (date: string) => void;
  selectedTimeSlot: string;
  onTimeSlotChange: (time: string) => void;
  availableSlots?: string[];
}

export const CalendarBooking = ({
  selectedDate,
  onDateChange,
  selectedTimeSlot,
  onTimeSlotChange,
  availableSlots = ["09:00", "10:30", "13:00", "14:30", "16:00"],
}: CalendarBookingProps) => {
  return (
    <div className="bg-white border border-gray-200 rounded-2xl p-5 sm:p-6 space-y-5 text-left shadow-xs">
      <div className="flex items-center gap-2.5">
        <CalendarIcon className="w-5 h-5 text-gray-900" />
        <h4 className="text-sm font-semibold text-gray-900 ">Schedule Available Slot</h4>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Date capture */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-gray-500 tracking-normal">Select Date</label>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => onDateChange(e.target.value)}
            className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-xs font-semibold text-gray-900 outline-none focus:border-gray-800 transition-all"
          />
        </div>

        {/* Time slots */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-gray-500 tracking-normal">Select Available Time</label>
          <div className="grid grid-cols-2 gap-2">
            {availableSlots.map((slot) => {
              const active = selectedTimeSlot === slot;
              return (
                <button
                  key={slot}
                  type="button"
                  onClick={() => onTimeSlotChange(slot)}
                  className={`py-2 px-3 rounded-lg text-xs font-medium text-sm text-gray-900 transition-all border text-center ${
                    active
                      ? "bg-gray-900 text-white border-gray-800 shadow-xs"
                      : "bg-white border-gray-200 text-gray-500 hover:border-gray-200 hover:text-gray-900"
                  }`}
                >
                  {slot}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

// 13. TOAST COMPONENT
export const ToastNotification = ({ message, onClose }: { message: string; onClose?: () => void }) => {
  return (
    <div className="bg-gray-900 border border-white/10 text-white rounded-2xl px-5 py-4 shadow-lg flex items-center justify-between gap-4 max-w-sm w-full mx-auto font-sans">
      <div className="flex items-center gap-2.5">
        <span className="w-2.5 h-2.5 rounded-full bg-gray-100 animate-pulse shrink-0" />
        <p className="text-xs font-medium text-sm text-gray-900 text-left line-clamp-2 leading-relaxed">{message}</p>
      </div>
      {onClose && (
        <button onClick={onClose} className="p-1 text-white/50 hover:text-white transition-colors shrink-0">
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
};

// 14. INLINE MODAL DIALOG
export const ModalDialog = ({
  isOpen,
  title,
  children,
  onClose,
}: {
  isOpen: boolean;
  title: string;
  children: ReactNode;
  onClose: () => void;
}) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 bg-gray-900/40 backdrop-blur-xs flex items-center justify-center z-[150] p-4">
      <div className="bg-white rounded-xl border border-gray-200 w-full max-w-lg shadow-lg overflow-hidden flex flex-col max-h-[90vh]">
        <div className="bg-gray-900 text-white p-5 sm:p-6 flex items-center justify-between shrink-0">
          <h3 className="text-sm sm:text-base font-medium text-xs text-gray-500 uppercase tracking-wide">{title}</h3>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-xl transition-all cursor-pointer text-white">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-6 sm:p-8 text-left">{children}</div>
      </div>
    </div>
  );
};

// 15. RESPONSIVE TABLE CONTAINER
export const ResponsiveTable = ({
  headers,
  children,
}: {
  headers: string[];
  children: ReactNode;
}) => {
  return (
    <div className="w-full bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-xs hover:border-gray-800/20 transition-all duration-300">
      <div className="overflow-x-auto scrollbar-hide">
        <table className="w-full text-left border-collapse min-w-[700px]">
          <thead>
            <tr className="border-b border-gray-200 bg-gray-50/60">
              {headers.map((header, idx) => (
                <th key={idx} className="px-6 py-4.5 text-xs font-semibold text-gray-500 uppercase tracking-[0.2em]">
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {children}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// 16. EMPTY STATE MESSAGE
export const EmptyState = ({ message = "No matching indices found in database.", title = "No Results Found" }: { message?: string; title?: string }) => {
  return (
    <div className="p-8 sm:p-14 text-center border border-dashed border-gray-200 rounded-xl bg-white/40 flex flex-col items-center justify-center gap-3 w-full">
      <div className="w-12 h-12 rounded-full bg-gray-900/5 flex items-center justify-center text-gray-900 mb-2">
        <Info className="w-5 h-5 text-gray-900/60" />
      </div>
      <h4 className="text-sm font-semibold text-gray-900 ">{title}</h4>
      <p className="text-xs text-gray-900/50 font-semibold max-w-xs leading-relaxed">{message}</p>
    </div>
  );
};

// 17. REUSABLE TABS BAR
export const TabsList = ({ tabs, activeTab, onTabSelect }: { tabs: { id: string; label: string; count?: number }[]; activeTab: string; onTabSelect: (id: string) => void }) => {
  return (
    <div className="flex gap-4 sm:gap-6 overflow-x-auto scrollbar-hide border-b border-gray-200 w-full pb-px text-left">
      {tabs.map((tab) => {
        const active = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            onClick={() => onTabSelect(tab.id)}
            className={`pb-3.5 text-xs font-medium text-gray-500 uppercase tracking-wide transition-all relative whitespace-nowrap cursor-pointer ${
              active ? "text-gray-900" : "text-gray-500 hover:text-gray-900"
            }`}
          >
            <span>{tab.label}</span>
            {tab.count !== undefined && <span className="opacity-45 ml-1">({tab.count})</span>}
            {active && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gray-900" />
            )}
          </button>
        );
      })}
    </div>
  );
};

// 18. PAGINATION COMPONENT
export const Pagination = ({
  currentPage,
  totalPages,
  onPageChange,
}: {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}) => {
  return (
    <div className="flex items-center justify-between gap-4 py-4 w-full">
      <button
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage <= 1}
        className="p-2 rounded-xl border border-gray-200 text-gray-900 hover:bg-gray-50 hover:border-gray-300 disabled:opacity-30 disabled:pointer-events-none flex items-center gap-1 font-medium text-xs uppercase"
      >
        <ChevronLeft className="w-4 h-4" /> Prev
      </button>
      <span className="text-xs font-semibold text-gray-500  font-mono">
        Page {currentPage} of {totalPages}
      </span>
      <button
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage >= totalPages}
        className="p-2 rounded-xl border border-gray-200 text-gray-900 hover:bg-gray-50 hover:border-gray-300 disabled:opacity-30 disabled:pointer-events-none flex items-center gap-1 font-medium text-xs uppercase"
      >
        Next <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
};
