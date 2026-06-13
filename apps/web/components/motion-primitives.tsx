"use client";

import { AnimatePresence, m, useReducedMotion } from "motion/react";

type MotionContainerProps = {
  children: React.ReactNode;
  className?: string;
};

export function MotionPage({ children, className }: MotionContainerProps) {
  const reduceMotion = useReducedMotion();

  return (
    <m.div
      className={className}
      initial={reduceMotion ? false : { opacity: 0.94, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.38 }}
    >
      {children}
    </m.div>
  );
}

export function MotionReveal({
  children,
  className,
  delay = 0,
  distance = 18,
  visibleInitially = false
}: MotionContainerProps & {
  delay?: number;
  distance?: number;
  visibleInitially?: boolean;
}) {
  const reduceMotion = useReducedMotion();

  return (
    <m.div
      className={className}
      initial={reduceMotion ? false : { opacity: visibleInitially ? 1 : 0, y: distance }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.18 }}
      transition={{ duration: 0.48, delay }}
    >
      {children}
    </m.div>
  );
}

export function MotionStagger({ children, className }: MotionContainerProps) {
  const reduceMotion = useReducedMotion();

  return (
    <m.div
      className={className}
      initial={reduceMotion ? false : "hidden"}
      whileInView="visible"
      viewport={{ once: true, amount: 0.12 }}
      variants={{
        hidden: {},
        visible: {
          transition: {
            delayChildren: 0.04,
            staggerChildren: reduceMotion ? 0 : 0.075
          }
        }
      }}
    >
      {children}
    </m.div>
  );
}

export function MotionStaggerItem({ children, className }: MotionContainerProps) {
  const reduceMotion = useReducedMotion();

  return (
    <m.div
      className={className}
      variants={{
        hidden: reduceMotion ? {} : { opacity: 0, y: 14 },
        visible: { opacity: 1, y: 0 }
      }}
      transition={{ duration: 0.42 }}
    >
      {children}
    </m.div>
  );
}

export function MotionCard({ children, className }: MotionContainerProps) {
  const reduceMotion = useReducedMotion();

  return (
    <m.div
      className={className}
      whileHover={reduceMotion ? undefined : { y: -4 }}
      whileTap={reduceMotion ? undefined : { scale: 0.985 }}
      transition={{ duration: 0.2 }}
    >
      {children}
    </m.div>
  );
}

export function MotionProgress({
  value,
  className
}: {
  value: number;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();
  const safeValue = Math.max(0, Math.min(100, value));

  return (
    <m.div
      className={className}
      initial={reduceMotion ? false : { width: 0 }}
      whileInView={{ width: `${safeValue}%` }}
      viewport={{ once: true, amount: 0.6 }}
      transition={{ duration: reduceMotion ? 0 : 0.65 }}
    />
  );
}

export function MotionDialog({
  open,
  children,
  labelledBy,
  panelClassName,
  backdropClassName = "z-50"
}: {
  open: boolean;
  children: React.ReactNode;
  labelledBy?: string;
  panelClassName: string;
  backdropClassName?: string;
}) {
  return (
    <AnimatePresence>
      {open ? (
        <m.div
          className={`fixed inset-0 grid place-items-center bg-black/60 p-4 backdrop-blur-sm ${backdropClassName}`}
          role="dialog"
          aria-modal="true"
          aria-labelledby={labelledBy}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <m.div
            className={panelClassName}
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.985 }}
            transition={{ duration: 0.26 }}
          >
            {children}
          </m.div>
        </m.div>
      ) : null}
    </AnimatePresence>
  );
}
