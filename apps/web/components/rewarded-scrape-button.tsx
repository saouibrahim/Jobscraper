"use client";

import { CircleAlert, LoaderCircle, Play, ShieldCheck, X } from "lucide-react";
import { useState } from "react";

import {
  createRewardedAdSession,
  grantRewardedAdSession,
  type RewardedAdSession
} from "@/lib/client-api";
import { customerSafeErrorMessage, errorDetail, reportSupportEvent } from "@/lib/support";

const rewardedAdsEnabled =
  process.env.NEXT_PUBLIC_REWARDED_ADS_ENABLED === "true" &&
  process.env.NEXT_PUBLIC_REWARDED_ADS_LIVE === "true" &&
  process.env.NEXT_PUBLIC_ADS_CONSENT_READY === "true";
const rewardedAdUnitPath = process.env.NEXT_PUBLIC_GOOGLE_REWARDED_AD_UNIT_PATH?.trim();

type RewardedScrapeButtonProps = {
  onUnlocked: (creditToken: string | null) => Promise<void>;
  disabled?: boolean;
  busy?: boolean;
  label?: string;
  busyLabel?: string;
  className?: string;
};

type GoogleRewardedEvent = {
  slot: object;
  isEmpty?: boolean;
  makeRewardedVisible?: () => void;
};

type GooglePublisherAds = {
  addEventListener: (
    eventName: string,
    listener: (event: GoogleRewardedEvent) => void
  ) => void;
  removeEventListener: (
    eventName: string,
    listener: (event: GoogleRewardedEvent) => void
  ) => void;
};

type GooglePublisherTag = {
  cmd: Array<() => void>;
  enums: { OutOfPageFormat: { REWARDED: string } };
  defineOutOfPageSlot: (path: string, format: string) => object | null;
  pubads: () => GooglePublisherAds;
  enableServices: () => void;
  display: (slot: object) => void;
  destroySlots: (slots: object[]) => void;
};

declare global {
  interface Window {
    googletag?: GooglePublisherTag;
  }
}

