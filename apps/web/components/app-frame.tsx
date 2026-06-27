"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";

import { AppMenuBar } from "@/components/app-menu-bar";
import { MotionPage } from "@/components/motion-primitives";

export function AppFrame({
  title,
  eyebrow,
  children
}: {
  title: string;
  eyebrow: string;
  children: React.ReactNode;
}) {
  const t = useTranslations("Pages");
  const translatedTitle = translatedPageValue(t, title);
  const translatedEyebrow = translatedPageValue(t, eyebrow);

  return (
    <div className="min-h-screen bg-background/70 text-foreground">
      <AppMenuBar />
      <main className="px-4 py-5 sm:px-6 lg:px-8">
        <MotionPage>
          <div className="mb-5 flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">{translatedEyebrow}</p>
              <h1 className="mt-2 text-2xl font-semibold tracking-normal sm:text-3xl">{translatedTitle}</h1>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/app/profile"
                className="inline-flex h-10 items-center rounded-lg border border-border bg-card px-3 text-sm font-semibold transition hover:bg-muted"
              >
                {t("Profile")}
              </Link>
              <Link
                href="/app/settings"
                className="inline-flex h-10 items-center rounded-lg border border-border bg-card px-3 text-sm font-semibold transition hover:bg-muted"
              >
                {t("Settings")}
              </Link>
            </div>
          </div>
          {children}
        </MotionPage>
      </main>
    </div>
  );
}

function translatedPageValue(
  t: ReturnType<typeof useTranslations<"Pages">>,
  value: string
) {
  const supported = new Set([
    "Dashboard",
    "Job search progress",
    "Listings",
    "Job inbox",
    "Sources",
    "Scraping operations",
    "Applications",
    "Application Tracker",
    "Pro application tracking",
    "Job Preferences",
    "Personalization",
    "Candidate search profile",
    "CV Studio",
    "AI resume analysis",
    "Resume analysis",
    "Profile",
    "Candidate identity",
    "Settings",
    "Account preferences"
  ]);
  return supported.has(value) ? t(value) : value;
}
