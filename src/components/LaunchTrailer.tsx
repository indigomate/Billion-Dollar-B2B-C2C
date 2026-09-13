import React, { useEffect, useMemo, useRef, useState } from "react";
import { gsap } from "gsap";
import { HidiLogo } from "./ui/HidiLogo";
import BlurText from "./ui/BlurText";
import DotField from "./ui/DotField";
import FadeContent from "./ui/FadeContent";
import PixelTransition from "./ui/PixelTransition";
import RotatingText from "./ui/RotatingText";
import CardSwap, { Card } from "./ui/CardSwap";
import "./LaunchTrailer.css";

/**
 * Timed 9:16 launch film.
 * Motion from ReactBits: Pixel Transition, Fade Content, Rotating Text,
 * Blur Text, Card Swap, Dot Field. Screenshots Ken-Burns zoom with GSAP.
 * https://www.reactbits.dev
 */

const SCENE_IDS = [
  "intro",
  "hero",
  "corridor",
  "swap",
  "pipeline",
  "pricing",
  "cta",
] as const;

type SceneId = (typeof SCENE_IDS)[number];

const SCENE_BEATS: { id: SceneId; duration: number }[] = [
  { id: "intro", duration: 4.4 },
  { id: "hero", duration: 4.4 },
  { id: "corridor", duration: 4.0 },
  { id: "swap", duration: 7.0 },
  { id: "pipeline", duration: 4.2 },
  { id: "pricing", duration: 4.2 },
  { id: "cta", duration: 5.2 },
];

export const LAUNCH_TRAILER_MS =
  SCENE_BEATS.reduce((sum, beat) => sum + beat.duration, 0) * 1000 + 800;

type LaunchWindow = Window & { __HIDI_LAUNCH_DONE?: boolean };

function captionFor(scene: SceneId): { kicker: string; title: string } {
  switch (scene) {
    case "intro":
      return { kicker: "HIDI", title: "Land your job abroad." };
    case "hero":
      return { kicker: "The corridor", title: "From home to a visa you can start." };
    case "corridor":
      return { kicker: "Your corridor", title: "Zimbabwe → United States. H-1B ready." };
    case "swap":
      return { kicker: "The product", title: "Jobs. Blueprints. Mentors." };
    case "pipeline":
      return { kicker: "Eight stages", title: "From corridor match to visa filed." };
    case "pricing":
      return { kicker: "HIDI Pro", title: "Start free. Upgrade when you're ready." };
    case "cta":
      return { kicker: "Now live", title: "hidijobs.com" };
    default: {
      const _exhaustive: never = scene;
      return _exhaustive;
    }
  }
}

function shotFor(scene: SceneId): string | null {
  switch (scene) {
    case "intro":
    case "swap":
    case "cta":
      return null;
    case "hero":
      return "/launch/hero.jpg";
    case "corridor":
      return "/launch/corridor.jpg";
    case "pipeline":
      return "/launch/pipeline.jpg";
    case "pricing":
      return "/launch/pricing.jpg";
    default: {
      const _exhaustive: never = scene;
      return _exhaustive;
    }
  }
}

function FullBleedShot({ src, alt, active }: { src: string; alt: string; active: boolean }) {
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const img = imgRef.current;
    if (!img) return;
    gsap.killTweensOf(img);
    if (!active) {
      gsap.set(img, { scale: 1.04 });
      return;
    }
    gsap.fromTo(
      img,
      { scale: 1.02 },
      { scale: 1.14, duration: 4.8, ease: "power1.inOut" }
    );
    return () => {
      gsap.killTweensOf(img);
    };
  }, [active, src]);

  return (
    <div className="absolute inset-0 overflow-hidden">
      <img ref={imgRef} src={src} alt={alt} className="w-full h-full object-cover object-top" />
      <div className="absolute inset-x-0 bottom-0 h-52 bg-gradient-to-t from-[#0F2934] via-[#0F2934]/75 to-transparent" />
    </div>
  );
}

function markLaunchDone() {
  if (typeof window === "undefined") return;
  const launchWindow = window as LaunchWindow;
  launchWindow.__HIDI_LAUNCH_DONE = true;
  window.dispatchEvent(new Event("hidi-launch-complete"));
}

