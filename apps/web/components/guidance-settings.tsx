"use client";

import { Compass } from "lucide-react";
import { useTranslations } from "next-intl";

import { restartProductTour } from "@/components/product-tour";

export function GuidanceSettings() {
  const t = useTranslations("SettingsPage");
  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-soft">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{t("guidance")}</p>
      <h2 className="mt-1 text-lg font-semibold">{t("tourTitle")}</h2>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        {t("tourBody")}
      </p>
      <button
        type="button"
        onClick={restartProductTour}
        className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-background px-3 text-sm font-semibold transition hover:bg-muted"
      >
        <Compass className="h-4 w-4" aria-hidden="true" />
        {t("restartTour")}
      </button>
    </section>
  );
}
