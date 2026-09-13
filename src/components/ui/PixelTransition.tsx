import React, { useEffect, useRef, type CSSProperties } from 'react';
import { gsap } from 'gsap';

/**
 * ReactBits Pixel Transition
 * https://www.reactbits.dev/animations/pixel-transition
 *
 * Adds a `burstKey` wipe so the launch film can dissolve between scenes
 * without hover. Hover/click behaviour from the original component is kept.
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
  /** Controlled reveal of `secondContent`. */
  active?: boolean;
  /** Increment to play a cover/uncover wipe (used by the launch trailer). */
  burstKey?: number;
}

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
  const containerRef = useRef<HTMLDivElement>(null);
  const pixelGridRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLDivElement>(null);
  const delayedCallRef = useRef<gsap.core.Tween | null>(null);
  const isActiveRef = useRef(false);
  const lastBurstRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    const pixelGridEl = pixelGridRef.current;
    if (!pixelGridEl) return;

    pixelGridEl.innerHTML = '';

    for (let row = 0; row < gridSize; row++) {
      for (let col = 0; col < gridSize; col++) {
        const pixel = document.createElement('div');
        pixel.classList.add('pixelated-image-card__pixel');
        pixel.classList.add('absolute', 'hidden');
        pixel.style.backgroundColor = pixelColor;

        const size = 100 / gridSize;
        pixel.style.width = `${size}%`;
        pixel.style.height = `${size}%`;
        pixel.style.left = `${col * size}%`;
        pixel.style.top = `${row * size}%`;

        pixelGridEl.appendChild(pixel);
      }
    }
  }, [gridSize, pixelColor]);

  const animatePixels = (activate: boolean, uncover = true): void => {
    isActiveRef.current = activate;

    const pixelGridEl = pixelGridRef.current;
    const activeEl = activeRef.current;
    if (!pixelGridEl) return;

    const pixels = pixelGridEl.querySelectorAll<HTMLElement>('.pixelated-image-card__pixel');
    if (!pixels.length) return;

    gsap.killTweensOf(pixels);
    if (delayedCallRef.current) {
      delayedCallRef.current.kill();
    }

    gsap.set(pixels, { display: 'none' });

    const totalPixels = pixels.length;
    const staggerDuration = animationStepDuration / totalPixels;

    gsap.to(pixels, {
      display: 'block',
      duration: 0,
      stagger: {
        each: staggerDuration,
        from: 'random',
      },
    });

    delayedCallRef.current = gsap.delayedCall(animationStepDuration, () => {
      if (activeEl) {
        activeEl.style.display = activate ? 'block' : 'none';
        activeEl.style.pointerEvents = activate ? 'none' : '';
      }
    });

    if (uncover) {
      gsap.to(pixels, {
        display: 'none',
        duration: 0,
        delay: animationStepDuration,
        stagger: {
          each: staggerDuration,
          from: 'random',
        },
      });
    }
  };

  useEffect(() => {
    if (typeof active !== 'boolean') return;
    if (active === isActiveRef.current) return;
    animatePixels(active);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, animationStepDuration]);

  useEffect(() => {
    if (burstKey === undefined) return;
    if (lastBurstRef.current === undefined) {
      lastBurstRef.current = burstKey;
      return;
    }
    if (lastBurstRef.current === burstKey) return;
    lastBurstRef.current = burstKey;
    animatePixels(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [burstKey, animationStepDuration]);

  const handleEnter = (): void => {
    if (!isActiveRef.current) animatePixels(true);
  };
  const handleLeave = (): void => {
    if (isActiveRef.current && !once) animatePixels(false);
  };
  const handleClick = (): void => {
    if (!isActiveRef.current) animatePixels(true);
    else if (isActiveRef.current && !once) animatePixels(false);
  };

  const interactive = active === undefined && burstKey === undefined;

  return (
    <div
      ref={containerRef}
      className={`relative overflow-hidden ${className}`}
      style={{
        ...style,
        ...(firstContent || secondContent ? { paddingTop: aspectRatio } : undefined),
      }}
      onMouseEnter={interactive ? handleEnter : undefined}
      onMouseLeave={interactive ? handleLeave : undefined}
      onClick={interactive ? handleClick : undefined}
    >
      {firstContent ? (
        <div className="absolute inset-0 w-full h-full">{firstContent}</div>
      ) : null}
      <div
        ref={activeRef}
        className="absolute inset-0 w-full h-full"
        style={{ display: 'none' }}
      >
        {secondContent}
      </div>
      <div ref={pixelGridRef} className="absolute inset-0 w-full h-full z-[3] pointer-events-none" />
    </div>
  );
};

export default PixelTransition;
