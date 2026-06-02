import { BarChart3, BriefcaseBusiness, Send } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import type { DashboardAnalytics } from "@/lib/api";

type AnalyticsPanelProps = {
  analytics: DashboardAnalytics;
};

export function AnalyticsPanel({ analytics }: AnalyticsPanelProps) {
  const maxListings = Math.max(...analytics.trend.map((point) => point.listings), 1);
  const maxApplications = Math.max(...analytics.trend.map((point) => point.applications), 1);

  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-soft">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Progress</p>
          <h2 className="mt-1 text-lg font-semibold tracking-normal">Job search snapshot</h2>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent/15 text-accent-foreground">
          <BarChart3 className="h-5 w-5" aria-hidden="true" />
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
        <Metric label="Jobs found" value={analytics.activeListings.toLocaleString()} icon={BriefcaseBusiness} />
        <Metric label="Applied" value={analytics.appliedThisWeek.toLocaleString()} icon={Send} />
      </div>

      <div className="mt-6">
        <div className="mb-3 flex items-center justify-between gap-3 text-xs text-muted-foreground">
          <span>Jobs found</span>
          <span>Applications</span>
        </div>
        <div className="flex h-44 items-end gap-3 rounded-lg border border-border bg-background/60 p-4">
          {analytics.trend.map((point) => (
            <div key={point.label} className="flex min-w-0 flex-1 flex-col items-center gap-2">
              <div className="flex h-32 w-full items-end justify-center gap-1.5">
                <div
                  className="w-full max-w-5 rounded-t bg-primary"
                  style={{ height: `${Math.max((point.listings / maxListings) * 100, 8)}%` }}
                  title={`${point.listings} listings`}
                />
                <div
                  className="w-full max-w-5 rounded-t bg-accent"
                  style={{ height: `${Math.max((point.applications / maxApplications) * 100, 8)}%` }}
                  title={`${point.applications} applications`}
                />
              </div>
              <span className="text-xs font-medium text-muted-foreground">{point.label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Metric({
  label,
  value,
  icon: Icon
}: {
  label: string;
  value: string;
  icon: LucideIcon;
}) {
  return (
    <article className="rounded-lg border border-border bg-background/60 p-3">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Icon className="h-4 w-4 text-primary" aria-hidden="true" />
        {label}
      </div>
      <p className="mt-2 text-xl font-semibold">{value}</p>
    </article>
  );
}
