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
  MotionReveal,
  MotionStagger,
  MotionStaggerItem
} from "@/components/motion-primitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Progress } from "@/components/ui/progress";
import { hasProAccess, useWorkspaceSession } from "@/components/workspace-session";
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
      {/* Two-up from the narrowest width, not from `sm`. Stacked one per row a
          390px-wide phone spent about a screen and a half on four stat tiles
          before the first thing that can be acted on — the checklist and the
          jobs list — came into view. The tiles are a glance, not the page. */}
      <MotionStagger className="grid gap-3 grid-cols-2 sm:gap-5 xl:grid-cols-4">
        <MotionStaggerItem>
          <MetricCard
            label={t("jobsFound")}
            value={number(insight.totalListings)}
            body={t("jobsBody")}
            icon={BriefcaseBusiness}
          />
        </MotionStaggerItem>
        <MotionStaggerItem>
          <MetricCard
            label={t("strongFits")}
            value={number(insight.highFitCount)}
            body={t("averageFit", { value: number(insight.averageFit) })}
            icon={Sparkles}
          />
        </MotionStaggerItem>
        <MotionStaggerItem>
          <MetricCard
            label={t("applied")}
            value={number(insight.appliedCount)}
            body={t("applyRate", { value: number(insight.applyRate) })}
            icon={Send}
          />
        </MotionStaggerItem>
        <MotionStaggerItem>
          <MetricCard
            label={t("responses")}
            value={number(insight.responseCount)}
            body={t("responsesBody")}
            icon={CheckCircle2}
          />
        </MotionStaggerItem>
      </MotionStagger>

      <MotionReveal>
        <section className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
          {!data.setup.hasCompletedScrape ? <NextActionCard data={data} /> : null}
          <ChecklistCard data={data} />
        </section>
      </MotionReveal>

      <MotionReveal delay={0.05}>
        <section className="grid gap-5 xl:grid-cols-2">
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
  // Two of these sit side by side on a 390px phone, which leaves each one about
  // 140px of usable width. At the desktop padding and type size the number and
  // its icon could not share a row, so both step down below `sm`.
  return (
    <MotionCard className="h-full">
      <Card className="h-full p-4 sm:p-6">
        <div className="flex items-start justify-between gap-2 sm:gap-3">
          <div className="min-w-0">
            <p className="text-[13px] text-muted-foreground sm:text-sm">{label}</p>
            <p className="mt-1.5 text-2xl font-medium tracking-tighter tabular-nums sm:mt-2 sm:text-3xl">
              {value}
            </p>
          </div>
          <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-accent-border bg-accent text-accent-foreground sm:size-10 sm:rounded-xl">
            <Icon className="size-4 sm:size-5" aria-hidden="true" />
          </span>
        </div>
        <p className="mt-3 text-[13px] leading-relaxed text-muted-foreground sm:mt-4 sm:text-sm">
          {body}
        </p>
      </Card>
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
        href: "/workspace/resumes",
        icon: FileText
      }
    : !data.setup.hasPreferences
      ? {
          title: t("addPreferencesTitle"),
          body: t("addPreferencesBody"),
          cta: t("openPreferences"),
          href: "/workspace/job-preferences",
          icon: SlidersHorizontal
        }
      : {
          title: t("automaticSearchTitle"),
          body: t("automaticSearchBody"),
          cta: t("openListings"),
          href: "/workspace/listings",
          icon: BriefcaseBusiness
        };
  const ActionIcon = action.icon;

  return (
    <Card className="p-6">
      <div className="flex items-start justify-between gap-4">
        <h2 className="text-lg font-medium tracking-tight">{action.title}</h2>
        <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-accent-border bg-accent text-accent-foreground">
          <ListChecks className="size-5" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">{action.body}</p>
      <Button asChild className="mt-6">
        <Link href={action.href}>
          <ActionIcon aria-hidden="true" />
          {action.cta}
          <ArrowRight aria-hidden="true" />
        </Link>
      </Button>
    </Card>
  );
}

