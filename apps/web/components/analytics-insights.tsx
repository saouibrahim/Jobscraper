import {
  Activity,
  ArrowRight,
  BarChart3,
  BriefcaseBusiness,
  CheckCircle2,
  CircleAlert,
  DatabaseZap,
  FileText,
  Gauge,
  KanbanSquare,
  Radar,
  Sparkles,
  Target,
  TrendingUp
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";

import type { ApplicationStage, DashboardData, JobListing, JobSource } from "@/lib/api";

type AnalyticsInsightsProps = {
  data: DashboardData;
};

const stageLabels: Record<ApplicationStage, string> = {
  saved: "Saved",
  applied: "Applied",
  interview: "Interview",
  offer: "Offer"
};

export function AnalyticsInsights({ data }: AnalyticsInsightsProps) {
  const insight = buildInsightModel(data);

  return (
    <div className="grid gap-5">
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Search health" value={`${insight.healthScore}%`} body={insight.healthLabel} icon={Gauge} tone="primary" />
        <MetricCard label="High matches" value={insight.highMatches.toString()} body={`${insight.avgMatch}% average match`} icon={Sparkles} tone="cyan" />
        <MetricCard label="Apply rate" value={`${insight.applyRate}%`} body={`${insight.appliedCount} applied from ${insight.totalListings} listings`} icon={Target} tone="emerald" />
        <MetricCard label="Response rate" value={`${insight.responseRate}%`} body={`${insight.interviewCount + insight.offerCount} interview/offer outcomes`} icon={TrendingUp} tone="amber" />
      </section>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(360px,0.85fr)]">
        <ActionPanel insight={insight} />
        <ScrapingHealth sources={data.sources} listings={data.listings} />
      </section>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
        <FunnelPanel insight={insight} />
        <SourceQuality sources={data.sources} listings={data.listings} />
      </section>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <MatchQuality insight={insight} listings={data.listings} />
        <EmptyOrNextSteps insight={insight} />
      </section>
    </div>
  );
}

function MetricCard({
  label,
  value,
  body,
  icon: Icon,
  tone
}: {
  label: string;
  value: string;
  body: string;
  icon: LucideIcon;
  tone: "primary" | "cyan" | "emerald" | "amber";
}) {
  const toneClass = {
    primary: "bg-primary/10 text-primary",
    cyan: "bg-cyan-500/10 text-cyan-700 dark:text-cyan-300",
    emerald: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    amber: "bg-amber-500/10 text-amber-700 dark:text-amber-300"
  }[tone];

  return (
    <article className="rounded-lg border border-border bg-card p-4 shadow-soft">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="mt-2 text-2xl font-semibold tracking-normal">{value}</p>
        </div>
        <span className={`flex h-10 w-10 items-center justify-center rounded-lg ${toneClass}`}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">{body}</p>
    </article>
  );
}

function ActionPanel({ insight }: { insight: InsightModel }) {
  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-soft">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Recommended action</p>
          <h2 className="mt-1 text-lg font-semibold tracking-normal">{insight.nextAction.title}</h2>
        </div>
        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Radar className="h-5 w-5" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-3 max-w-3xl text-sm leading-6 text-muted-foreground">{insight.nextAction.body}</p>
      <div className="mt-5 flex flex-wrap gap-2">
        <Link
          href={insight.nextAction.href}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground"
        >
          {insight.nextAction.cta}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
        <Link
          href="/app/resumes"
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-background px-3 text-sm font-semibold"
        >
          <FileText className="h-4 w-4" aria-hidden="true" />
          Improve CV
        </Link>
      </div>
    </section>
  );
}

