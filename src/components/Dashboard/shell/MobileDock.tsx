import React from "react";
import { NavLink } from "react-router-dom";
import { MoreHorizontal } from "lucide-react";
import { prefetchOnIntent } from "../../../lib/dashboard-prefetch";
import { SEEKER_DOCK } from "./nav-config";

export function MobileDock({ onMore, moreOpen = false }: { onMore: () => void; moreOpen?: boolean }) {
  return (
    <nav
      className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[var(--hidi-border)] bg-white/95 backdrop-blur-md safe-bottom safe-x"
      aria-label="Primary"
    >
      <ul className="grid grid-cols-4">
        {SEEKER_DOCK.map((item) => {
          const Icon = item.icon;
          return (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.end}
                {...prefetchOnIntent(item.to)}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-semibold min-h-14 ${
                    isActive ? "text-[var(--hidi-teal)]" : "text-gray-500"
                  }`
                }
              >
                <Icon className="w-5 h-5" />
                {item.label}
              </NavLink>
            </li>
          );
        })}
        <li>
          <button
            type="button"
            onClick={onMore}
            aria-expanded={moreOpen}
            aria-controls="hidi-more-sheet"
            className={`w-full flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-semibold min-h-14 cursor-pointer ${
              moreOpen ? "text-[var(--hidi-teal)]" : "text-gray-500"
            }`}
          >
            <MoreHorizontal className="w-5 h-5" />
            More
          </button>
        </li>
      </ul>
    </nav>
  );
}
