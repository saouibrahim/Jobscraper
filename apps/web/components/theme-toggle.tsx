"use client";

import { Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";

import { useTheme } from "@/components/theme-provider";

export function ThemeToggle({
  className = "",
  showLabel = false
}: {
  className?: string;
  showLabel?: boolean;
}) {
  const t = useTranslations("SettingsPage");
  const { theme, setTheme } = useTheme();
  const nextTheme = theme === "dark" ? "light" : "dark";
  const Icon = theme === "dark" ? Sun : Moon;
  const label = nextTheme === "light" ? t("switchToLight") : t("switchToDark");

  return (
    <button
      type="button"
      onClick={() => setTheme(nextTheme)}
      className={`inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-semibold text-foreground transition hover:bg-muted ${className}`}
      aria-label={label}
      title={label}
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
      {showLabel ? <span>{theme === "dark" ? t("lightMode") : t("darkMode")}</span> : null}
    </button>
  );
}