function ScrapingHealth({ sources, listings }: { sources: JobSource[]; listings: JobListing[] }) {
  const active = sources.filter((source) => source.enabled).length;
  const paused = sources.length - active;
  const latest = sources.find((source) => source.lastRun !== "Never")?.lastRun ?? "No scrape yet";

  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-soft">
      <PanelHeader eyebrow="Scraping health" title="Are sources producing jobs?" icon={DatabaseZap} />
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <MiniMetric label="Active" value={active.toString()} />
        <MiniMetric label="Paused" value={paused.toString()} />
        <MiniMetric label="Listings" value={listings.length.toString()} />
      </div>
      <p className="mt-4 text-sm text-muted-foreground">Last source activity: {latest}.</p>
      <div className="mt-4 grid gap-2">
        {sources.length ? (
          sources.slice(0, 4).map((source) => (
            <div key={source.id} className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background/70 px-3 py-2 text-sm">
              <span className="min-w-0 truncate font-medium">{source.name}</span>
              <span className={source.enabled ? "text-emerald-600 dark:text-emerald-300" : "text-muted-foreground"}>
                {source.enabled ? "Active" : "Paused"} / {source.lastRun}
              </span>
            </div>
          ))
        ) : (
          <EmptyLine text="No sources connected yet." />
        )}
      </div>
    </section>
  );
}

function FunnelPanel({ insight }: { insight: InsightModel }) {
  const rows = [
    { stage: "saved" as const, count: insight.stageCounts.saved, icon: BriefcaseBusiness },
    { stage: "applied" as const, count: insight.stageCounts.applied, icon: CheckCircle2 },
    { stage: "interview" as const, count: insight.stageCounts.interview, icon: Activity },
    { stage: "offer" as const, count: insight.stageCounts.offer, icon: Sparkles }
  ];
  const max = Math.max(...rows.map((row) => row.count), 1);

  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-soft">
      <PanelHeader eyebrow="Application funnel" title="Where opportunities stand" icon={KanbanSquare} />
      <div className="mt-5 grid gap-3">
        {rows.map((row) => {
          const Icon = row.icon;
          return (
            <div key={row.stage}>
              <div className="mb-1 flex items-center justify-between gap-3 text-sm">
                <span className="inline-flex items-center gap-2 font-medium">
                  <Icon className="h-4 w-4 text-primary" aria-hidden="true" />
                  {stageLabels[row.stage]}
                </span>
                <span className="text-muted-foreground">{row.count}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max((row.count / max) * 100, row.count ? 8 : 0)}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function SourceQuality({ sources, listings }: { sources: JobSource[]; listings: JobListing[] }) {
  const rows = sources
    .map((source) => {
      const sourceListings = listings.filter((listing) => listing.source === source.name);
      const avgMatch = average(sourceListings.map((listing) => listing.matchScore));
      return {
        source,
        count: sourceListings.length || source.listingCount,
        avgMatch
      };
    })
    .sort((a, b) => b.avgMatch - a.avgMatch || b.count - a.count)
    .slice(0, 5);

  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-soft">
      <PanelHeader eyebrow="Source quality" title="Which sources are worth keeping?" icon={BarChart3} />
      <div className="mt-4 grid gap-3">
        {rows.length ? (
          rows.map((row) => (
            <article key={row.source.id} className="rounded-lg border border-border bg-background/70 p-3">
              <div className="flex items-center justify-between gap-3 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{row.source.name}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{row.count} listing signal(s)</p>
                </div>
                <span className="rounded-full bg-primary/10 px-2 py-1 text-xs font-semibold text-primary">
                  {row.avgMatch}% avg
                </span>
              </div>
            </article>
          ))
        ) : (
          <EmptyLine text="Source quality appears after jobs are scraped." />
        )}
      </div>
    </section>
  );
}

function MatchQuality({ insight, listings }: { insight: InsightModel; listings: JobListing[] }) {
  const topTags = topValues(listings.flatMap((listing) => listing.tags)).slice(0, 8);

  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-soft">
      <PanelHeader eyebrow="Match quality" title="How relevant are the jobs?" icon={Sparkles} />
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <MiniMetric label="High" value={insight.matchBuckets.high.toString()} />
        <MiniMetric label="Medium" value={insight.matchBuckets.medium.toString()} />
        <MiniMetric label="Low" value={insight.matchBuckets.low.toString()} />
      </div>
      <div className="mt-5">
        <p className="text-sm font-semibold">Common matched tags</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {topTags.length ? (
            topTags.map((tag) => (
              <span key={tag.value} className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">
                {tag.value} {tag.count}
              </span>
            ))
          ) : (
            <span className="text-sm text-muted-foreground">Tags appear once listings are available.</span>
          )}
        </div>
      </div>
    </section>
  );
}

function EmptyOrNextSteps({ insight }: { insight: InsightModel }) {
  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-soft">
      <PanelHeader eyebrow="Next steps" title="Make the data useful" icon={CircleAlert} />
      <div className="mt-4 grid gap-3">
        {insight.steps.map((step) => (
          <Link
            key={step.href}
            href={step.href}
            className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background/70 px-3 py-3 text-sm transition hover:bg-muted"
          >
            <span>
              <span className="block font-semibold">{step.title}</span>
              <span className="mt-1 block text-muted-foreground">{step.body}</span>
            </span>
            <ArrowRight className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          </Link>
        ))}
      </div>
    </section>
  );
}

function PanelHeader({ eyebrow, title, icon: Icon }: { eyebrow: string; title: string; icon: LucideIcon }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{eyebrow}</p>
        <h2 className="mt-1 text-lg font-semibold tracking-normal">{title}</h2>
      </div>
      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
    </div>
  );
}

