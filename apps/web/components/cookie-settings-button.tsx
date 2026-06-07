"use client";

import { SlidersHorizontal } from "lucide-react";

import { openCookiePreferences } from "@/components/google-analytics";

export function CookieSettingsButton({ compact = false }: { compact?: boolean }) {
  return (
    <button
      type="button"
      onClick={openCookiePreferences}
      className={
        compact
          ? "text-left text-muted-foreground hover:text-foreground"
          : "inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-background px-3 text-sm font-semibold transition hover:bg-muted"
      }
    >
      {!compact ? <SlidersHorizontal className="h-4 w-4" aria-hidden="true" /> : null}
      Cookie settings
    </button>
  );
}
