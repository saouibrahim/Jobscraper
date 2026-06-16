"use client";

import { LoaderCircle } from "lucide-react";
import { useTranslations } from "next-intl";

export function WorkspaceLoading({
  fullScreen = false,
  message
}: {
  fullScreen?: boolean;
  message?: string;
}) {
  const t = useTranslations("Loading");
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
      <LoaderCircle
        className="h-10 w-10 animate-spin text-primary motion-reduce:animate-none"
        strokeWidth={1.75}
        aria-hidden="true"
      />
      <span className="sr-only">{label}</span>
    </div>
  );
}
