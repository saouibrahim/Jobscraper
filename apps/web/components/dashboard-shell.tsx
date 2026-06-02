import {
  Activity,
  BriefcaseBusiness,
  DatabaseZap,
  KanbanSquare,
  ListFilter,
  Plus,
  Sparkles,
  TrendingUp,
  UsersRound,
  Zap
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";

import { AnalyticsPanel } from "@/components/analytics-panel";
import { AppMenuBar } from "@/components/app-menu-bar";
import { ApplicationKanban } from "@/components/application-kanban";
import { ListingsTable } from "@/components/listings-table";
import { SourceManagement } from "@/components/source-management";
import type { DashboardResult } from "@/lib/api";

type DashboardShellProps = {
  dashboard: DashboardResult;
};

type StatCardProps = {
  label: string;
  value: string;
  delta: string;
  icon: LucideIcon;
  accentClass: string;
};

const numberFormatter = new Intl.NumberFormat("en-US");

export function DashboardShell({ dashboard }: DashboardShellProps) {
  const { data } = dashboard;
  const stats: StatCardProps[] = [
    {
      label: "Active listings",
      value: numberFormatter.format(data.analytics.activeListings),
      delta: "+18%",
      icon: BriefcaseBusiness,
      accentClass: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
    },
    {
      label: "New matches",
      value: numberFormatter.format(data.analytics.newMatches),
      delta: "+11%",
      icon: Sparkles,
      accentClass: "bg-cyan-500/10 text-cyan-700 dark:text-cyan-300"
    },
    {
      label: "Applied this week",
      value: numberFormatter.format(data.analytics.appliedThisWeek),
      delta: "+6%",
      icon: Zap,
      accentClass: "bg-amber-500/10 text-amber-700 dark:text-amber-300"
    },
    {
      label: "Response rate",
      value: `${data.analytics.responseRate}%`,
      delta: "+4 pts",
      icon: Activity,
      accentClass: "bg-rose-500/10 text-rose-700 dark:text-rose-300"
    }
  ];

  return (
    <div className="min-h-screen bg-background/70 text-foreground">
      <AppMenuBar />
      <main className="px-4 py-5 sm:px-6 lg:px-8">
        <section className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Command center</p>
              <ApiStatus dashboard={dashboard} />
            </div>
            <h1 className="mt-2 text-2xl font-semibold tracking-normal sm:text-3xl">JobScraper pipeline</h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              {numberFormatter.format(data.analytics.activeListings)} active listings across{" "}
              {numberFormatter.format(data.analytics.activeSources)} active sources.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/app/listings" className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground transition hover:bg-muted">
              <ListFilter className="h-4 w-4" aria-hidden="true" />
              Review listings
            </Link>
            <Link href="/app/sources#add-source" className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground shadow-soft transition hover:opacity-90">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add source
            </Link>
          </div>
        </section>

        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map((stat) => (
            <StatCard key={stat.label} {...stat} />
          ))}
        </section>

        <section className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(340px,0.75fr)]">
          <SourceManagement sources={data.sources} />
          <AnalyticsPanel analytics={data.analytics} />
        </section>

        <section className="mt-5">
          <ListingsTable listings={data.listings} sources={data.sources} />
        </section>

        <section className="mt-5">
          <ApplicationKanban applications={data.applications} />
        </section>
      </main>
    </div>
  );
}

function StatCard({ label, value, delta, icon: Icon, accentClass }: StatCardProps) {
  return (
    <article className="rounded-lg border border-border bg-card p-4 shadow-soft">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="mt-2 text-2xl font-semibold tracking-normal">{value}</p>
        </div>
        <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${accentClass}`}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      </div>
      <div className="mt-4 flex items-center gap-2 text-xs">
        <span className="rounded-full bg-emerald-500/10 px-2 py-1 font-semibold text-emerald-700 dark:text-emerald-300">
          {delta}
        </span>
        <span className="text-muted-foreground">vs last week</span>
      </div>
    </article>
  );
}

function ApiStatus({ dashboard }: { dashboard: DashboardResult }) {
  const isApi = dashboard.mode === "api";

  return (
    <div
      className={`inline-flex min-w-fit items-center gap-2 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
        isApi
          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
          : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
      }`}
      title={dashboard.error}
    >
      <span className={`h-2 w-2 rounded-full ${isApi ? "bg-emerald-500" : "bg-amber-500"}`} />
      {isApi ? "Live API" : "Connection issue"}
    </div>
  );
}
