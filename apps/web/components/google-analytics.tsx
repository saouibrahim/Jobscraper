"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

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
  const t = useTranslations("CookieConsent");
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
          className="fixed inset-x-3 bottom-3 z-[90] mx-auto max-w-2xl rounded-2xl border border-border bg-card/95 p-5 text-card-foreground shadow-3 backdrop-blur-md sm:bottom-6 sm:p-6"
          role="dialog"
          aria-labelledby="cookie-banner-title"
        >
          <p id="cookie-banner-title" className="font-medium tracking-tight">{t("title")}</p>
          <p className="mt-2 text-[13.5px] leading-relaxed text-muted-foreground">
            {t("body")}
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
              className="h-10 rounded-full border border-border bg-card px-4 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              {t("customize")}
            </button>
            <button
              type="button"
              onClick={() => save({ analytics: false, advertising: false })}
              className="h-10 rounded-full border border-border bg-card px-4 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              {t("essentialOnly")}
            </button>
            <button
              type="button"
              onClick={() => save({ analytics: true, advertising: true })}
              className="h-10 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground shadow-2 transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              {t("acceptAll")}
            </button>
          </div>
        </div>
      ) : null}

      {showManager ? (
        <div className="fixed inset-0 z-[100] grid place-items-center overflow-y-auto bg-navy/50 p-4 backdrop-blur-[2px]">
          <section
            className="my-4 w-full max-w-xl rounded-3xl border border-border bg-card p-6 text-card-foreground shadow-3 sm:p-7"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cookie-settings-title"
          >
            <h2 id="cookie-settings-title" className="text-xl font-semibold">{t("settingsTitle")}</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              {t("settingsBody")}
            </p>

            <div className="mt-5 grid gap-3">
              <PreferenceRow
                title={t("essential")}
                body={t("essentialBody")}
                checked
                disabled
                onChange={() => undefined}
              />
              <PreferenceRow
                title={t("analytics")}
                body={t("analyticsBody")}
                checked={draftAnalytics}
                onChange={setDraftAnalytics}
              />
              <PreferenceRow
                title={t("advertising")}
                body={t("advertisingBody")}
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
                className="h-10 rounded-full border border-border bg-card px-4 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                onClick={() => save({ analytics: draftAnalytics, advertising: draftAdvertising })}
                className="h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground"
              >
                {t("save")}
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
