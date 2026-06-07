"use client";

import { Compass } from "lucide-react";

import { restartProductTour } from "@/components/product-tour";

export function GuidanceSettings() {
  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-soft">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Guidance</p>
      <h2 className="mt-1 text-lg font-semibold">Product tour</h2>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        Reopen the guided walkthrough for CV Studio, Preferences, Sources, Listings, and the application pipeline.
      </p>
      <button
        type="button"
        onClick={restartProductTour}
        className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-background px-3 text-sm font-semibold transition hover:bg-muted"
      >
        <Compass className="h-4 w-4" aria-hidden="true" />
        Restart tour
      </button>
    </section>
  );
}
