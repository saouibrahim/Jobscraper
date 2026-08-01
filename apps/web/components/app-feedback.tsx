"use client";

import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";

export type FeedbackKind = "success" | "error" | "info";

/** Beyond this the stack covers the page it is reporting on. Oldest goes first. */
const maxVisibleToasts = 3;

type FeedbackInput = {
  kind?: FeedbackKind;
  title: string;
  message: string;
  duration?: number;
};

type FeedbackState = FeedbackInput & {
  id: number;
  kind: FeedbackKind;
};

type FeedbackContextValue = {
  notify: (feedback: FeedbackInput) => void;
  /** Dismisses a specific toast, or the whole stack when called with no id. */
  dismiss: (id?: number) => void;
};

const FeedbackContext = createContext<FeedbackContextValue | null>(null);

export function AppFeedbackProvider({ children }: { children: React.ReactNode }) {
  const [feedback, setFeedback] = useState<FeedbackState[]>([]);
  // Date.now() collides when two events land in the same millisecond, and a
  // duplicate React key drops one of the toasts silently.
  const nextId = useRef(0);

  const dismiss = useCallback((id?: number) => {
    setFeedback((current) => (id === undefined ? [] : current.filter((item) => item.id !== id)));
  }, []);

  const notify = useCallback((next: FeedbackInput) => {
    nextId.current += 1;
    const entry: FeedbackState = { ...next, id: nextId.current, kind: next.kind ?? "success" };
    setFeedback((current) => [...current, entry].slice(-maxVisibleToasts));
  }, []);

  const value = useMemo(() => ({ notify, dismiss }), [dismiss, notify]);

  return (
    <FeedbackContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed right-4 top-4 z-[100] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2 sm:right-6 sm:top-6">
        <AnimatePresence initial={false}>
          {feedback.map((item) => (
            <FeedbackToast key={item.id} feedback={item} onDismiss={() => dismiss(item.id)} />
          ))}
        </AnimatePresence>
      </div>
    </FeedbackContext.Provider>
  );
}

export function useAppFeedback() {
  const context = useContext(FeedbackContext);
  if (!context) {
    throw new Error("useAppFeedback must be used inside AppFeedbackProvider.");
  }
  return context;
}

function FeedbackToast({
  feedback,
  onDismiss
}: {
  feedback: FeedbackState;
  onDismiss: () => void;
}) {
  const t = useTranslations("Common");

  // Each toast owns its own timer, so a later arrival cannot cut an earlier one
  // short and a `duration: 0` toast stays until dismissed.
  useEffect(() => {
    if (feedback.duration === 0) {
      return;
    }
    const timer = window.setTimeout(onDismiss, feedback.duration ?? 5200);
    return () => window.clearTimeout(timer);
  }, [feedback.duration, onDismiss]);

  const Icon =
    feedback.kind === "success" ? CheckCircle2 : feedback.kind === "error" ? AlertCircle : Info;
  const iconClasses =
    feedback.kind === "success"
      ? "bg-success/10 text-success"
      : feedback.kind === "error"
        ? "bg-danger/10 text-danger"
        : "bg-accent text-accent-foreground";

  return (
    <m.div
      layout
      className="pointer-events-auto flex items-start gap-3 rounded-2xl border border-border bg-card p-4 text-card-foreground shadow-3"
      role={feedback.kind === "error" ? "alert" : "status"}
      aria-live={feedback.kind === "error" ? "assertive" : "polite"}
      initial={{ opacity: 0.92, x: 16 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 16 }}
      transition={{ duration: 0.24 }}
    >
      <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${iconClasses}`}>
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium tracking-tight">{feedback.title}</p>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{feedback.message}</p>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        className="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
        aria-label={t("dismissMessage")}
      >
        <X className="size-4" aria-hidden="true" />
      </button>
    </m.div>
  );
}