function ChecklistCard({ data }: { data: DashboardData }) {
  const t = useTranslations("Dashboard");
  // The Application Tracker is Pro-gated, so a free tenant can never satisfy
  // the last row: the card stayed on their dashboard permanently, with a
  // progress bar that could not reach the end and a link to a page they cannot
  // open. Setup they cannot complete is not a setup step. Without the row a
  // free tenant finishes at three of three and the card retires itself, which
  // is what the `completed === rows.length` branch below was always for.
  const isPro = hasProAccess(useWorkspaceSession());
  const rows = [
    { label: t("cvAnalyzed"), done: data.setup.hasAnalyzedCv, href: "/workspace/resumes" },
    { label: t("preferencesAdded"), done: data.setup.hasPreferences, href: "/workspace/job-preferences" },
    { label: t("firstSearch"), done: data.setup.hasCompletedScrape, href: "/workspace/listings" },
    ...(isPro
      ? [{ label: t("applicationsConnected"), done: data.applications.length > 0, href: "/workspace/applications" }]
      : [])
  ];
  const completed = rows.filter((row) => row.done).length;

  if (completed === rows.length) {
    return null;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("keepSimple")}</CardTitle>
      </CardHeader>
      <CardContent className="pt-4">
        <Progress
          value={completed}
          max={rows.length}
          label={t("searchSetup")}
          className="mb-4"
        />
        <ul className="grid gap-2">
          {rows.map((row) => (
            <li key={row.label}>
              <Link
                href={row.href}
                className="flex items-center justify-between gap-3 rounded-xl border border-border px-3.5 py-2.5 text-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:ring-offset-card"
              >
                <span>{row.label}</span>
                <Badge size="sm" variant={row.done ? "success" : "neutral"}>
                  {row.done ? t("done") : t("toDo")}
                </Badge>
              </Link>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

function TopJobsCard({ listings }: { listings: JobListing[] }) {
  const t = useTranslations("Dashboard");

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("jobsWorth")}</CardTitle>
      </CardHeader>
      <CardContent className="pt-4">
        {listings.length ? (
          <ul className="grid gap-2">
            {listings.map((listing) => (
              <li key={listing.id}>
                <Link
                  href="/workspace/listings"
                  className="flex items-start justify-between gap-3 rounded-xl border border-border p-3.5 text-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium tracking-tight">{listing.title}</span>
                    {/* truncate, like the title above it: a French listing's
                        location runs "Boulogne-Billancourt, Île-de-France,
                        France", which wrapped to three lines on a phone and
                        made one row taller than the card's other two. */}
                    <span className="mt-1 block truncate text-[13px] text-muted-foreground">
                      {listing.company} · {listing.location}
                    </span>
                  </span>
                  <Badge
                    size="sm"
                    variant={listing.matchScore >= 85 ? "success" : "neutral"}
                    className="shrink-0 font-mono"
                  >
                    {listing.matchScore}%
                  </Badge>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            className="border-0 py-6 shadow-none"
            icon={BriefcaseBusiness}
            title={t("bestMatches")}
            description={t("noListings")}
          />
        )}
      </CardContent>
    </Card>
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
    <Card>
      <CardHeader>
        <CardTitle>{t("whereApplications")}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4 pt-5">
        {rows.map((row) => (
          <div key={row.stage}>
            <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
              <span className="font-medium tracking-tight">{row.label}</span>
              <span className="font-mono text-[12px] tabular-nums text-muted-foreground">
                {row.count}
              </span>
            </div>
            {/* The bar is a proportion of the largest stage, not of a total, so
                the count beside it stays the authoritative figure. */}
            <Progress value={row.count} max={max} label={row.label} />
          </div>
        ))}
      </CardContent>
    </Card>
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

/**
 * What counts as a "strong" CV fit on the dashboard tile.
 *
 * Was 80, which `scoreJobCompatibility` can essentially never reach. That score
 * is `24 + skillCoverage*44 + titleCoverage*18 + keywordCoverage*14`, and
 * skillCoverage is the fraction of *every* skill the CV analysis extracted that
 * appears in one posting. With ~20 extracted skills, 80 demands a posting that
 * repeats almost all of them, so the tile read 0 for every user forever — a
 * headline metric that is structurally always zero, which reads as "this
 * product found you nothing".
 *
 * 60 is roughly "real title overlap plus a meaningful share of the skills",
 * which is what a genuinely good match scores. It wants calibrating against
 * real distributions once there is enough data to look at; it is a better
 * wrong number than 80, not a proven one.
 */
const strongFitThreshold = 60;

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
  const highFitCount = data.listings.filter((listing) => listing.matchScore >= strongFitThreshold).length;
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