export function LaunchTrailer() {
  const loop = useMemo(() => {
    if (typeof window === "undefined") return false;
    return new URLSearchParams(window.location.search).get("loop") === "1";
  }, []);
  const [scene, setScene] = useState<SceneId>("intro");
  const [wipeKey, setWipeKey] = useState(0);
  const [done, setDone] = useState(false);
  const [playId, setPlayId] = useState(0);
  const caption = captionFor(scene);
  const shot = shotFor(scene);

  useEffect(() => {
    const launchWindow = window as LaunchWindow;
    launchWindow.__HIDI_LAUNCH_DONE = false;
    setDone(false);
    setScene("intro");
    setWipeKey(0);

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setScene("cta");
      setDone(true);
      markLaunchDone();
      return;
    }

    const tl = gsap.timeline({
      onComplete: () => {
        setDone(true);
        markLaunchDone();
        if (loop) {
          window.setTimeout(() => setPlayId((id) => id + 1), 600);
        }
      },
    });

    let cursor = 0;
    SCENE_BEATS.forEach((beat, index) => {
      if (index === 0) {
        tl.call(() => setScene(beat.id), undefined, cursor);
      } else {
        tl.call(() => setWipeKey((key) => key + 1), undefined, cursor);
        tl.call(() => setScene(beat.id), undefined, cursor + 0.32);
      }
      cursor += beat.duration;
    });
    // Hold the final CTA on screen; otherwise the timeline ends when CTA starts.
    tl.to({}, { duration: 0.05 }, cursor);

    return () => {
      tl.kill();
    };
  }, [loop, playId]);

  return (
    <div
      className="launch-stage font-sans"
      data-testid="launch-trailer"
      data-scene={scene}
      data-complete={done ? "true" : "false"}
    >
      <div className="absolute inset-0 opacity-50 pointer-events-none">
        <DotField
          dotRadius={1.2}
          dotSpacing={16}
          bulgeStrength={50}
          glowRadius={140}
          sparkle={false}
          gradientFrom="rgba(16, 122, 101, 0.4)"
          gradientTo="rgba(16, 122, 101, 0.12)"
          glowColor="#10b981"
        />
      </div>

      <PixelTransition
        burstKey={wipeKey}
        gridSize={7}
        pixelColor="#1ABC9C"
        animationStepDuration={0.55}
        className="pointer-events-none fixed inset-0 z-50 h-screen w-screen"
        style={{ position: "fixed", inset: 0, zIndex: 50, paddingTop: 0, height: "100vh", width: "100vw" }}
      />

      <div className="launch-frame">
        {shot ? <FullBleedShot src={shot} alt={caption.title} active /> : null}

        <div className="relative z-10 flex items-center justify-between mb-6">
          <HidiLogo tone="dark" size="md" />
          <span className="text-[10px] uppercase tracking-[0.22em] text-white/50">Launch</span>
        </div>

        <div className="relative z-10 flex-1 flex items-center justify-center min-h-0">
          {scene === "intro" ? (
            <div className="text-center px-2">
              <HidiLogo tone="dark" size="lg" className="justify-center mb-8" />
              <BlurText
                key={`intro-${playId}`}
                text="Land your job abroad."
                delay={40}
                animateBy="words"
                direction="top"
                className="text-[2.1rem] leading-[1.12] font-semibold font-display text-white text-center justify-center"
              />
              <div className="mt-5 text-sm text-white/70 font-medium">
                For{" "}
                <RotatingText
                  texts={["Jobs", "Blueprints", "Mentors", "Visas"]}
                  rotationInterval={900}
                  splitBy="characters"
                  staggerDuration={0.025}
                  mainClassName="text-[#7dccb6] font-semibold align-baseline"
                />
              </div>
            </div>
          ) : null}

          {scene === "swap" ? (
            <div className="w-full h-[72vh] relative flex items-center justify-center overflow-visible">
              <div className="origin-center scale-[1.55] sm:scale-[1.7]">
              <CardSwap
                width={300}
                height={540}
                cardDistance={40}
                verticalDistance={46}
                delay={1600}
                pauseOnHover={false}
                skewAmount={4}
                easing="linear"
              >
                <Card className="launch-swap-card">
                  <img src="/launch/jobs.jpg" alt="Corridor jobs feed" />
                </Card>
                <Card className="launch-swap-card">
                  <img src="/launch/blueprints.jpg" alt="Corridor blueprints" />
                </Card>
                <Card className="launch-swap-card">
                  <img src="/launch/consult.jpg" alt="Book a mentor consultation" />
                </Card>
              </CardSwap>
              </div>
            </div>
          ) : null}

          {scene === "cta" ? (
            <div className="text-center px-4">
              <HidiLogo tone="dark" size="lg" className="justify-center mb-6" />
              <BlurText
                key={`cta-${playId}`}
                text="Copy the people who already got hired."
                delay={35}
                animateBy="words"
                direction="top"
                className="text-[1.85rem] leading-[1.15] font-semibold font-display text-white text-center justify-center"
              />
              <a
                href="https://hidijobs.com/waitlist"
                className="mt-8 inline-flex items-center justify-center rounded-2xl bg-[#107A65] text-white px-6 py-3.5 text-sm font-semibold shadow-lg shadow-emerald-900/30"
              >
                Join the waitlist
              </a>
              <p className="mt-4 text-xs tracking-[0.18em] uppercase text-white/50">hidijobs.com</p>
            </div>
          ) : null}
        </div>

        <FadeContent key={scene} visible blur duration={0.55} className="relative z-10 mt-6 text-center min-h-[72px]">
          <p className="text-[10px] uppercase tracking-[0.2em] text-[#7dccb6] mb-1.5">{caption.kicker}</p>
          <p className="text-base font-display font-semibold text-white leading-snug">{caption.title}</p>
        </FadeContent>

        {done && !loop ? (
          <button
            type="button"
            className="absolute bottom-4 right-4 text-[10px] uppercase tracking-[0.16em] text-white/40 hover:text-white/80"
            onClick={() => setPlayId((id) => id + 1)}
          >
            Replay
          </button>
        ) : null}
      </div>
    </div>
  );
}
