"use client";

import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";

export type FeedbackKind = "success" | "error" | "info";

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
  dismiss: () => void;
};

const FeedbackContext = createContext<FeedbackContextValue | null>(null);

export function AppFeedbackProvider({ children }: { children: React.ReactNode }) {
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);

  const dismiss = useCallback(() => setFeedback(null), []);
  const notify = useCallback((next: FeedbackInput) => {
    setFeedback({
      ...next,
      id: Date.now(),
      kind: next.kind ?? "success"
    });
  }, []);

  useEffect(() => {
    if (!feedback || feedback.duration === 0) {
      return;
    }
    const timer = window.setTimeout(dismiss, feedback.duration ?? 5200);
    return () => window.clearTimeout(timer);
  }, [dismiss, feedback]);

  const value = useMemo(() => ({ notify, dismiss }), [dismiss, notify]);

  return (
    <FeedbackContext.Provider value={value}>
      {children}
      <AnimatePresence>
        {feedback ? <FeedbackToast feedback={feedback} onDismiss={dismiss} /> : null}
      </AnimatePresence>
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
  const Icon =
    feedback.kind === "success"
      ? CheckCircle2
      : feedback.kind === "error"
        ? AlertCircle
        : Info;
  const classes =
    feedback.kind === "success"
      ? "border-accent/35 bg-card text-foreground"
      : feedback.kind === "error"
        ? "border-danger/35 bg-card text-foreground"
        : "border-primary/35 bg-card text-foreground";
  const iconClasses =
    feedback.kind === "success"
      ? "bg-accent/10 text-accent"
      : feedback.kind === "error"
        ? "bg-danger/10 text-danger"
        : "bg-primary/10 text-primary";

  return (
    <m.div
      key={feedback.id}
      className={`fixed right-4 top-4 z-[100] flex w-[calc(100%-2rem)] max-w-sm items-start gap-3 rounded-lg border p-4 shadow-soft sm:right-6 sm:top-6 ${classes}`}
      role={feedback.kind === "error" ? "alert" : "status"}
      aria-live={feedback.kind === "error" ? "assertive" : "polite"}
      initial={{ opacity: 0, x: 24, scale: 0.98 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={{ opacity: 0, x: 16, scale: 0.98 }}
      transition={{ duration: 0.24 }}
    >
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${iconClasses}`}>
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{feedback.title}</p>
        <p className="mt-1 text-sm leading-5 text-muted-foreground">{feedback.message}</p>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground"
        aria-label={t("dismissMessage")}
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </m.div>
  );
}
