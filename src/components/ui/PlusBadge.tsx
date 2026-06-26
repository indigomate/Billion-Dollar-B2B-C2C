import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { BadgeCheck } from 'lucide-react';

export function PlusBadge({ showTooltip = true }: { showTooltip?: boolean }) {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <div 
      className="relative inline-flex items-center"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <BadgeCheck className="w-5 h-5 text-[#7C3AED] ml-1" />
      
      {showTooltip && (
        <AnimatePresence>
          {isHovered && (
            <motion.div
              initial={{ opacity: 0, y: 5, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 5, scale: 0.95 }}
              transition={{ duration: 0.15 }}
              className="absolute z-50 bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 bg-white rounded-lg shadow-xl border border-gray-100 p-3"
            >
              <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-white border-b border-r border-gray-100 rotate-45 transform" />
              <p className="text-xs font-medium text-[#0B2530] text-center relative z-10 leading-relaxed">
                <strong className="block text-[#7C3AED] mb-0.5">Verified HIDI Plus Member:</strong> 
                Credibility and identity authenticated by enterprise tracking loops.
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </div>
  );
}
