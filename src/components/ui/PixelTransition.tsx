import React, { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';

/**
 * ReactBits Pixel Transition
 * https://www.reactbits.dev/animations/pixel-transition
 *
 * Hover/click still swaps two layers. `burstKey` plays a full-screen pixel
 * dissolve for the timed launch film.
 */
interface PixelTransitionProps {
  firstContent?: React.ReactNode;
  secondContent?: React.ReactNode;
  gridSize?: number;
  pixelColor?: string;
  animationStepDuration?: number;
  once?: boolean;
  className?: string;
  style?: CSSProperties;
  aspectRatio?: string;
  active?: boolean;
  burstKey?: number;
}

type WipePhase = 'idle' | 'cover' | 'clear';

const PixelTransition: React.FC<PixelTransitionProps> = ({
  firstContent,
  secondContent,
  gridSize = 7,
  pixelColor = 'currentColor',
  animationStepDuration = 0.3,
  once = false,
  aspectRatio = '100%',
  className = '',
  style = {},
  active,
  burstKey,
}) => {
  const [hoverActive, setHoverActive] = useState(false);
  const [wipePhase, setWipePhase] = useState<WipePhase>('idle');
  const lastBurstRef = useRef<number | undefined>(undefined);
  const shown = typeof active === 'boolean' ? active : hoverActive;

  const cells = useMemo(
    () => Array.from({ length: gridSize * gridSize }, (_, index) => index),
    [gridSize]
  );

  useEffect(() => {
    if (burstKey === undefined) return;
    if (lastBurstRef.current === burstKey) return;
    if (lastBurstRef.current === undefined && burstKey === 0) {
      lastBurstRef.current = burstKey;
      return;
    }
    lastBurstRef.current = burstKey;
    setWipePhase('cover');
    const coverMs = animationStepDuration * 1000;
    const clearTimer = window.setTimeout(() => setWipePhase('clear'), coverMs);
    const idleTimer = window.setTimeout(() => setWipePhase('idle'), coverMs * 2);
    return () => {
      window.clearTimeout(clearTimer);
      window.clearTimeout(idleTimer);
    };
  }, [burstKey, animationStepDuration]);

  const handleEnter = (): void => {
    if (!shown) setHoverActive(true);
  };
  const handleLeave = (): void => {
    if (shown && !once) setHoverActive(false);
  };
  const handleClick = (): void => {
    if (!shown) setHoverActive(true);
    else if (shown && !once) setHoverActive(false);
  };

  const interactive = active === undefined && burstKey === undefined;
  const overlay = wipePhase !== 'idle';

  return (
    <div
      className={`overflow-hidden ${className}`}
      style={{
        position: className.includes('fixed') || className.includes('absolute') ? undefined : 'relative',
        ...style,
        ...(firstContent || secondContent ? { paddingTop: aspectRatio } : undefined),
      }}
      onMouseEnter={interactive ? handleEnter : undefined}
      onMouseLeave={interactive ? handleLeave : undefined}
      onClick={interactive ? handleClick : undefined}
    >
      {firstContent ? (
        <div className="absolute inset-0 w-full h-full" style={{ opacity: shown ? 0 : 1 }}>
          {firstContent}
        </div>
      ) : null}
      {secondContent ? (
        <div
          className="absolute inset-0 w-full h-full"
          style={{ opacity: shown ? 1 : 0, pointerEvents: shown ? 'none' : undefined }}
        >
          {secondContent}
        </div>
      ) : null}
      {overlay && typeof document !== 'undefined'
        ? createPortal(
            <div
              className="fixed inset-0 z-[80] grid pointer-events-none p-[3px] gap-[3px]"
              style={{ gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))` }}
            >
              {cells.map((cell) => (
                <motion.div
                  key={`${burstKey}-${cell}`}
                  initial={{ opacity: 0, scale: 0.2 }}
                  animate={{
                    opacity: wipePhase === 'cover' ? 1 : 0,
                    scale: wipePhase === 'cover' ? 1 : 0.2,
                  }}
                  transition={{
                    duration: 0.2,
                    delay: Math.abs(Math.sin(cell * 12.9898 + cell * 0.37)) * 0.42,
                  }}
                  className="rounded-sm"
                  style={{ backgroundColor: pixelColor }}
                />
              ))}
            </div>,
            document.body
          )
        : null}
    </div>
  );
};

export default PixelTransition;
