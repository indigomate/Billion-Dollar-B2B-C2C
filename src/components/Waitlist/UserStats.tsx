import React, { useState, useEffect } from "react";
import { motion } from "motion/react";
import { Target, Users } from "lucide-react";
import { subscribeWaitlistCounts } from "../../lib/db-service";

interface UserStatsProps {
  onCountsLoaded?: (counts: { seekerCount: number; earnerCount: number }) => void;
}

export function UserStats({ onCountsLoaded }: UserStatsProps) {
  const [seekerCount, setSeekerCount] = useState<number>(842);
  const [earnerCount, setEarnerCount] = useState<number>(759);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    // Subscribe to real-time waitlist counts directly from the Firebase Firestore collection
    const unsubscribe = subscribeWaitlistCounts((counts) => {
      setSeekerCount(counts.seekerCount);
      setEarnerCount(counts.earnerCount);
      setLoading(false);
      if (onCountsLoaded) {
        onCountsLoaded(counts);
      }
    });

    return () => {
      unsubscribe();
    };
  }, [onCountsLoaded]);

  return (
    <div id="waitlist-realtime-stats-container" className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-2xl mx-auto w-full">
      {/* Seeker Realtime Progress Card */}
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.1 }}
        className="space-y-2.5 p-5 bg-white rounded-3xl border border-gray-100 shadow-[0_4px_35px_rgba(0,0,0,0.015)] text-left relative overflow-hidden"
      >
        <div className="flex justify-between items-center text-xs font-bold text-gray-500">
          <span className="uppercase tracking-wider flex items-center gap-1.5 text-[#1ABC9C]">
            <Target className="w-3.5 h-3.5" /> Seeker Capacity Status
          </span>
          <span className="text-[#1ABC9C] font-extrabold">
            {loading ? (
              <span className="inline-block w-8 h-3 bg-gray-100 animate-pulse rounded" />
            ) : (
              `${seekerCount} / 1,000`
            )}
          </span>
        </div>
        <div className="w-full h-2.5 bg-gray-50 border border-gray-100 rounded-full overflow-hidden">
          <motion.div 
            initial={{ width: 0 }}
            animate={{ width: `${(seekerCount / 1000) * 100}%` }}
            transition={{ duration: 1.5, ease: "easeOut" }}
            className="h-full bg-gradient-to-r from-[#1ABC9C] to-[#16A085]"
          />
        </div>
        <div className="flex justify-between items-center text-[10px] text-gray-400 font-semibold">
          <span>{1000 - seekerCount} available spots left</span>
          <span className="text-emerald-500 bg-emerald-50 px-1.5 py-0.5 rounded-md font-bold text-[9px] uppercase tracking-wider animate-pulse">
            Live Updates Enabled
          </span>
        </div>
      </motion.div>

      {/* Earner Realtime Progress Card */}
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.15 }}
        className="space-y-2.5 p-5 bg-white rounded-3xl border border-gray-100 shadow-[0_4px_35px_rgba(0,0,0,0.015)] text-left relative overflow-hidden"
      >
        <div className="flex justify-between items-center text-xs font-bold text-gray-500">
          <span className="uppercase tracking-wider flex items-center gap-1.5 text-[#2C3E50]">
            <Users className="w-3.5 h-3.5" /> Earner Capacity Status
          </span>
          <span className="text-[#2C3E50] font-extrabold">
            {loading ? (
              <span className="inline-block w-8 h-3 bg-gray-100 animate-pulse rounded" />
            ) : (
              `${earnerCount} / 1,000`
            )}
          </span>
        </div>
        <div className="w-full h-2.5 bg-gray-50 border border-gray-100 rounded-full overflow-hidden">
          <motion.div 
            initial={{ width: 0 }}
            animate={{ width: `${(earnerCount / 1000) * 100}%` }}
            transition={{ duration: 1.5, ease: "easeOut" }}
            className="h-full bg-gradient-to-r from-[#2C3E50] to-[#34495E]"
          />
        </div>
        <div className="flex justify-between items-center text-[10px] text-gray-400 font-semibold">
          <span>{1000 - earnerCount} available spots left</span>
          <span className="text-amber-500 bg-amber-50 px-1.5 py-0.5 rounded-md font-bold text-[9px] uppercase tracking-wider">
            Vetted Professional Hub
          </span>
        </div>
      </motion.div>
    </div>
  );
}
