import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useState } from 'react';
import { AnimatePresence, motion, type Transition } from 'motion/react';

/**
 * ReactBits Rotating Text
 * https://www.reactbits.dev/text-animations/rotating-text
 */
export interface RotatingTextRef {
  next: () => void;
  previous: () => void;
  jumpTo: (index: number) => void;
  reset: () => void;
}

type StaggerFrom = 'first' | 'last' | 'center' | 'random' | number;

export interface RotatingTextProps {
  texts: string[];
  transition?: Transition;
  rotationInterval?: number;
  staggerDuration?: number;
  staggerFrom?: StaggerFrom;
  loop?: boolean;
  auto?: boolean;
  splitBy?: 'characters' | 'words';
  onNext?: (index: number) => void;
  mainClassName?: string;
  elementLevelClassName?: string;
}

function staggerDelay(index: number, total: number, from: StaggerFrom, duration: number): number {
  if (typeof from === 'number') {
    return Math.abs(from - index) * duration;
  }
  switch (from) {
    case 'first':
      return index * duration;
    case 'last':
      return (total - 1 - index) * duration;
    case 'center': {
      const center = Math.floor(total / 2);
      return Math.abs(center - index) * duration;
    }
    case 'random': {
      const randomIndex = Math.floor(Math.random() * total);
      return Math.abs(randomIndex - index) * duration;
    }
    default: {
      const _exhaustive: never = from;
      return _exhaustive;
    }
  }
}

const RotatingText = forwardRef<RotatingTextRef, RotatingTextProps>(
  (
    {
      texts,
      transition = { type: 'spring', damping: 25, stiffness: 300 },
      rotationInterval = 2000,
      staggerDuration = 0.03,
      staggerFrom = 'first',
      loop = true,
      auto = true,
      splitBy = 'characters',
      onNext,
      mainClassName = '',
      elementLevelClassName = '',
    },
    ref
  ) => {
    const [currentTextIndex, setCurrentTextIndex] = useState(0);

    const pieces =
      splitBy === 'words'
        ? texts[currentTextIndex].split(' ')
        : Array.from(texts[currentTextIndex]);

    const handleIndexChange = useCallback(
      (newIndex: number) => {
        setCurrentTextIndex(newIndex);
        onNext?.(newIndex);
      },
      [onNext]
    );

    const next = useCallback(() => {
      const nextIndex =
        currentTextIndex === texts.length - 1 ? (loop ? 0 : currentTextIndex) : currentTextIndex + 1;
      if (nextIndex !== currentTextIndex) handleIndexChange(nextIndex);
    }, [currentTextIndex, texts.length, loop, handleIndexChange]);

    const previous = useCallback(() => {
      const prevIndex =
        currentTextIndex === 0 ? (loop ? texts.length - 1 : currentTextIndex) : currentTextIndex - 1;
      if (prevIndex !== currentTextIndex) handleIndexChange(prevIndex);
    }, [currentTextIndex, texts.length, loop, handleIndexChange]);

    const jumpTo = useCallback(
      (index: number) => {
        const validIndex = Math.max(0, Math.min(index, texts.length - 1));
        if (validIndex !== currentTextIndex) handleIndexChange(validIndex);
      },
      [texts.length, currentTextIndex, handleIndexChange]
    );

    const reset = useCallback(() => {
      if (currentTextIndex !== 0) handleIndexChange(0);
    }, [currentTextIndex, handleIndexChange]);

    useImperativeHandle(ref, () => ({ next, previous, jumpTo, reset }), [
      next,
      previous,
      jumpTo,
      reset,
    ]);

    useEffect(() => {
      if (!auto) return;
      const intervalId = window.setInterval(next, rotationInterval);
      return () => window.clearInterval(intervalId);
    }, [next, rotationInterval, auto]);

    return (
      <span className={`inline-flex overflow-hidden relative ${mainClassName}`}>
        <span className="sr-only">{texts[currentTextIndex]}</span>
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={currentTextIndex}
            className="inline-flex flex-wrap whitespace-pre"
            aria-hidden="true"
            layout
          >
            {pieces.map((piece, index) => (
              <motion.span
                key={`${currentTextIndex}-${index}`}
                initial={{ y: '100%', opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: '-120%', opacity: 0 }}
                transition={{
                  ...transition,
                  delay: staggerDelay(index, pieces.length, staggerFrom, staggerDuration),
                }}
                className={`inline-block ${elementLevelClassName}`}
              >
                {piece}
                {splitBy === 'words' && index < pieces.length - 1 ? '\u00A0' : null}
              </motion.span>
            ))}
          </motion.span>
        </AnimatePresence>
      </span>
    );
  }
);

RotatingText.displayName = 'RotatingText';
export default RotatingText;
