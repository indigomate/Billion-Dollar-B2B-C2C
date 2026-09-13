import React, { useEffect, useRef } from 'react';
import { gsap } from 'gsap';

/**
 * ReactBits Fade Content
 * https://www.reactbits.dev/animations/fade-content
 *
 * The original uses ScrollTrigger. The launch film drives captions on a
 * timeline, so this port accepts a `visible` flag instead of a scroll threshold.
 */
interface FadeContentProps {
  children: React.ReactNode;
  visible?: boolean;
  blur?: boolean;
  duration?: number;
  ease?: string;
  delay?: number;
  initialOpacity?: number;
  className?: string;
}

const FadeContent: React.FC<FadeContentProps> = ({
  children,
  visible = true,
  blur = false,
  duration = 0.7,
  ease = 'power2.out',
  delay = 0,
  initialOpacity = 0,
  className = '',
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const primed = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (!primed.current) {
      gsap.set(el, {
        autoAlpha: initialOpacity,
        filter: blur ? 'blur(10px)' : 'blur(0px)',
      });
      primed.current = true;
    }

    gsap.to(el, {
      autoAlpha: visible ? 1 : 0,
      filter: visible ? 'blur(0px)' : blur ? 'blur(10px)' : 'blur(0px)',
      duration,
      delay,
      ease,
    });

    return () => {
      gsap.killTweensOf(el);
    };
  }, [visible, blur, duration, delay, ease, initialOpacity]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
};

export default FadeContent;
