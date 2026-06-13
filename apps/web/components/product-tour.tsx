"use client";

import { ArrowLeft, ArrowRight, Check, Compass, X } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

import { getProfile, updateProfile } from "@/lib/client-api";
import { errorDetail, reportSupportEvent } from "@/lib/support";

const tourStoragePrefix = "jobscraper.productTour.completed";
const restartEvent = "jobscraper:restart-product-tour";

const steps = [
  {
    target: "dashboard",
    title: "Your job-search overview",
    body: "The dashboard shows your best matches, setup progress, applications, and the next useful action."
  },
  {
    target: "cv-studio",
    title: "Start with your CV",
    body: "Upload and analyze a CV, review its score, and choose which saved CV should power job compatibility."
  },
  {
    target: "preferences",
    title: "Tell JobScraper what you want",
    body: "Add target roles, locations, skills, salary preferences, and remote-work choices."
  },
  {
    target: "sources",
    title: "Choose where to search",
    body: "Discover public career sites and ATS sources for your location, then save the sources you want monitored."
  },
  {
    target: "listings",
    title: "Scrape and rank jobs",
    body: "Start scraping from Listings. New jobs appear progressively and can be sorted by CV compatibility."
  },
  {
    target: "pipeline",
    title: "Track every application",
    body: "Move jobs through Applied, Interview, and Offer stages so follow-ups do not get lost."
  }
] as const;

type HighlightBox = {
  top: number;
  left: number;
  width: number;
  height: number;
};

export function ProductTour({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [profileId, setProfileId] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [highlight, setHighlight] = useState<HighlightBox | null>(null);
  const step = steps[stepIndex];

  useEffect(() => {
    let mounted = true;
    getProfile()
      .then((profile) => {
        if (!mounted) {
          return;
        }
        setProfileId(profile.id);
        const completedLocally = window.localStorage.getItem(`${tourStoragePrefix}.${profile.id}`) === "true";
        if (!profile.product_tour_completed_at && !completedLocally) {
          window.setTimeout(() => mounted && setIsOpen(true), 450);
        }
      })
      .catch((error) => {
        void reportSupportEvent({
          type: "error",
          title: "Product tour status failed to load",
          message: errorDetail(error),
          severity: "low"
        });
      });

    const restart = () => {
      setStepIndex(0);
      setIsOpen(true);
    };
    window.addEventListener(restartEvent, restart);
    return () => {
      mounted = false;
      window.removeEventListener(restartEvent, restart);
    };
  }, []);

  const refreshHighlight = useCallback(() => {
    if (!isOpen) {
      setHighlight(null);
      return;
    }
    const candidates = Array.from(document.querySelectorAll<HTMLElement>(`[data-tour="${step.target}"]`));
    const target = candidates.find((element) => {
      const box = element.getBoundingClientRect();
      const style = window.getComputedStyle(element);
      return box.width > 0 && box.height > 0 && style.visibility !== "hidden" && style.display !== "none";
    });
    if (!target) {
      setHighlight(null);
      return;
    }
    const box = target.getBoundingClientRect();
    setHighlight({
      top: Math.max(8, box.top - 6),
      left: Math.max(8, box.left - 6),
      width: box.width + 12,
      height: box.height + 12
    });
  }, [isOpen, step.target]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(refreshHighlight);
    window.addEventListener("resize", refreshHighlight);
    window.addEventListener("scroll", refreshHighlight, true);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", refreshHighlight);
      window.removeEventListener("scroll", refreshHighlight, true);
    };
  }, [pathname, refreshHighlight]);

  const progress = useMemo(() => `${stepIndex + 1} of ${steps.length}`, [stepIndex]);

  async function finish() {
    setIsOpen(false);
    if (profileId) {
      window.localStorage.setItem(`${tourStoragePrefix}.${profileId}`, "true");
    }
    try {
      await updateProfile({ product_tour_completed_at: new Date().toISOString() });
    } catch (error) {
      void reportSupportEvent({
        type: "error",
        title: "Product tour completion failed to save",
        message: errorDetail(error),
        severity: "low"
      });
    }
  }

  return (
    <>
      {children}
      <AnimatePresence>
      {isOpen ? (
        <m.div
          className="fixed inset-0 z-[100]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          {highlight ? (
            <div
              className="pointer-events-none fixed rounded-lg border-2 border-primary bg-transparent shadow-[0_0_0_9999px_rgba(3,7,18,0.72)] transition-all duration-200"
              style={highlight}
            />
          ) : (
            <div className="pointer-events-none fixed inset-0 bg-navy/75" />
          )}
          <m.section
            key={step.target}
            className="fixed inset-x-4 bottom-4 z-[110] mx-auto w-auto max-w-lg rounded-lg border border-border bg-card p-5 text-card-foreground shadow-soft sm:bottom-7 sm:p-6"
            role="dialog"
            aria-modal="true"
            aria-labelledby="product-tour-title"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24 }}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Compass className="h-5 w-5" aria-hidden="true" />
              </div>
              <button
                type="button"
                onClick={() => void finish()}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted-foreground transition hover:bg-muted hover:text-foreground"
                aria-label="Skip product tour"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-4 text-xs font-semibold uppercase tracking-[0.18em] text-primary">{progress}</p>
            <h2 id="product-tour-title" className="mt-1 text-xl font-semibold tracking-normal">{step.title}</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{step.body}</p>
            <div className="mt-5 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setStepIndex((current) => Math.max(0, current - 1))}
                disabled={stepIndex === 0}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-border px-3 text-sm font-semibold transition hover:bg-muted disabled:opacity-40"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back
              </button>
              {stepIndex === steps.length - 1 ? (
                <button
                  type="button"
                  onClick={() => void finish()}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground"
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  Finish
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setStepIndex((current) => Math.min(steps.length - 1, current + 1))}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground"
                >
                  Next
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </m.section>
        </m.div>
      ) : null}
      </AnimatePresence>
    </>
  );
}

export function restartProductTour() {
  window.dispatchEvent(new Event(restartEvent));
}
