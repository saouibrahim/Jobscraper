"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const consentKey = "jobscraper.analyticsConsent";
const measurementId = process.env.NEXT_PUBLIC_GOOGLE_ANALYTICS_ID?.trim();

type AnalyticsConsent = "accepted" | "declined" | null;

declare global {
  interface Window {
    dataLayer: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export function GoogleAnalytics() {
  const pathname = usePathname();
  const [consent, setConsent] = useState<AnalyticsConsent>(null);
  const [showChoices, setShowChoices] = useState(false);

  useEffect(() => {
    if (!measurementId) {
      return;
    }
    const timer = window.setTimeout(() => {
      const saved = window.localStorage.getItem(consentKey);
      if (saved === "accepted" || saved === "declined") {
        setConsent(saved);
      } else {
        setShowChoices(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (consent !== "accepted" || !measurementId || !window.gtag) {
      return;
    }
    window.gtag("event", "page_view", {
      page_path: pathname
    });
  }, [consent, pathname]);

  function choose(nextConsent: Exclude<AnalyticsConsent, null>) {
    window.localStorage.setItem(consentKey, nextConsent);
    setConsent(nextConsent);
    setShowChoices(false);
  }

  return (
    <>
      {measurementId && consent === "accepted" ? (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`}
            strategy="afterInteractive"
          />
          <Script id="jobscraper-google-analytics" strategy="afterInteractive">
            {`
              window.dataLayer = window.dataLayer || [];
              window.gtag = window.gtag || function(){window.dataLayer.push(arguments);};
              window.gtag('js', new Date());
              window.gtag('config', '${measurementId}', {
                send_page_view: false,
                anonymize_ip: true
              });
            `}
          </Script>
        </>
      ) : null}

      {showChoices ? (
        <div className="fixed inset-x-4 bottom-4 z-[90] mx-auto max-w-2xl rounded-lg border border-border bg-card p-4 shadow-soft sm:bottom-6 sm:p-5">
          <p className="text-sm font-semibold">Your privacy choices</p>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            JobScraper uses essential storage to keep the service working. With your permission, Google Analytics helps us understand traffic and improve the product. Analytics stays off unless you accept it.
          </p>
          <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => choose("declined")}
              className="h-10 rounded-lg border border-border bg-background px-4 text-sm font-semibold transition hover:bg-muted"
            >
              Essential only
            </button>
            <button
              type="button"
              onClick={() => choose("accepted")}
              className="h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90"
            >
              Accept analytics
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}

export function trackAnalyticsEvent(
  eventName: string,
  parameters: Record<string, string | number | boolean> = {}
) {
  if (
    typeof window === "undefined" ||
    window.localStorage.getItem(consentKey) !== "accepted" ||
    !window.gtag
  ) {
    return;
  }
  window.gtag("event", eventName, parameters);
}