export function RewardedScrapeButton({
  onUnlocked,
  disabled = false,
  busy = false,
  label = "Start scraping",
  busyLabel = "Starting...",
  className
}: RewardedScrapeButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [session, setSession] = useState<RewardedAdSession | null>(null);

  async function requestStart() {
    if (!rewardedAdsEnabled) {
      await onUnlocked(null);
      return;
    }
    setIsUnlocking(true);
    setMessage(null);
    try {
      const nextSession = await createRewardedAdSession();
      if (!nextSession.ad_required) {
        await onUnlocked(null);
        return;
      }
      setSession(nextSession);
      setIsOpen(true);
    } catch (error) {
      void reportSupportEvent({
        type: "error",
        title: "Rewarded scrape eligibility check failed",
        message: errorDetail(error),
        severity: "medium"
      });
      setMessage(rewardedAdErrorMessage(error));
      setIsOpen(true);
    } finally {
      setIsUnlocking(false);
    }
  }

  async function watchAndStart() {
    if (!session) {
      setMessage("The ad session could not be prepared. Close this message and try again.");
      return;
    }
    setIsUnlocking(true);
    setMessage(null);
    try {
      if (!rewardedAdUnitPath) {
        throw new Error("Rewarded ads are enabled, but the Google Ad Manager ad unit is missing.");
      }

      const outcome = await showGoogleRewardedAd(rewardedAdUnitPath);
      if (outcome === "closed") {
        setMessage("The ad was closed before the reward was granted. Watch the full ad to start scraping.");
        return;
      }
      if (outcome === "no_fill" && !session.allow_no_fill) {
        setMessage("No video ad is available right now. Please try again shortly.");
        return;
      }

      const credit = await grantRewardedAdSession(
        session.session_id,
        outcome === "rewarded" ? "rewarded" : "no_fill"
      );
      setIsOpen(false);
      setSession(null);
      await onUnlocked(credit.credit_token);
    } catch (error) {
      void reportSupportEvent({
        type: "error",
        title: "Rewarded scrape unlock failed",
        message: errorDetail(error),
        severity: "medium"
      });
      setMessage(rewardedAdErrorMessage(error));
    } finally {
      setIsUnlocking(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={requestStart}
        disabled={disabled || busy || isUnlocking}
        className={className}
      >
        {busy || isUnlocking ? (
          <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <Play className="h-4 w-4" aria-hidden="true" />
        )}
        {busy || isUnlocking ? busyLabel : label}
      </button>

      {isOpen ? (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-black/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="rewarded-ad-title">
          <section className="w-full max-w-md rounded-lg border border-border bg-card p-5 shadow-soft">
            <div className="flex items-start justify-between gap-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <ShieldCheck className="h-6 w-6" aria-hidden="true" />
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                disabled={isUnlocking}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-border"
                aria-label="Close"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <h2 id="rewarded-ad-title" className="mt-4 text-lg font-semibold">Watch a short ad to start</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Free searches are supported by a short video ad. After the reward is confirmed, JobScraper will check every configured job site matching your saved locations.
            </p>
            {message ? (
              <div className="mt-4 flex items-start gap-2 rounded-lg border border-danger/30 bg-danger/10 p-3 text-sm text-danger">
                <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{message}</span>
              </div>
            ) : null}
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                disabled={isUnlocking}
                className="h-10 rounded-lg border border-border bg-background px-4 text-sm font-semibold"
              >
                Not now
              </button>
              <button
                type="button"
                onClick={watchAndStart}
                disabled={isUnlocking}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60"
              >
                {isUnlocking ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
                {isUnlocking ? "Preparing ad..." : "Watch ad and start"}
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </>
  );
}

async function showGoogleRewardedAd(
  adUnitPath: string
): Promise<"rewarded" | "closed" | "no_fill"> {
  const googletag = await loadGooglePublisherTag();

  return new Promise((resolve, reject) => {
    googletag.cmd.push(() => {
      const slot = googletag.defineOutOfPageSlot(
        adUnitPath,
        googletag.enums.OutOfPageFormat.REWARDED
      );
      if (!slot) {
        resolve("no_fill");
        return;
      }
      const activeSlot = slot;

      const publisherAds = googletag.pubads();
      let settled = false;
      let rewardGranted = false;
      const timeout = window.setTimeout(
        () => finish(rewardGranted ? "rewarded" : "no_fill"),
        12000
      );

      function finish(result: "rewarded" | "closed" | "no_fill") {
        if (settled) {
          return;
        }
        settled = true;
        window.clearTimeout(timeout);
        publisherAds.removeEventListener("rewardedSlotReady", onReady);
        publisherAds.removeEventListener("rewardedSlotGranted", onGranted);
        publisherAds.removeEventListener("rewardedSlotClosed", onClosed);
        publisherAds.removeEventListener("slotRenderEnded", onRendered);
        googletag.destroySlots([activeSlot]);
        resolve(result);
      }

      function isCurrentSlot(event: GoogleRewardedEvent) {
        return event.slot === activeSlot;
      }

      function onReady(event: GoogleRewardedEvent) {
        if (isCurrentSlot(event)) {
          event.makeRewardedVisible?.();
        }
      }

      function onGranted(event: GoogleRewardedEvent) {
        if (isCurrentSlot(event)) {
          rewardGranted = true;
        }
      }

      function onClosed(event: GoogleRewardedEvent) {
        if (isCurrentSlot(event)) {
          finish(rewardGranted ? "rewarded" : "closed");
        }
      }

      function onRendered(event: GoogleRewardedEvent) {
        if (isCurrentSlot(event) && event.isEmpty) {
          finish("no_fill");
        }
      }

      publisherAds.addEventListener("rewardedSlotReady", onReady);
      publisherAds.addEventListener("rewardedSlotGranted", onGranted);
      publisherAds.addEventListener("rewardedSlotClosed", onClosed);
      publisherAds.addEventListener("slotRenderEnded", onRendered);

      try {
        googletag.enableServices();
        googletag.display(activeSlot);
      } catch (error) {
        window.clearTimeout(timeout);
        reject(error);
      }
    });
  });
}

function loadGooglePublisherTag(): Promise<GooglePublisherTag> {
  if (window.googletag?.enums) {
    return Promise.resolve(window.googletag);
  }

  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-jobscraper-rewarded-ads="true"]'
    );
    const script = existing ?? document.createElement("script");

    function complete() {
      if (window.googletag) {
        resolve(window.googletag);
      } else {
        reject(new Error("Google Publisher Tag did not initialize."));
      }
    }

    script.addEventListener("load", complete, { once: true });
    script.addEventListener(
      "error",
      () => reject(new Error("Google Publisher Tag could not be loaded.")),
      { once: true }
    );

    if (!existing) {
      window.googletag = { cmd: [] } as unknown as GooglePublisherTag;
      script.src = "https://securepubads.g.doubleclick.net/tag/js/gpt.js";
      script.async = true;
      script.dataset.jobscraperRewardedAds = "true";
      document.head.appendChild(script);
    }
  });
}

function rewardedAdErrorMessage(error: unknown) {
  const detail = errorDetail(error);
  if (
    detail.includes("ad-supported scrape") ||
    detail.includes("rewarded ad") ||
    detail.includes("short rewarded ad") ||
    detail.includes("no-ad fallback")
  ) {
    return detail;
  }
  return customerSafeErrorMessage;
}
