"use client";

import { LoaderCircle } from "lucide-react";
import { m, useReducedMotion } from "motion/react";
import { useTranslations } from "next-intl";

import { BrandMark } from "@/components/brand-mark";

export function WorkspaceLoading({
  fullScreen = false,
  message
}: {
  fullScreen?: boolean;
  message?: string;
}) {
  const t = useTranslations("Loading");
  const reduceMotion = useReducedMotion();
  const label = message ?? t("workspace");

  return (
    <div
      className={
        fullScreen
          ? "flex min-h-screen items-center justify-center bg-background px-4"
          : "flex min-h-[52vh] items-center justify-center rounded-lg bg-background/60 px-4"
      }
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      <m.div
        className="flex max-w-sm flex-col items-center text-center"
        initial={reduceMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28 }}
      >
        <div className="relative flex h-16 w-16 items-center justify-center rounded-lg border border-border bg-card shadow-soft">
          <BrandMark />
          <LoaderCircle
            className="absolute -inset-2 h-20 w-20 animate-spin text-primary motion-reduce:animate-none"
            strokeWidth={1.25}
            aria-hidden="true"
          />
        </div>
        <p className="mt-5 text-base font-semibold text-foreground">{label}</p>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">{t("secureData")}</p>
      </m.div>
    </div>
  );
}
