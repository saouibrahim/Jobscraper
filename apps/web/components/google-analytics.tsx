"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const preferencesKey = "jobscraper.cookiePreferences.v1";
const legacyConsentKey = "jobscraper.analyticsConsent";
const openPreferencesEvent = "jobscraper:open-cookie-preferences";
const rawMeasurementId = process.env.NEXT_PUBLIC_GOOGLE_ANALYTICS_ID?.trim() ?? "";
const measurementId = /^G-[A-Z0-9]+$/i.test(rawMeasurementId) ? rawMeasurementId.toUpperCase() : "";

export type CookiePreferences = {
  necessary: true;
  analytics: boolean;
  advertising: boolean;
  updatedAt: string;
};

declare global {
  interface Window {
    dataLayer: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export function GoogleAnalytics() {
  const pathname = usePathname();
  const [preferences, setPreferences] = useState<CookiePreferences | null>(null);
  const [showBanner, setShowBanner] = useState(false);
  const [showManager, setShowManager] = useState(false);
  const [draftAnalytics, setDraftAnalytics] = useState(false);
  const [draftAdvertising, setDraftAdvertising] = useState(false);
  const [tagReady, setTagReady] = useState(false);

  useEffect(() => {
    const initializationTimer = window.setTimeout(() => {
      const saved = readCookiePreferences();
      if (saved) {
        setPreferences(saved);
        setDraftAnalytics(saved.analytics);
        setDraftAdvertising(saved.advertising);
      } else {
        setShowBanner(true);
      }
    }, 0);

    const openManager = () => {
      const current = readCookiePreferences();
      setDraftAnalytics(current?.analytics ?? false);
      setDraftAdvertising(current?.advertising ?? false);
      setShowBanner(false);
      setShowManager(true);
    };
    window.addEventListener(openPreferencesEvent, openManager);
    return () => {
      window.clearTimeout(initializationTimer);
      window.removeEventListener(openPreferencesEvent, openManager);
    };
  }, []);

  useEffect(() => {
    if (!window.gtag || !preferences) {
      return;
    }
    window.gtag("consent", "update", consentPayload(preferences));
    if (!preferences.analytics) {
      clearGoogleAnalyticsCookies();
    }
  }, [preferences]);

  useEffect(() => {
    if (!preferences?.analytics || !measurementId || !tagReady || !window.gtag) {
      return;
    }
    window.gtag("event", "page_view", {
      page_path: pathname,
      page_location: window.location.href,
      page_title: document.title
    });
  }, [pathname, preferences?.analytics, tagReady]);

  function save(next: Pick<CookiePreferences, "analytics" | "advertising">) {
    const saved: CookiePreferences = {
      necessary: true,
      analytics: next.analytics,
      advertising: next.advertising,
      updatedAt: new Date().toISOString()
    };
    window.localStorage.setItem(preferencesKey, JSON.stringify(saved));
    window.localStorage.removeItem(legacyConsentKey);
    setPreferences(saved);
    setDraftAnalytics(saved.analytics);
    setDraftAdvertising(saved.advertising);
    setShowBanner(false);
    setShowManager(false);
    window.dispatchEvent(new CustomEvent("jobscraper:cookie-preferences-updated", { detail: saved }));
  }

  return (
    <>
      {measurementId && preferences?.analytics ? (
        <>
          <Script id="jobscraper-google-consent" strategy="afterInteractive">
            {`
              window.dataLayer = window.dataLayer || [];
              window.gtag = window.gtag || function(){window.dataLayer.push(arguments);};
              window.gtag('consent', 'default', {
                analytics_storage: 'granted',
                ad_storage: '${preferences.advertising ? "granted" : "denied"}',
                ad_user_data: '${preferences.advertising ? "granted" : "denied"}',
                ad_personalization: '${preferences.advertising ? "granted" : "denied"}'
              });
              window.gtag('set', 'ads_data_redaction', true);
            `}
          </Script>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`}
            strategy="afterInteractive"
            onLoad={() => setTagReady(true)}
          />
          <Script id="jobscraper-google-analytics" strategy="afterInteractive">
            {`
              window.gtag('js', new Date());
              window.gtag('config', '${measurementId}', {
                send_page_view: false,
                anonymize_ip: true
              });
            `}
          </Script>
        </>
      ) : null}

      {showBanner ? (
        <div
          className="fixed inset-x-3 bottom-3 z-[90] mx-auto max-w-3xl rounded-lg border border-border bg-card p-4 text-card-foreground shadow-soft sm:bottom-6 sm:p-5"
          role="dialog"
          aria-labelledby="cookie-banner-title"
        >
          <p id="cookie-banner-title" className="text-base font-semibold">Choose your privacy settings</p>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Essential storage keeps JobScraper secure and signed in. With your permission, analytics helps us improve the product and
            advertising storage may support free-plan rewarded ads in the future. Optional categories stay off until you choose them.
          </p>
          <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
            <button
              type="button"
              onClick={() => {
                setDraftAnalytics(false);
                setDraftAdvertising(false);
                setShowBanner(false);
                setShowManager(true);
              }}
              className="h-10 rounded-lg border border-border bg-background px-4 text-sm font-semibold transition hover:bg-muted"
            >
              Customize
            </button>
            <button
              type="button"
              onClick={() => save({ analytics: false, advertising: false })}
              className="h-10 rounded-lg border border-border bg-background px-4 text-sm font-semibold transition hover:bg-muted"
            >
              Essential only
            </button>
            <button
              type="button"
              onClick={() => save({ analytics: true, advertising: true })}
              className="h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90"
            >
              Accept all
            </button>
          </div>
        </div>
      ) : null}

      {showManager ? (
        <div className="fixed inset-0 z-[100] grid place-items-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm">
          <section
            className="my-4 w-full max-w-xl rounded-lg border border-border bg-card p-5 text-card-foreground shadow-soft sm:p-6"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cookie-settings-title"
          >
            <h2 id="cookie-settings-title" className="text-xl font-semibold">Cookie settings</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              You can change optional categories at any time. Essential storage is always active because the requested service cannot
              securely work without it.
            </p>

            <div className="mt-5 grid gap-3">
              <PreferenceRow
                title="Essential"
                body="Authentication, session security, consent choices, interface settings, and abuse prevention."
                checked
                disabled
                onChange={() => undefined}
              />
              <PreferenceRow
                title="Analytics"
                body="Google Analytics page views and product events used to understand traffic and improve JobScraper."
                checked={draftAnalytics}
                onChange={setDraftAnalytics}
              />
              <PreferenceRow
                title="Advertising"
                body="Storage used by optional rewarded-ad features for free users when advertising is enabled."
                checked={draftAdvertising}
                onChange={setDraftAdvertising}
              />
            </div>

            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => {
                  setShowManager(false);
                  if (!preferences) {
                    setShowBanner(true);
                  }
                }}
                className="h-10 rounded-lg border border-border bg-background px-4 text-sm font-semibold transition hover:bg-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => save({ analytics: draftAnalytics, advertising: draftAdvertising })}
                className="h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground"
              >
                Save choices
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </>
  );
}

function PreferenceRow({
  title,
  body,
  checked,
  disabled = false,
  onChange
}: {
  title: string;
  body: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-start justify-between gap-4 rounded-lg border border-border bg-background/70 p-4">
      <span>
        <span className="block text-sm font-semibold">{title}</span>
        <span className="mt-1 block text-xs leading-5 text-muted-foreground">{body}</span>
      </span>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-1 h-5 w-5 shrink-0 accent-primary"
      />
    </label>
  );
}

function consentPayload(preferences: CookiePreferences) {
  return {
    analytics_storage: preferences.analytics ? "granted" : "denied",
    ad_storage: preferences.advertising ? "granted" : "denied",
    ad_user_data: preferences.advertising ? "granted" : "denied",
    ad_personalization: preferences.advertising ? "granted" : "denied"
  };
}

function readCookiePreferences(): CookiePreferences | null {
  try {
    const raw = window.localStorage.getItem(preferencesKey);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CookiePreferences>;
      if (typeof parsed.analytics === "boolean" && typeof parsed.advertising === "boolean") {
        return {
          necessary: true,
          analytics: parsed.analytics,
          advertising: parsed.advertising,
          updatedAt: parsed.updatedAt ?? new Date().toISOString()
        };
      }
    }
    const legacy = window.localStorage.getItem(legacyConsentKey);
    if (legacy === "accepted" || legacy === "declined") {
      return {
        necessary: true,
        analytics: legacy === "accepted",
        advertising: false,
        updatedAt: new Date().toISOString()
      };
    }
  } catch {
    return null;
  }
  return null;
}

function clearGoogleAnalyticsCookies() {
  const cookieNames = document.cookie
    .split(";")
    .map((cookie) => cookie.split("=")[0]?.trim())
    .filter((name): name is string => Boolean(name && (name === "_ga" || name === "_gid" || name === "_gat" || name.startsWith("_ga_"))));
  for (const name of cookieNames) {
    document.cookie = `${name}=; Max-Age=0; path=/; SameSite=Lax`;
  }
}

export function openCookiePreferences() {
  window.dispatchEvent(new Event(openPreferencesEvent));
}

export function trackAnalyticsEvent(
  eventName: string,
  parameters: Record<string, string | number | boolean> = {}
) {
  if (typeof window === "undefined" || !readCookiePreferences()?.analytics || !window.gtag) {
    return;
  }
  window.gtag("event", eventName, parameters);
}
