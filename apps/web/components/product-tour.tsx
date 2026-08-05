"use client";

import { ArrowLeft, ArrowRight, Check, Compass, X } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useState } from "react";

import { setupRoute } from "@/components/setup-gate";
import { getProfile, updateProfile } from "@/lib/client-api";
import { errorDetail, reportSupportEvent } from "@/lib/support";

const tourStoragePrefix = "jobscraper.productTour.completed";
const restartEvent = "jobscraper:restart-product-tour";

type HighlightBox = {
  top: number;
  left: number;
  width: number;
  height: number;
};

export function ProductTour({ children }: { children: React.ReactNode }) {
  const t = useTranslations("Tour");
  const steps = [
    { target: "dashboard", title: t("dashboardTitle"), body: t("dashboardBody") },
    { target: "cv-studio", title: t("cvTitle"), body: t("cvBody") },
    { target: "preferences", title: t("preferencesTitle"), body: t("preferencesBody") },
    { target: "listings", title: t("listingsTitle"), body: t("listingsBody") },
    { target: "application-tracker", title: t("pipelineTitle"), body: t("pipelineBody") }
  ] as const;
  const pathname = usePathname();
  const [profileId, setProfileId] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [highlight, setHighlight] = useState<HighlightBox | null>(null);
  const step = steps[stepIndex];

  // The tour must not run during first-run setup. It is mounted inside
  // SetupGate, so on /workspace/welcome it would otherwise start over the wizard and
  // point at sidebar targets that the full-bleed wizard does not render —
  // leaving it to fall back to its centered overlay on top of the form. The
  // tour explains a workspace the user has not reached yet; it waits.
  const onSetupRoute = pathname === setupRoute;

  useEffect(() => {
    if (onSetupRoute) {
      return;
    }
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
    // onSetupRoute must be a dependency, not just an early-return guard. The
    // wizard finishes with a client-side navigation, so this layout never
    // remounts — with an empty array the effect would stay bailed out from its
    // one run on /workspace/welcome and the tour would never start at all.
  }, [onSetupRoute]);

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

  const progress = useMemo(
    () => t("progress", { current: stepIndex + 1, total: steps.length }),
    [stepIndex, steps.length, t]
  );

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
      <AnimatePresence initial={false}>
      {/* Belt and braces: a tour already open when the user is bounced to
          setup — a lapsed-terms account, say — closes rather than sitting on
          top of the wizard. */}
      {isOpen && !onSetupRoute ? (
        <m.div
          className="fixed inset-0 z-[100]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          {highlight ? (
            <div
              className="pointer-events-none fixed rounded-xl border-2 border-primary bg-transparent shadow-[0_0_0_9999px_hsl(var(--navy)/0.72)] transition-all duration-200"
              style={highlight}
            />
          ) : (
            <div className="pointer-events-none fixed inset-0 bg-navy/75" />
          )}
          <m.section
            key={step.target}
            className="fixed inset-x-4 bottom-4 z-[110] mx-auto w-auto max-w-lg rounded-3xl border border-border bg-card p-6 text-card-foreground shadow-3 sm:bottom-7 sm:p-7"
            role="dialog"
            aria-modal="true"
            aria-labelledby="product-tour-title"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24 }}
          >
            <div className="flex items-start justify-between gap-4">
              <span className="grid size-11 place-items-center rounded-xl border border-accent-border bg-accent text-accent-foreground">
                <Compass className="size-5" aria-hidden="true" />
              </span>
              <button
                type="button"
                onClick={() => void finish()}
                className="grid size-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
                aria-label={t("skip")}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-5 font-mono text-[12px] text-deep-blue">{progress}</p>
            <h2 id="product-tour-title" className="mt-2 text-2xl font-medium tracking-tighter">
              {step.title}
            </h2>
            <p className="mt-3 leading-relaxed text-muted-foreground">{step.body}</p>
            <div className="mt-7 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setStepIndex((current) => Math.max(0, current - 1))}
                disabled={stepIndex === 0}
                className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-medium transition-colors hover:bg-muted disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:ring-offset-card"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                {t("back")}
              </button>
              {stepIndex === steps.length - 1 ? (
                <button
                  type="button"
                  onClick={() => void finish()}
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground shadow-2 transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  {t("finish")}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setStepIndex((current) => Math.min(steps.length - 1, current + 1))}
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground shadow-2 transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                >
                  {t("next")}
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
