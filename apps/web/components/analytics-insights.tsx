import {
  ArrowRight,
  BriefcaseBusiness,
  CheckCircle2,
  FileText,
  ListChecks,
  Send,
  SlidersHorizontal,
  Sparkles
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";

import type { ApplicationStage, DashboardData, JobListing } from "@/lib/api";

type AnalyticsInsightsProps = {
  data: DashboardData;
};

export function AnalyticsInsights({ data }: AnalyticsInsightsProps) {
  const insight = buildClientInsight(data);

  return (
    <div className="grid gap-5">
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Jobs found" value={insight.totalListings.toString()} body="Listings currently in your inbox." icon={BriefcaseBusiness} />
        <MetricCard label="Strong CV fits" value={insight.highFitCount.toString()} body={`${insight.averageFit}% average CV fit.`} icon={Sparkles} />
        <MetricCard label="Applied" value={insight.appliedCount.toString()} body={`${insight.applyRate}% of found jobs moved to applied.`} icon={Send} />
        <MetricCard label="Interviews/offers" value={insight.responseCount.toString()} body="Responses worth preparing for." icon={CheckCircle2} />
      </section>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <NextActionCard insight={insight} />
        <ChecklistCard data={data} />
      </section>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <TopJobsCard listings={insight.topJobs} />
        <PipelineCard insight={insight} />
      </section>
    </div>
  );
}

function MetricCard({
  label,
  value,
  body,
  icon: Icon
}: {
  label: string;
  value: string;
  body: string;
  icon: LucideIcon;
}) {
  return (
    <article className="rounded-lg border border-border bg-card p-4 shadow-soft">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="mt-2 text-2xl font-semibold tracking-normal">{value}</p>
        </div>
        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">{body}</p>
    </article>
  );
}

function NextActionCard({ insight }: { insight: ClientInsight }) {
  const secondaryAction =
    insight.nextAction.href === "/app/resumes"
      ? { href: "/app/job-preferences", label: "Preferences", icon: SlidersHorizontal }
      : { href: "/app/resumes", label: "CV Studio", icon: FileText };
  const SecondaryIcon = secondaryAction.icon;

  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-soft">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">What to do next</p>
          <h2 className="mt-1 text-lg font-semibold tracking-normal">{insight.nextAction.title}</h2>
        </div>
        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <ListChecks className="h-5 w-5" aria-hidden="true" />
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
          href={secondaryAction.href}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-background px-3 text-sm font-semibold transition hover:bg-muted"
        >
          <SecondaryIcon className="h-4 w-4" aria-hidden="true" />
          {secondaryAction.label}
        </Link>
      </div>
    </section>
  );
}

