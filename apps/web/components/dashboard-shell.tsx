import {
  Activity,
  Bell,
  BriefcaseBusiness,
  ChevronDown,
  DatabaseZap,
  KanbanSquare,
  LayoutDashboard,
  ListFilter,
  Plus,
  Search,
  Settings,
  Sparkles,
  TrendingUp,
  UsersRound,
  Zap
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";

import { AnalyticsPanel } from "@/components/analytics-panel";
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

const navItems = [
  { label: "Dashboard", href: "/", icon: LayoutDashboard, active: true },
  { label: "Sources", href: "/sources", icon: DatabaseZap },
  { label: "Listings", href: "/listings", icon: BriefcaseBusiness },
  { label: "Pipeline", href: "/applications", icon: KanbanSquare },
  { label: "Analytics", href: "/analytics", icon: TrendingUp },
  { label: "Profile", href: "/profile", icon: UsersRound },
  { label: "CV Studio", href: "/resumes", icon: Sparkles },
  { label: "Settings", href: "/settings", icon: Settings }
];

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
    <div className="min-h-screen bg-background/70 text-foreground lg:flex">
      <aside className="hidden w-72 shrink-0 border-r border-border bg-card/80 px-4 py-5 shadow-panel backdrop-blur lg:flex lg:flex-col">
        <div className="flex items-center gap-3 px-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <BriefcaseBusiness className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-semibold tracking-wide">JobScraper</p>
            <p className="text-xs text-muted-foreground">Talent Ops Cloud</p>
          </div>
        </div>

        <div className="mt-7 rounded-lg border border-border bg-background/50 p-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Workspace</p>
              <p className="mt-1 text-sm font-semibold">Acme Hiring Desk</p>
            </div>
            <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          </div>
        </div>

        <nav className="mt-6 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.label}
                href={item.href}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition ${
                  item.active
                    ? "bg-primary text-primary-foreground shadow-soft"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto rounded-lg border border-border bg-background/60 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <UsersRound className="h-4 w-4 text-primary" aria-hidden="true" />
            Enterprise CRM
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-muted-foreground">
            <span>RBAC ready</span>
            <span>Audit trail</span>
            <span>Multi-source</span>
            <span>Pipeline SLA</span>
          </div>
        </div>
      </aside>

      <main className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 border-b border-border bg-card/90 px-4 py-3 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border text-muted-foreground lg:hidden"
              aria-label="Open navigation"
            >
              <LayoutDashboard className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <input
                className="h-10 w-full rounded-lg border border-border bg-background/70 pl-10 pr-3 text-sm outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-4 focus:ring-primary/10"
                placeholder="Search companies, roles, notes"
              />
            </div>
            <ApiStatus dashboard={dashboard} />
            <button
              className="hidden h-10 w-10 items-center justify-center rounded-lg border border-border text-muted-foreground transition hover:bg-muted hover:text-foreground sm:inline-flex"
              aria-label="Filters"
            >
              <ListFilter className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              className="hidden h-10 w-10 items-center justify-center rounded-lg border border-border text-muted-foreground transition hover:bg-muted hover:text-foreground sm:inline-flex"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className="px-4 py-5 sm:px-6 lg:px-8">
          <section className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Command center</p>
              <h1 className="mt-2 text-2xl font-semibold tracking-normal sm:text-3xl">JobScraper pipeline</h1>
              <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
                {numberFormatter.format(data.analytics.activeListings)} active listings across{" "}
                {numberFormatter.format(data.analytics.activeSources)} active sources.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link href="/listings" className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground transition hover:bg-muted">
                <ListFilter className="h-4 w-4" aria-hidden="true" />
                Segment
              </Link>
              <Link href="/sources" className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground shadow-soft transition hover:opacity-90">
                <Plus className="h-4 w-4" aria-hidden="true" />
                New source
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
            <ListingsTable listings={data.listings} />
          </section>

          <section className="mt-5">
            <ApplicationKanban applications={data.applications} />
          </section>
        </div>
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
      className={`hidden min-w-fit items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold md:flex ${
        isApi
          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
          : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
      }`}
      title={dashboard.error}
    >
      <span className={`h-2 w-2 rounded-full ${isApi ? "bg-emerald-500" : "bg-amber-500"}`} />
      {isApi ? "Live API" : "Mock fallback"}
    </div>
  );
}