function MiniMetric({ label, value }: { label: string; value: string }) {
  return (
    <article className="rounded-lg border border-border bg-background/70 p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-semibold">{value}</p>
    </article>
  );
}

function EmptyLine({ text }: { text: string }) {
  return <p className="rounded-lg border border-border bg-background/70 px-3 py-3 text-sm text-muted-foreground">{text}</p>;
}

type InsightModel = {
  totalListings: number;
  highMatches: number;
  avgMatch: number;
  appliedCount: number;
  interviewCount: number;
  offerCount: number;
  applyRate: number;
  responseRate: number;
  healthScore: number;
  healthLabel: string;
  stageCounts: Record<ApplicationStage, number>;
  matchBuckets: { high: number; medium: number; low: number };
  nextAction: { title: string; body: string; cta: string; href: string };
  steps: Array<{ title: string; body: string; href: string }>;
};

function buildInsightModel(data: DashboardData): InsightModel {
  const totalListings = data.listings.length;
  const activeSources = data.sources.filter((source) => source.enabled).length;
  const stageCounts = {
    saved: countStage(data, "saved"),
    applied: countStage(data, "applied"),
    interview: countStage(data, "interview"),
    offer: countStage(data, "offer")
  };
  const highMatches = data.listings.filter((listing) => listing.matchScore >= 85).length;
  const avgMatch = average(data.listings.map((listing) => listing.matchScore));
  const appliedCount = stageCounts.applied;
  const interviewCount = stageCounts.interview;
  const offerCount = stageCounts.offer;
  const applyRate = percent(appliedCount, totalListings);
  const responseRate = percent(interviewCount + offerCount, Math.max(appliedCount, 1));
  const matchBuckets = {
    high: highMatches,
    medium: data.listings.filter((listing) => listing.matchScore >= 65 && listing.matchScore < 85).length,
    low: data.listings.filter((listing) => listing.matchScore < 65).length
  };
  const healthScore = Math.min(
    100,
    Math.round(
      (activeSources ? 25 : 0) +
        (totalListings ? 25 : 0) +
        (highMatches ? 15 : 0) +
        (appliedCount ? 20 : 0) +
        (interviewCount || offerCount ? 15 : 0)
    )
  );

  return {
    totalListings,
    highMatches,
    avgMatch,
    appliedCount,
    interviewCount,
    offerCount,
    applyRate,
    responseRate,
    healthScore,
    healthLabel: healthScore >= 70 ? "Healthy search motion" : healthScore >= 35 ? "Needs more activity" : "Setup needed",
    stageCounts,
    matchBuckets,
    nextAction: nextAction(data, { totalListings, activeSources, highMatches, stageCounts, responseRate }),
    steps: nextSteps(data, { totalListings, activeSources, highMatches, stageCounts })
  };
}

