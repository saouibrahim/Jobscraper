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
import { useFormatter, useTranslations } from "next-intl";

import {
  MotionCard,
  MotionProgress,
  MotionReveal,
  MotionStagger,
  MotionStaggerItem
} from "@/components/motion-primitives";
import type { ApplicationStage, DashboardData, JobListing } from "@/lib/api";

type AnalyticsInsightsProps = {
  data: DashboardData;
};

export function AnalyticsInsights({ data }: AnalyticsInsightsProps) {
  const t = useTranslations("Dashboard");
  const format = useFormatter();
  const insight = buildClientInsight(data);
  const number = (value: number) => format.number(value);

  return (
    <div className="grid gap-5">
      <MotionStagger className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MotionStaggerItem><MetricCard label={t("jobsFound")} value={number(insight.totalListings)} body={t("jobsBody")} icon={BriefcaseBusiness} /></MotionStaggerItem>
        <MotionStaggerItem><MetricCard label={t("strongFits")} value={number(insight.highFitCount)} body={t("averageFit", { value: number(insight.averageFit) })} icon={Sparkles} /></MotionStaggerItem>
        <MotionStaggerItem><MetricCard label={t("applied")} value={number(insight.appliedCount)} body={t("applyRate", { value: number(insight.applyRate) })} icon={Send} /></MotionStaggerItem>
        <MotionStaggerItem><MetricCard label={t("responses")} value={number(insight.responseCount)} body={t("responsesBody")} icon={CheckCircle2} /></MotionStaggerItem>
      </MotionStagger>

      <MotionReveal>
        <section className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
          {!data.setup.hasCompletedScrape ? <NextActionCard data={data} /> : null}
          <ChecklistCard data={data} />
        </section>
      </MotionReveal>

      <MotionReveal delay={0.05}>
        <section className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <TopJobsCard listings={insight.topJobs} />
          <PipelineCard insight={insight} />
        </section>
      </MotionReveal>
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
    <MotionCard className="h-full rounded-lg border border-border bg-card p-4 shadow-soft">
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
    </MotionCard>
  );
}

function NextActionCard({ data }: { data: DashboardData }) {
  const t = useTranslations("Dashboard");
  const action = !data.setup.hasAnalyzedCv
    ? {
        title: t("startCvTitle"),
        body: t("startCvBody"),
        cta: t("openCv"),
        href: "/app/resumes",
        icon: FileText
      }
    : !data.setup.hasPreferences
    ? {
        title: t("addPreferencesTitle"),
        body: t("addPreferencesBody"),
        cta: t("openPreferences"),
        href: "/app/job-preferences",
        icon: SlidersHorizontal
      }
    : {
        title: t("automaticSearchTitle"),
        body: t("automaticSearchBody"),
        cta: t("openListings"),
        href: "/app/listings",
        icon: BriefcaseBusiness
      };
  const ActionIcon = action.icon;

  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-soft">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{t("whatNext")}</p>
          <h2 className="mt-1 text-lg font-semibold tracking-normal">{action.title}</h2>
        </div>
        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <ListChecks className="h-5 w-5" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-3 max-w-3xl text-sm leading-6 text-muted-foreground">{action.body}</p>
      <div className="mt-5 flex flex-wrap gap-2">
        <Link
          href={action.href}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground"
        >
          <ActionIcon className="h-4 w-4" aria-hidden="true" />
          {action.cta}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}

function ChecklistCard({ data }: { data: DashboardData }) {
  const t = useTranslations("Dashboard");
  const rows = [
    {
      label: t("cvAnalyzed"),
      done: data.setup.hasAnalyzedCv,
      href: "/app/resumes"
    },
    {
      label: t("preferencesAdded"),
      done: data.setup.hasPreferences,
      href: "/app/job-preferences"
    },
    {
      label: t("firstSearch"),
      done: data.setup.hasCompletedScrape,
      href: "/app/listings"
    },
    {
      label: t("applicationsConnected"),
      done: data.applications.length > 0,
      href: "/app/applications"
    }
  ];

  if (rows.every((row) => row.done)) {
    return null;
  }

  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-soft">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{t("searchSetup")}</p>
      <h2 className="mt-1 text-lg font-semibold tracking-normal">{t("keepSimple")}</h2>
      <div className="mt-4 grid gap-2">
        {rows.map((row) => (
          <Link
            key={row.label}
            href={row.href}
            className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background/70 px-3 py-2 text-sm transition hover:bg-muted"
          >
            <span>{row.label}</span>
                  <span className={row.done ? "text-accent" : "text-muted-foreground"}>
              {row.done ? t("done") : t("toDo")}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

function TopJobsCard({ listings }: { listings: JobListing[] }) {
  const t = useTranslations("Dashboard");
  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-soft">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{t("bestMatches")}</p>
      <h2 className="mt-1 text-lg font-semibold tracking-normal">{t("jobsWorth")}</h2>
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
            {t("noListings")}
          </p>
        )}
      </div>
    </section>
  );
}

function PipelineCard({ insight }: { insight: ClientInsight }) {
  const t = useTranslations("Dashboard");
  const rows: Array<{ label: string; stage: ApplicationStage; count: number }> = [
    { label: t("saved"), stage: "saved", count: insight.stageCounts.saved },
    { label: t("applied"), stage: "applied", count: insight.stageCounts.applied },
    { label: t("interview"), stage: "interview", count: insight.stageCounts.interview },
    { label: t("offer"), stage: "offer", count: insight.stageCounts.offer }
  ];
  const max = Math.max(...rows.map((row) => row.count), 1);

  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-soft">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{t("applicationTracker")}</p>
      <h2 className="mt-1 text-lg font-semibold tracking-normal">{t("whereApplications")}</h2>
      <div className="mt-5 grid gap-3">
        {rows.map((row) => (
          <div key={row.stage}>
            <div className="mb-1 flex items-center justify-between gap-3 text-sm">
              <span className="font-medium">{row.label}</span>
              <span className="tabular-nums text-muted-foreground">{row.count}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <MotionProgress
                className="h-full rounded-full bg-primary"
                value={Math.max((row.count / max) * 100, row.count ? 8 : 0)}
              />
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
    stageCounts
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
