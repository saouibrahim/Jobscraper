"use client";

import { Moon, Sun } from "lucide-react";

import { useTheme, type AppTheme } from "@/components/theme-provider";

const options: Array<{
  id: AppTheme;
  label: string;
  description: string;
  icon: typeof Sun;
}> = [
  {
    id: "light",
    label: "Light",
    description: "Bright surfaces for daylight and high-visibility work.",
    icon: Sun
  },
  {
    id: "dark",
    label: "Dark",
    description: "Reduced glare for evening and low-light sessions.",
    icon: Moon
  }
];

export function AppearanceSettings() {
  const { theme, setTheme } = useTheme();

  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-soft">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Appearance</p>
      <h2 className="mt-1 text-lg font-semibold">Color theme</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Choose the display mode used across the public website and your JobScraper workspace.
      </p>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {options.map((option) => {
          const Icon = option.icon;
          const active = theme === option.id;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => setTheme(option.id)}
              className={`flex min-h-24 items-start gap-3 rounded-lg border p-4 text-left transition ${
                active
                  ? "border-primary bg-primary/10"
                  : "border-border bg-background hover:border-primary/50"
              }`}
              aria-pressed={active}
            >
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${active ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"}`}>
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span>
                <span className="block text-sm font-semibold">{option.label}</span>
                <span className="mt-1 block text-sm leading-5 text-muted-foreground">{option.description}</span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
