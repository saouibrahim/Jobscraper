"use client";

import { Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";

import { useTheme, type AppTheme } from "@/components/theme-provider";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function AppearanceSettings() {
  const t = useTranslations("SettingsPage");
  const { theme, setTheme } = useTheme();
  const options: Array<{
    id: AppTheme;
    label: string;
    description: string;
    icon: typeof Sun;
  }> = [
    { id: "light", label: t("light"), description: t("lightBody"), icon: Sun },
    { id: "dark", label: t("dark"), description: t("darkBody"), icon: Moon }
  ];

  return (
    <Card className="p-6">
      <h2 className="text-lg font-medium tracking-tight">{t("themeTitle")}</h2>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{t("themeBody")}</p>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {options.map((option) => {
          const Icon = option.icon;
          const active = theme === option.id;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => setTheme(option.id)}
              aria-pressed={active}
              className={cn(
                "flex min-h-24 items-start gap-3 rounded-xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:ring-offset-card",
                active ? "border-accent-border bg-accent" : "border-border hover:bg-muted"
              )}
            >
              <span
                className={cn(
                  "grid size-10 shrink-0 place-items-center rounded-xl",
                  active ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"
                )}
              >
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-medium tracking-tight">{option.label}</span>
                <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">
                  {option.description}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </Card>
  );
}
