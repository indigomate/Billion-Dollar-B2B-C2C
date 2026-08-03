import React from "react";

type HidiLogoProps = {
  className?: string;
  /** Show wordmark next to bars */
  withWordmark?: boolean;
  /** light = dark bars on light bg; dark = white/teal bars on dark bg */
  tone?: "light" | "dark";
  size?: "sm" | "md" | "lg";
};

const SIZE = {
  sm: { gap: "gap-0.5", bars: ["w-4 h-0.5", "w-3 h-0.5", "w-2 h-0.5"], text: "text-lg" },
  md: { gap: "gap-0.5", bars: ["w-5 h-1", "w-4 h-1", "w-3 h-1"], text: "text-xl" },
  lg: { gap: "gap-1", bars: ["w-7 h-1.5", "w-5 h-1.5", "w-4 h-1.5"], text: "text-2xl" },
} as const;

/** Official HIDI three-bar motif + optional wordmark */
export function HidiLogo({
  className = "",
  withWordmark = true,
  tone = "light",
  size = "md",
}: HidiLogoProps) {
  const s = SIZE[size];
  const top = tone === "light" ? "bg-[var(--hidi-slate)]" : "bg-white";
  const mid = "bg-[var(--hidi-teal)]";
  const bot = tone === "light" ? "bg-[var(--hidi-slate)]" : "bg-white";
  const word = tone === "light" ? "text-[var(--hidi-slate)]" : "text-white";

  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <span className={`flex flex-col ${s.gap}`} aria-hidden>
        <span className={`${s.bars[0]} rounded-full ${top}`} />
        <span className={`${s.bars[1]} rounded-full ${mid}`} />
        <span className={`${s.bars[2]} rounded-full ${bot}`} />
      </span>
      {withWordmark ? (
        <span className={`font-display font-normal tracking-tight leading-none ${s.text} ${word}`}>
          HIDI
        </span>
      ) : (
        <span className="sr-only">HIDI</span>
      )}
    </span>
  );
}
