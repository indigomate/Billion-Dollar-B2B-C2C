import React, { useEffect, useRef, useState } from 'react';
import './ScrambledText.css';

interface ScrambledTextProps {
  radius?: number;
  duration?: number;
  speed?: number;
  scrambleChars?: string;
  className?: string;
  style?: React.CSSProperties;
  children: string;
}

const ScrambledText: React.FC<ScrambledTextProps> = ({
  radius = 100,
  duration = 1.2,
  speed = 0.5,
  scrambleChars = '.:',
  className = '',
  style = {},
  children
}) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const [displayText, setDisplayText] = useState(children);
  const [isScrambling, setIsScrambling] = useState(false);
  const originalText = children;
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const handleMove = (e: PointerEvent) => {
      if (!rootRef.current) return;
      
      const rect = rootRef.current.getBoundingClientRect();
      const dx = e.clientX - (rect.left + rect.width / 2);
      const dy = e.clientY - (rect.top + rect.height / 2);
      const dist = Math.hypot(dx, dy);

      if (dist < radius) {
        if (!isScrambling) {
          setIsScrambling(true);
          scramble();
        }
      } else {
        if (isScrambling) {
          setIsScrambling(false);
          if (timeoutRef.current) clearTimeout(timeoutRef.current);
          setDisplayText(originalText);
        }
      }
    };

    const scramble = () => {
      if (!isScrambling) return;

      const scrambled = originalText
        .split('')
        .map(char => {
          if (char === ' ') return ' ';
          return scrambleChars[Math.floor(Math.random() * scrambleChars.length)];
        })
        .join('');
      
      setDisplayText(scrambled);
      timeoutRef.current = setTimeout(scramble, 100 / speed);
    };

    const el = rootRef.current;
    if (el) {
      el.addEventListener('pointermove', handleMove as EventListener);
      el.addEventListener('pointerleave', () => {
        setIsScrambling(false);
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        setDisplayText(originalText);
      });
    }

    return () => {
      if (el) {
        el.removeEventListener('pointermove', handleMove as EventListener);
      }
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [radius, duration, speed, scrambleChars, isScrambling, originalText]);

  return (
    <div ref={rootRef} className={`text-block ${className}`} style={style}>
      <p className="m-0">{displayText}</p>
    </div>
  );
};

export default ScrambledText;