function countStage(data: DashboardData, stage: ApplicationStage) {
  const applicationCount = data.applications.filter((application) => application.stage === stage).length;
  if (applicationCount) {
    return applicationCount;
  }
  return data.listings.filter((listing) => listing.stage === stage).length;
}

function nextAction(
  data: DashboardData,
  metrics: {
    totalListings: number;
    activeSources: number;
    highMatches: number;
    stageCounts: Record<ApplicationStage, number>;
    responseRate: number;
  }
) {
  if (!metrics.activeSources) {
    return {
      title: "Choose job sources first",
      body: "Analytics becomes useful after the app has sources to scan. Pick public or authorized job sites so scraping can produce real listings.",
      cta: "Choose sources",
      href: "/app/sources"
    };
  }
  if (!metrics.totalListings) {
    return {
      title: "Run scraping and wait for listings",
      body: "Sources are connected, but no listings are available yet. Start a scrape from Sources or let the 3-hour scheduler collect jobs.",
      cta: "Open sources",
      href: "/app/sources"
    };
  }
  if (metrics.highMatches && !metrics.stageCounts.saved && !metrics.stageCounts.applied) {
    return {
      title: "Review high-match listings",
      body: "The app found relevant jobs. Save the best ones or open the original posting and mark the jobs you apply to.",
      cta: "Review listings",
      href: "/app/listings"
    };
  }
  if (metrics.stageCounts.saved > metrics.stageCounts.applied) {
    return {
      title: "Apply to saved roles",
      body: "You have more saved roles than applied roles. Move the best saved jobs into Applied so the pipeline can track follow-ups.",
      cta: "Open pipeline",
      href: "/app/applications"
    };
  }
  if (metrics.stageCounts.applied && metrics.responseRate < 20) {
    return {
      title: "Improve CV targeting",
      body: "Applications are going out, but response rate is low. Re-analyze the CV and tune the keywords around the highest-match jobs.",
      cta: "Open CV Studio",
      href: "/app/resumes"
    };
  }
  return {
    title: "Keep the search moving",
    body: "Your search has useful activity. Keep sources fresh, apply to high matches, and update each job when you get a response.",
    cta: "Review listings",
    href: "/app/listings"
  };
}

function nextSteps(
  data: DashboardData,
  metrics: {
    totalListings: number;
    activeSources: number;
    highMatches: number;
    stageCounts: Record<ApplicationStage, number>;
  }
) {
  const steps = [
    {
      title: "Add job preferences",
      body: "Target titles and locations make source recommendations and AI matching more accurate.",
      href: "/app/job-preferences"
    },
    {
      title: "Analyze your CV",
      body: "A scored CV gives the app better matching signals and improvement advice.",
      href: "/app/resumes"
    },
    {
      title: "Choose sources",
      body: "Pick country-specific boards and public/authorized sites to start scraping.",
      href: "/app/sources"
    }
  ];

  if (metrics.totalListings) {
    steps.unshift({
      title: "Review new listings",
      body: `${metrics.highMatches} high-match listing(s) are ready to inspect.`,
      href: "/app/listings"
    });
  }

  if (metrics.stageCounts.applied || metrics.stageCounts.saved) {
    steps.unshift({
      title: "Update application statuses",
      body: "Move jobs forward as you apply, interview, or receive offers.",
      href: "/app/applications"
    });
  }

  if (!data.sources.length) {
    return steps.slice(0, 3);
  }
  return steps.slice(0, 4);
}

function percent(numerator: number, denominator: number) {
  if (!denominator) {
    return 0;
  }
  return Math.round((numerator / denominator) * 100);
}

function average(values: number[]) {
  if (!values.length) {
    return 0;
  }
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
}

function topValues(values: string[]) {
  const counts = new Map<string, number>();
  for (const value of values) {
    const cleaned = value.trim();
    if (!cleaned) {
      continue;
    }
    counts.set(cleaned, (counts.get(cleaned) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
}
