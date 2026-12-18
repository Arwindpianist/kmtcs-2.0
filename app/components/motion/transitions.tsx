'use client';

import { type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

const easeOut = [0.22, 1, 0.36, 1] as const;

export const pageTransition = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -6 },
  transition: { duration: 0.28, ease: easeOut },
};

export const panelTransition = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -6 },
  transition: { duration: 0.22, ease: easeOut },
};

/** Soft fade/slide when navigating between routes (use in template.tsx). */
export function PageTransition({ children }: { children: ReactNode }) {
  const reduceMotion = useReducedMotion();

  if (reduceMotion) {
    return <>{children}</>;
  }

  return (
    <motion.div
      initial={pageTransition.initial}
      animate={pageTransition.animate}
      transition={pageTransition.transition}
      className="min-h-0 w-full"
    >
      {children}
    </motion.div>
  );
}

/** Cross-fade panel content when switching tabs, parts, months, or modules. */
export function SwapPanel({
  id,
  children,
  className,
  direction = 0,
}: {
  id: string;
  children: ReactNode;
  className?: string;
  /** Optional horizontal nudge: -1 previous, 1 next */
  direction?: -1 | 0 | 1;
}) {
  const reduceMotion = useReducedMotion();
  const xOffset = direction === 0 ? 0 : direction * 12;

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={id}
        initial={
          reduceMotion
            ? false
            : { opacity: 0, y: direction === 0 ? 8 : 0, x: xOffset }
        }
        animate={{ opacity: 1, y: 0, x: 0 }}
        exit={
          reduceMotion
            ? undefined
            : { opacity: 0, y: direction === 0 ? -6 : 0, x: -xOffset * 0.5 }
        }
        transition={panelTransition.transition}
        className={className}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

/** Subtle enter animation for stacked sections / cards. */
export function FadeIn({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const reduceMotion = useReducedMotion();

  if (reduceMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: easeOut, delay }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