function ChecklistCard({ data }: { data: DashboardData }) {
  const rows = [
    {
      label: "Job preferences added",
      done: Boolean(data.listings.length || data.sources.length),
      href: "/app/job-preferences"
    },
    {
      label: "CV analyzed",
      done: data.listings.some((listing) => listing.matchScore > 0),
      href: "/app/resumes"
    },
    {
      label: "Sources connected",
      done: data.sources.length > 0,
      href: "/app/sources"
    },
    {
      label: "Applications tracked",
      done: data.applications.length > 0,
      href: "/app/applications"
    }
  ];

  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-soft">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Search setup</p>
      <h2 className="mt-1 text-lg font-semibold tracking-normal">Keep this simple</h2>
      <div className="mt-4 grid gap-2">
        {rows.map((row) => (
          <Link
            key={row.label}
            href={row.href}
            className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background/70 px-3 py-2 text-sm transition hover:bg-muted"
          >
            <span>{row.label}</span>
            <span className={row.done ? "text-emerald-600 dark:text-emerald-300" : "text-muted-foreground"}>
              {row.done ? "Done" : "To do"}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

function TopJobsCard({ listings }: { listings: JobListing[] }) {
  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-soft">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Best matches</p>
      <h2 className="mt-1 text-lg font-semibold tracking-normal">Jobs worth opening first</h2>
      <div className="mt-4 grid gap-2">
        {listings.length ? (
          listings.map((listing) => (
            <Link
              key={listing.id}
              href="/app/listings"
              className="rounded-lg border border-border bg-background/70 p-3 text-sm transition hover:bg-muted"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{listing.title}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{listing.company} / {listing.location}</p>
                </div>
                <span className="rounded-full bg-primary/10 px-2 py-1 text-xs font-semibold text-primary">
                  {listing.matchScore}%
                </span>
              </div>
            </Link>
          ))
        ) : (
          <p className="rounded-lg border border-border bg-background/70 p-3 text-sm text-muted-foreground">
            No listings yet. Choose sources and run scraping to fill this.
          </p>
        )}
      </div>
    </section>
  );
}

function PipelineCard({ insight }: { insight: ClientInsight }) {
  const rows: Array<{ label: string; stage: ApplicationStage; count: number }> = [
    { label: "Saved", stage: "saved", count: insight.stageCounts.saved },
    { label: "Applied", stage: "applied", count: insight.stageCounts.applied },
    { label: "Interview", stage: "interview", count: insight.stageCounts.interview },
    { label: "Offer", stage: "offer", count: insight.stageCounts.offer }
  ];
  const max = Math.max(...rows.map((row) => row.count), 1);

  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-soft">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Application tracker</p>
      <h2 className="mt-1 text-lg font-semibold tracking-normal">Where your applications stand</h2>
      <div className="mt-5 grid gap-3">
        {rows.map((row) => (
          <div key={row.stage}>
            <div className="mb-1 flex items-center justify-between gap-3 text-sm">
              <span className="font-medium">{row.label}</span>
              <span className="text-muted-foreground">{row.count}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max((row.count / max) * 100, row.count ? 8 : 0)}%` }} />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

type ClientInsight = {
  totalListings: number;
  highFitCount: number;
  averageFit: number;
  appliedCount: number;
  responseCount: number;
  applyRate: number;
  topJobs: JobListing[];
  stageCounts: Record<ApplicationStage, number>;
  nextAction: { title: string; body: string; cta: string; href: string };
};

function buildClientInsight(data: DashboardData): ClientInsight {
  const stageCounts = {
    saved: countStage(data, "saved"),
    applied: countStage(data, "applied"),
    interview: countStage(data, "interview"),
    offer: countStage(data, "offer")
  };
  const topJobs = [...data.listings]
    .sort((first, second) => second.matchScore - first.matchScore)
    .slice(0, 5);
  const totalListings = data.listings.length;
  const highFitCount = data.listings.filter((listing) => listing.matchScore >= 80).length;
  const appliedCount = stageCounts.applied;

  return {
    totalListings,
    highFitCount,
    averageFit: average(data.listings.map((listing) => listing.matchScore)),
    appliedCount,
    responseCount: stageCounts.interview + stageCounts.offer,
    applyRate: percent(appliedCount, totalListings),
    topJobs,
    stageCounts,
    nextAction: nextAction(data, { totalListings, highFitCount, stageCounts })
  };
}

function nextAction(
  data: DashboardData,
  metrics: {
    totalListings: number;
    highFitCount: number;
    stageCounts: Record<ApplicationStage, number>;
  }
) {
  if (!data.sources.length) {
    return {
      title: "Start with your CV",
      body: "Upload your CV so JobScraper can score it, extract useful skills, and help complete the required preferences before source selection.",
      cta: "Open CV Studio",
      href: "/app/resumes"
    };
  }
  if (!metrics.totalListings) {
    return {
      title: "Run your first scrape",
      body: "Sources are connected, but no jobs are in your inbox yet. Run scraping from the Sources page.",
      cta: "Open sources",
      href: "/app/sources"
    };
  }
  if (metrics.highFitCount > 0 && metrics.stageCounts.applied === 0) {
    return {
      title: "Apply to the strongest matches",
      body: "You have jobs that look compatible with your CV. Open the listing inbox, review the best fits, and mark the ones you apply to.",
      cta: "Review listings",
      href: "/app/listings"
    };
  }
  if (metrics.stageCounts.saved > metrics.stageCounts.applied) {
    return {
      title: "Move saved jobs forward",
      body: "Some jobs are saved but not applied. Pick the strongest ones and move them into Applied once you submit.",
      cta: "Open pipeline",
      href: "/app/applications"
    };
  }
  return {
    title: "Keep tracking responses",
    body: "Update jobs when you get a reply. The tracker becomes more useful when applied, interview, offer, and rejection statuses stay current.",
    cta: "Open pipeline",
    href: "/app/applications"
  };
}

function countStage(data: DashboardData, stage: ApplicationStage) {
  const fromApplications = data.applications.filter((application) => application.stage === stage).length;
  if (fromApplications) {
    return fromApplications;
  }
  return data.listings.filter((listing) => listing.stage === stage).length;
}

function average(values: number[]) {
  if (!values.length) {
    return 0;
  }
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
}

function percent(numerator: number, denominator: number) {
  if (!denominator) {
    return 0;
  }
  return Math.round((numerator / denominator) * 100);
}
