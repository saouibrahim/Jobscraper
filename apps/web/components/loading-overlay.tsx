"use client";

import { LoaderCircle } from "lucide-react";
import { m } from "motion/react";
import { useTranslations } from "next-intl";

export function LoadingOverlay({ message }: { message: string }) {
  const t = useTranslations("Loading");
  return (
    <m.div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-background/86 px-4 backdrop-blur-md"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      <m.div
        className="flex min-w-72 flex-col items-center gap-4 rounded-lg border border-border bg-card p-6 text-center shadow-soft"
        initial={{ opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
      >
        <LoaderCircle className="h-8 w-8 animate-spin text-primary" aria-hidden="true" />
        <div>
          <p className="text-sm font-semibold">{message}</p>
          <p className="mt-1 text-xs text-muted-foreground">{t("securingWorkspace")}</p>
        </div>
      </m.div>
    </m.div>
  );
}
