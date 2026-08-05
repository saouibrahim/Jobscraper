"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ArrowUpDown, ArrowUpRight, Bookmark, CheckCircle2, Crown, ExternalLink, Filter, Inbox, LoaderCircle, MapPin, MoreHorizontal } from "lucide-react";
import { m } from "motion/react";
import { useFormatter, useTranslations } from "next-intl";

import { RewardedScrapeButton } from "@/components/rewarded-scrape-button";
import { createApplication, createBookmark, getJobSearchRunListings, startJobSearch, type JobSearchRunStatus } from "@/lib/client-api";
import { useAppFeedback } from "@/components/app-feedback";
import { hasProAccess, useWorkspaceSession } from "@/components/workspace-session";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableWrapper
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import type { ApplicationStage, JobListing, JobListingStage } from "@/lib/api";
import { errorDetail, reportSupportEvent } from "@/lib/support";
import Link from "next/link";

type ListingsTableProps = {
  listings: JobListing[];
  /** Listings the API returned that the client-side preference filter removed. */
  hiddenByPreferences?: number;
  /** Everything stored for the tenant, before the plan cap truncated `listings`. */
  totalMatched?: number;
  /**
   * Whether an analysed CV actually fed the score.
   *
   * `_compatibility_score` falls back to preferences when the tenant has no
   * resume, and still returns a confident-looking percentage. Labelling that
   * "CV fit" tells the user their CV was read and rated when it was never
   * involved — and it is the tenants who have not uploaded a CV, the ones most
   * in need of being told to, who see it.
   */
  hasAnalyzedCv?: boolean;
  activeRunId?: string | null;
  onChanged?: () => void | Promise<void>;
};

type JobSearchProgress = {
  status: JobSearchRunStatus;
  jobsFound: number;
  /** Pre-filter count. jobsFetched > jobsFound means the filter did the discarding. */
  jobsFetched: number;
  coverageCount: number;
};

type FilterStage = "all" | "saved" | "applied" | "interview";
type ListingSort = "compatibility_desc" | "compatibility_asc" | "original";

const filters: FilterStage[] = ["all", "saved", "applied", "interview"];

/** Floor between full workspace refetches while a scrape is running. */
const runSyncIntervalMs = 10_000;

/**
 * How long a run may show no sign of life before the page stops believing it.
 *
 * A run that dies mid-flight — the process restarts, or the background task
 * raises before it can mark the run finished — stays "running" in storage
 * forever. The run id is kept in localStorage, so every later visit restored it
 * and span on "Scraping…" against a run that would never report anything again.
 * The only escape was clearing site data.
 *
 * Liveness is judged on the run actually advancing (status, the source being
 * worked, or either job count), never on elapsed time: a healthy run legitimately
 * sits on one slow source for a while and may find nothing for several sources
 * in a row, so a plain overall deadline would cancel real work.
 */
const runStallTimeoutMs = 300_000;

/** Spec: Pro browses ~200 listings ten at a time, not as one long scroll. */
const listingsPerPage = 10;

/**
 * Stages that mean "already dealt with". On a plan with the listing lifecycle
 * these leave the main list for Saved or Applied, so the inbox holds only what
 * has not been acted on yet and drains as the user works through it.
 */
const actionedStages: JobListingStage[] = ["saved", "applied", "interview", "offer"];

export function ListingsTable({
  listings,
  hiddenByPreferences = 0,
  totalMatched = 0,
  hasAnalyzedCv = false,
  activeRunId,
  onChanged
}: ListingsTableProps) {
  const t = useTranslations("Listings");
  const format = useFormatter();
  const { notify } = useAppFeedback();
  // Lifecycle removal is Pro-only. While the session is still loading this
  // reads false, which is the safe direction: listings stay put rather than
  // appearing and then vanishing a beat later.
  const hasLifecycle = hasProAccess(useWorkspaceSession());
  // Name the score after what actually produced it. Without an analysed CV the
  // percentage is a preference match, and calling it CV fit is a claim the
  // product has not earned.
  const matchLabel = hasAnalyzedCv ? t("cvFit") : t("preferenceFit");
  const matchLabelLong = hasAnalyzedCv ? t("cvCompatibility") : t("preferenceCompatibility");
  const [stageOverrides, setStageOverrides] = useState<Record<string, ApplicationStage>>({});
  const [activeFilter, setActiveFilter] = useState<FilterStage>("all");
  const [listingSort, setListingSort] = useState<ListingSort>("compatibility_desc");
  const [page, setPage] = useState(1);
  const [isUpgradeOpen, setIsUpgradeOpen] = useState(false);
  const [openedListing, setOpenedListing] = useState<JobListing | null>(null);
  const [detailsListing, setDetailsListing] = useState<JobListing | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busyJobId, setBusyJobId] = useState<string | null>(null);
  const [isScraping, setIsScraping] = useState(false);
  const [currentRunId, setCurrentRunId] = useState(activeRunId ?? null);
  const [jobSearchProgress, setJobSearchProgress] = useState<JobSearchProgress | null>(null);

  useEffect(() => {
    if (!currentRunId) {
      return;
    }
    const runId = currentRunId;

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let lastSyncAt = 0;
    let lastSyncedJobsFound = -1;
    let lastProgressAt = Date.now();
    let lastProgressSignature = "";

    async function pollRun() {
      try {
        const run = await getJobSearchRunListings(runId);
        if (cancelled) {
          return;
        }
        setJobSearchProgress({
          status: run.status,
          jobsFound: run.jobs_found,
          jobsFetched: run.jobs_fetched ?? 0,
          coverageCount: run.coverage_count
        });

        const signature = [
          run.status,
          run.current_source ?? "",
          run.jobs_found,
          run.jobs_fetched ?? 0
        ].join("|");
        if (signature !== lastProgressSignature) {
          lastProgressSignature = signature;
          lastProgressAt = Date.now();
        } else if (Date.now() - lastProgressAt > runStallTimeoutMs) {
          window.localStorage.removeItem("jobscraper.activeJobSearchRunId");
          setCurrentRunId(null);
          setIsScraping(false);
          // Clear the progress panel too, or the page reads as a contradiction:
          // "this search stopped responding and has been cancelled" sitting
          // directly under a spinner still claiming to be searching.
          setJobSearchProgress(null);
          setStatus(t("scrapeStalled"));
          void reportSupportEvent({
            type: "error",
            title: "Job search run stalled",
            message: `No progress for ${Math.round(runStallTimeoutMs / 1000)}s`,
            severity: "medium",
            context: { runId, lastSource: run.current_source ?? null }
          });
          return;
        }

        // The poll itself is one request; `onChanged` forces a six-endpoint
        // dashboard refetch past its own cache. Running it every tick meant
        // seven requests every ~2.5s for the whole scrape. Sync only when the
        // run has actually found something new, at most every 10s, and always
        // once at the end so the rest of the workspace lands correct.
        const isRunning = run.status === "running" || run.status === "queued";
        const foundSomethingNew = run.jobs_found !== lastSyncedJobsFound;
        const syncIsDue = Date.now() - lastSyncAt >= runSyncIntervalMs;
        if (!isRunning || (foundSomethingNew && syncIsDue)) {
          lastSyncAt = Date.now();
          lastSyncedJobsFound = run.jobs_found;
          await onChanged?.();
          if (cancelled) {
            return;
          }
        }

        if (isRunning) {
          timer = setTimeout(pollRun, 1800);
        } else {
          window.localStorage.removeItem("jobscraper.activeJobSearchRunId");
          setCurrentRunId(null);
          setIsScraping(false);
          setStatus(runCompletionMessage(t, run));
        }
      } catch (error) {
        if (!cancelled) {
          void reportSupportEvent({
            type: "error",
            title: "Job search progress polling failed",
            message: errorDetail(error),
            severity: "medium",
            context: { runId }
          });
          setIsScraping(false);
        }
      }
    }

    void pollRun();

    return () => {
      cancelled = true;
      if (timer) {
        clearTimeout(timer);
      }
    };
  }, [currentRunId, onChanged, t]);

  const rows = useMemo(
    () => listings.map((listing) => ({ ...listing, stage: stageOverrides[listing.id] ?? listing.stage })),
    [listings, stageOverrides]
  );

  const filteredListings = useMemo(
    () => {
      const filtered = rows.filter((listing) =>
        activeFilter === "all" ? matchesMainList(listing, hasLifecycle) : listing.stage === activeFilter
      );
      if (listingSort === "original") {
        return filtered;
      }
      const direction = listingSort === "compatibility_desc" ? -1 : 1;
      return filtered
        .map((listing, index) => ({ listing, index }))
        .sort((left, right) => {
          const scoreDifference = (left.listing.matchScore - right.listing.matchScore) * direction;
          return scoreDifference || left.index - right.index;
        })
        .map(({ listing }) => listing);
    },
    [activeFilter, hasLifecycle, listingSort, rows]
  );

  const counts = useMemo(
    () => ({
      all: rows.filter((listing) => matchesMainList(listing, hasLifecycle)).length,
      saved: rows.filter((listing) => listing.stage === "saved").length,
      applied: rows.filter((listing) => listing.stage === "applied").length,
      interview: rows.filter((listing) => listing.stage === "interview").length
    }),
    [hasLifecycle, rows]
  );

  const pageCount = Math.max(1, Math.ceil(filteredListings.length / listingsPerPage));
  // Clamped rather than reset in an effect: saving the last listing on page 20
  // shortens the list under the reader, and a render that returns an empty page
  // before an effect corrects it is a visible flash of the empty state.
  const currentPage = Math.min(page, pageCount);
  const pageStart = (currentPage - 1) * listingsPerPage;
  const visibleListings = useMemo(
    () => filteredListings.slice(pageStart, pageStart + listingsPerPage),
    [filteredListings, pageStart]
  );

  // Changing what the list contains should put the reader back at the top of
  // it. Page 7 of the applied filter is not a meaningful place to land.
  useEffect(() => {
    setPage(1);
  }, [activeFilter, listingSort]);

  // A free tenant is shown their ten best matches out of everything the run
  // stored. Reporting "48 listings added" and then rendering ten, with nothing
  // explaining the gap, reads as listings going missing — the same failure mode
  // as the empty table. Name the number that is being held back, and make it
  // the upgrade prompt rather than a dead end.
  const withheldCount = Math.max(0, totalMatched - rows.length);
  const hasWithheldListings = !hasLifecycle && withheldCount > 0;
  async function startScraper(rewardedAdCredit: string | null) {
    setIsScraping(true);
    setStatus(null);

    try {
      const run = await startJobSearch({
        rewarded_ad_credit: rewardedAdCredit
      });
      window.localStorage.setItem("jobscraper.activeJobSearchRunId", run.scrape_run_id);
      setJobSearchProgress({
        status: run.status,
        jobsFound: 0,
        jobsFetched: 0,
        coverageCount: run.coverage_count
      });
      setCurrentRunId(run.scrape_run_id);
    } catch (error) {
      void reportSupportEvent({
        type: "error",
        title: "Listing page scrape request failed",
        message: errorDetail(error),
        severity: "medium"
      });
      const message = t("genericError");
      setStatus(message);
      notify({
        kind: "error",
        title: t("scrapeCouldNotStart"),
        message
      });
      setIsScraping(false);
    }
  }

  function openOriginalListing(listing: JobListing) {
    setOpenedListing(listing);
    setDetailsListing(null);
    setStatus(null);
    window.open(listing.url, "_blank", "noopener,noreferrer");
  }

  async function saveListing(listing: JobListing) {
    if (listing.stage === "saved") {
      // POST /v1/bookmarks does not dedupe, and the save control stays
      // reachable from the Saved tab and the details dialog, so a second click
      // wrote a second bookmark for the same job. Harmless-looking until
      // bookmarks became the cross-tier record of what has been acted on.
      return;
    }
    setBusyJobId(listing.id);
    setStatus(null);
    try {
      await createBookmark({ job_id: listing.id, notes: "Saved from the listing inbox." });
      try {
        await createApplication({
          job_id: listing.id,
          stage: "wishlist",
          notes: "Saved from the listing inbox."
        });
      } catch (error) {
        if (!isTrackerProError(error)) {
          throw error;
        }
      }
      updateListingStage(listing.id, "saved");
      setStatus(t("savedStatus", { title: listing.title }));
      notify({
        kind: "success",
        title: t("jobSaved"),
        message: t("savedMessage", { title: listing.title })
      });
      onChanged?.();
    } catch (error) {
      void reportSupportEvent({
        type: "error",
        title: "Save listing failed",
        message: errorDetail(error),
        severity: "medium",
        context: { jobId: listing.id, title: listing.title }
      });
      setStatus(t("genericError"));
      notify({
        kind: "error",
        title: isTrackerProError(error) ? t("trackerProTitle") : t("jobNotSaved"),
        message: isTrackerProError(error) ? t("trackerProBody") : t("genericError")
      });
    } finally {
      setBusyJobId(null);
    }
  }

  async function markApplied(listing = openedListing) {
    if (!listing) {
      return;
    }
    setBusyJobId(listing.id);
    setStatus(null);
    try {
      await createApplication({
        job_id: listing.id,
        stage: "applied",
        notes: "Marked applied after opening the original job listing."
      });
      updateListingStage(listing.id, "applied");
      setStatus(t("appliedStatus", { title: listing.title }));
      notify({
        kind: "success",
        title: t("applicationUpdated"),
        message: t("appliedMessage", { title: listing.title })
      });
      // Both, not just the one that happens to be open. markApplied is reached
      // from two dialogs — the "did you apply?" prompt (openedListing) and the
      // details dialog's own Mark applied button (detailsListing) — and it only
      // ever cleared the first. Confirming from the details dialog therefore
      // created the application and left the dialog sitting there, which reads
      // as the click not having worked even though it had.
      //
      // Applying is terminal for the inbox: the listing drains out of it. A
      // dialog left open on a listing that just left the list is incoherent
      // regardless of which one it was.
      setOpenedListing(null);
      setDetailsListing(null);
      onChanged?.();
    } catch (error) {
      // Every failure path dismisses too. Both the toast and the status alert
      // render outside the dialog, so keeping it open hides the very
      // explanation being offered — a free tenant was told the tracker is Pro
      // by a message they could not see, behind a dialog that never closed.
      setOpenedListing(null);
      setDetailsListing(null);
      if (isTrackerProError(error)) {
        notify({
          kind: "info",
          title: t("trackerProTitle"),
          message: t("trackerProBody")
        });
        setStatus(t("trackerProBody"));
        return;
      }
      void reportSupportEvent({
        type: "error",
        title: "Mark listing applied failed",
        message: errorDetail(error),
        severity: "medium",
        context: { jobId: listing.id, title: listing.title }
      });
      setStatus(t("genericError"));
    } finally {
      setBusyJobId(null);
    }
  }

  function updateListingStage(jobId: string, stage: ApplicationStage) {
    setStageOverrides((current) => ({ ...current, [jobId]: stage }));
    setDetailsListing((current) => (current?.id === jobId ? { ...current, stage } : current));
  }

  function isTrackerProError(error: unknown) {
    return error instanceof Error && error.message.toLowerCase().includes("application tracker");
  }

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-4 border-b border-border p-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 className="text-lg font-medium tracking-tight">{t("title")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("showingAutomatic", {
              shown: format.number(filteredListings.length),
              total: format.number(rows.length)
            })}
          </p>
          {/* The preference filter removing *some* listings was silent. Only
              the all-or-nothing case was named, in the empty state, so a run
              reporting "8 new listing(s) were added" could sit above "Showing
              3 of 3" — the count above the table agreeing with itself while
              five listings the tenant was told about had quietly gone. Both
              numbers come from the already-filtered list, so nothing on screen
              could ever reveal the gap. Say it whenever it happens. */}
          {hiddenByPreferences > 0 ? (
            <p className="mt-1 text-[13px] text-muted-foreground">
              {t("hiddenByPreferencesNote", { count: hiddenByPreferences })}{" "}
              <Link
                href="/workspace/job-preferences"
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                {t("widenFilters")}
              </Link>
            </p>
          ) : null}
          {/* Renaming the column is necessary but not sufficient: a percentage
              beside every listing still reads as "we assessed you". Say once,
              plainly, what these numbers are — and offer the thing that would
              make them mean what the user assumed. */}
          {!hasAnalyzedCv && rows.length > 0 ? (
            <p className="mt-1 text-[13px] text-muted-foreground">
              {t("noCvScoreNote")}{" "}
              <Link
                href="/workspace/resumes"
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                {t("addCvForRealFit")}
              </Link>
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <RewardedScrapeButton
            onUnlocked={startScraper}
            busy={isScraping}
            label={t("startScraper")}
            busyLabel={t("scraping")}
            className={cn(buttonVariants({ size: "sm" }), "disabled:opacity-60")}
          />
          <label className="relative">
            <span className="sr-only">{t("sortListings")}</span>
            <Select
              value={listingSort}
              onChange={(event) => setListingSort(event.target.value as ListingSort)}
              className="h-9 w-auto"
              aria-label={t("sortListings")}
            >
              <option value="compatibility_desc">{t("bestMatchFirst")}</option>
              <option value="compatibility_asc">{t("lowestMatchFirst")}</option>
              <option value="original">{t("originalOrder")}</option>
            </Select>
          </label>
          {filters.map((filter) => (
            <Button
              key={filter}
              type="button"
              size="sm"
              variant={activeFilter === filter ? "primary" : "outline"}
              onClick={() => setActiveFilter(filter)}
              aria-pressed={activeFilter === filter}
            >
              {filterLabel(filter, t, hasLifecycle)}
              <span className="font-mono text-[11.5px] tabular-nums opacity-80">
                {format.number(counts[filter])}
              </span>
            </Button>
          ))}
        </div>
      </div>

      {jobSearchProgress && isActiveRunStatus(jobSearchProgress.status) ? <JobSearchLoader progress={jobSearchProgress} /> : null}

      {/* Radix owns the focus trap, Escape and scroll lock that MotionDialog never had. */}
      <Dialog
        open={Boolean(openedListing)}
        onOpenChange={(open) => {
          if (!open) {
            setOpenedListing(null);
          }
        }}
      >
        {openedListing ? (
          <DialogContent closeLabel={t("closeApplicationQuestion")}>
            <span className="grid size-10 place-items-center rounded-xl border border-accent-border bg-accent text-accent-foreground">
              <CheckCircle2 className="size-5" aria-hidden="true" />
            </span>
            <DialogTitle className="mt-5">
              {t("didApply", { title: openedListing.title, company: openedListing.company })}
            </DialogTitle>
            <DialogDescription>{t("didApplyBody")}</DialogDescription>
            <div className="mt-6 grid gap-2 sm:grid-cols-2">
              <Button
                type="button"
                onClick={() => markApplied()}
                disabled={busyJobId === openedListing.id}
              >
                {busyJobId === openedListing.id ? t("updating") : t("yesApplied")}
              </Button>
              <Button type="button" variant="outline" onClick={() => setOpenedListing(null)}>
                {t("notYet")}
              </Button>
            </div>
          </DialogContent>
        ) : null}
      </Dialog>

      <Dialog
        open={Boolean(detailsListing)}
        onOpenChange={(open) => {
          if (!open) {
            setDetailsListing(null);
          }
        }}
      >
        {detailsListing ? (
          <DialogContent closeLabel={t("closeDetails")} className="max-h-[88vh] max-w-4xl overflow-y-auto">
            <DialogTitle>{detailsListing.title}</DialogTitle>
            <DialogDescription>
              {detailsListing.company} - {detailsListing.location}
            </DialogDescription>

            <div className="mt-5 grid gap-3 md:grid-cols-[9rem_1fr]">
              <div className="rounded-xl border border-border p-4">
                <p className="text-[13px] text-muted-foreground">{matchLabelLong}</p>
                <p className="mt-1 font-mono text-2xl tabular-nums">{detailsListing.matchScore}%</p>
                <Progress
                  className="mt-3"
                  value={detailsListing.matchScore}
                  label={matchLabelLong}
                />
              </div>
              <div className="rounded-xl border border-border p-4">
                <p className="text-[13px] text-muted-foreground">{t("quickSummary")}</p>
                <p className="mt-2 text-sm leading-relaxed">
                  {summarizeJobDescription(detailsListing.description, t("summaryUnavailable"))}
                </p>
                <p className="mt-2 text-[12.5px] text-muted-foreground">{t("summaryFootnote")}</p>
              </div>
            </div>

            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <DetailPill label={t("source")} value={detailsListing.source} />
              <DetailPill label={t("jobType")} value={employmentTypeLabel(detailsListing.employmentType, t)} />
              <DetailPill label={t("salary")} value={detailsListing.salary} />
              <DetailPill label={t("posted")} value={detailsListing.postedAt} />
              <DetailPill label={t("workMode")} value={detailsListing.remote ? t("remoteEligible") : t("onSiteHybrid")} />
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              <Button type="button" size="sm" onClick={() => openOriginalListing(detailsListing)}>
                <ExternalLink aria-hidden="true" />
                {t("openJobListing")}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => saveListing(detailsListing)}
                disabled={busyJobId === detailsListing.id}
              >
                <Bookmark aria-hidden="true" />
                {t("save")}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="subtle"
                onClick={() => markApplied(detailsListing)}
                disabled={busyJobId === detailsListing.id}
              >
                <CheckCircle2 aria-hidden="true" />
                {t("markApplied")}
              </Button>
            </div>
          </DialogContent>
        ) : null}
      </Dialog>

      {status ? (
        <Alert
          variant="info"
          className="m-5 mb-0"
          // Telling someone to widen their filters without a way to do it is
          // advice, not a fix. Derived from run state rather than held in its
          // own state, so it cannot drift out of sync with the message.
          action={
            jobSearchProgress?.status === "completed" &&
            jobSearchProgress.jobsFound === 0 &&
            jobSearchProgress.jobsFetched > 0 ? (
              <Button asChild size="sm" variant="outline">
                <Link href="/workspace/job-preferences">{t("widenFilters")}</Link>
              </Button>
            ) : undefined
          }
        >
          {status}
        </Alert>
      ) : null}

      <div className="divide-y divide-border lg:hidden">
        {visibleListings.map((listing) => (
          <m.article key={listing.id} layout className="p-4">
            <div className="flex items-start gap-3">
              <SaveButton
                listing={listing}
                busy={busyJobId === listing.id}
                onSave={() => saveListing(listing)}
                label={t("saveJobAria", { title: listing.title })}
              />
              <div className="min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => setDetailsListing(listing)}
                  className="text-left text-sm font-medium tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
                >
                  {listing.title}
                </button>
                <p className="mt-1 text-[13px] text-muted-foreground">{listing.company}</p>
                <p className="mt-1 text-[12.5px] text-muted-foreground">
                  {employmentTypeLabel(listing.employmentType, t)}
                </p>
              </div>
              <Badge size="sm" variant={stageVariant(listing.stage)} className="shrink-0">
                {stageLabel(listing.stage, t)}
              </Badge>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 text-[13px]">
              <div>
                <p className="text-muted-foreground">{t("location")}</p>
                <p className="mt-1 font-medium">{listing.location}</p>
                {listing.remote ? <p className="mt-1 text-muted-foreground">{t("remoteEligible")}</p> : null}
              </div>
              <div>
                <p className="text-muted-foreground">{t("source")}</p>
                <p className="mt-1 font-medium">{listing.source}</p>
              </div>
              <div>
                <p className="text-muted-foreground">{t("salary")}</p>
                <p className="mt-1 font-medium">{listing.salary}</p>
              </div>
              <div>
                <p className="text-muted-foreground">{t("posted")}</p>
                <p className="mt-1 font-medium">{listing.postedAt}</p>
              </div>
            </div>

            <div className="mt-4">
              <div className="flex items-center justify-between gap-3 text-[13px]">
                <span className="text-muted-foreground">{matchLabelLong}</span>
                <span className="font-mono tabular-nums">{listing.matchScore}%</span>
              </div>
              <Progress className="mt-2" value={listing.matchScore} label={matchLabelLong} />
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {visibleListingTags(listing.tags).map((tag) => (
                <Badge key={tag} size="sm" variant="neutral">
                  {tag}
                </Badge>
              ))}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setDetailsListing(listing)}>
                {t("viewDetails")}
              </Button>
              <Button type="button" size="sm" onClick={() => openOriginalListing(listing)}>
                {t("openJob")}
                <ArrowUpRight aria-hidden="true" />
              </Button>
            </div>
          </m.article>
        ))}
        {filteredListings.length === 0 ? (
          <ListingsEmptyState
            hiddenByPreferences={hiddenByPreferences}
            total={rows.length}
            isFiltered={activeFilter !== "all"}
            // With the lifecycle on, the main list empties as it is worked
            // through. That is the feature succeeding, and it must not share a
            // message with "the scraper found nothing".
            isInboxCleared={activeFilter === "all" && hasLifecycle && rows.length > 0}
            onShowSaved={() => setActiveFilter("saved")}
            onShowAll={() => setActiveFilter("all")}
          />
        ) : null}
      </div>

      <div className="hidden lg:block">
        <TableWrapper className="rounded-none border-0 shadow-none">
          <Table className="min-w-[980px]">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>{t("role")}</TableHead>
                <TableHead>{t("location")}</TableHead>
                <TableHead>{t("source")}</TableHead>
                <TableHead>{t("salary")}</TableHead>
                <TableHead>
                  <button
                    type="button"
                    onClick={() =>
                      setListingSort((current) =>
                        current === "compatibility_desc" ? "compatibility_asc" : "compatibility_desc"
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
                    aria-label={listingSort === "compatibility_desc" ? t("sortLowToHigh") : t("sortHighToLow")}
                  >
                    {matchLabel}
                    {listingSort === "compatibility_desc" ? (
                      <ArrowDown className="size-3.5 text-primary" aria-hidden="true" />
                    ) : listingSort === "compatibility_asc" ? (
                      <ArrowUp className="size-3.5 text-primary" aria-hidden="true" />
                    ) : (
                      <ArrowUpDown className="size-3.5" aria-hidden="true" />
                    )}
                  </button>
                </TableHead>
                <TableHead>{t("stage")}</TableHead>
                <TableHead>{t("posted")}</TableHead>
                <TableHead className="text-right">{t("actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibleListings.map((listing) => (
                <TableRow key={listing.id}>
                  <TableCell>
                    <div className="flex items-start gap-3">
                      <SaveButton
                        listing={listing}
                        busy={busyJobId === listing.id}
                        onSave={() => saveListing(listing)}
                        label={t("saveJobAria", { title: listing.title })}
                      />
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => setDetailsListing(listing)}
                          className="text-left font-medium tracking-tight transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
                        >
                          {listing.title}
                        </button>
                        <p className="mt-1 text-[12.5px] text-muted-foreground">{listing.company}</p>
                        <p className="mt-1 text-[12.5px] text-muted-foreground">
                          {employmentTypeLabel(listing.employmentType, t)}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {visibleListingTags(listing.tags).map((tag) => (
                            <Badge key={tag} size="sm" variant="neutral">
                              {tag}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    <span className="flex items-center gap-1.5">
                      <MapPin className="size-3.5" aria-hidden="true" />
                      {listing.location}
                    </span>
                    {listing.remote ? (
                      <p className="mt-1 text-[12.5px]">{t("remoteEligible")}</p>
                    ) : null}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{listing.source}</TableCell>
                  <TableCell className="font-medium">{listing.salary}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Progress
                        className="w-20"
                        value={listing.matchScore}
                        label={matchLabelLong}
                      />
                      <Badge
                        size="sm"
                        variant={listing.matchScore >= 85 ? "success" : "neutral"}
                        className="font-mono"
                      >
                        {listing.matchScore}%
                      </Badge>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge size="sm" variant={stageVariant(listing.stage)}>
                      {stageLabel(listing.stage, t)}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{listing.postedAt}</TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        className="size-8 rounded-xl"
                        onClick={() => openOriginalListing(listing)}
                        aria-label={t("openJobAria", { title: listing.title })}
                      >
                        <ArrowUpRight aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        className="size-8 rounded-xl"
                        onClick={() => setDetailsListing(listing)}
                        aria-label={t("moreActionsAria", { title: listing.title })}
                      >
                        <MoreHorizontal aria-hidden="true" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableWrapper>
        {filteredListings.length === 0 ? (
          <ListingsEmptyState
            hiddenByPreferences={hiddenByPreferences}
            total={rows.length}
            isFiltered={activeFilter !== "all"}
            // With the lifecycle on, the main list empties as it is worked
            // through. That is the feature succeeding, and it must not share a
            // message with "the scraper found nothing".
            isInboxCleared={activeFilter === "all" && hasLifecycle && rows.length > 0}
            onShowSaved={() => setActiveFilter("saved")}
            onShowAll={() => setActiveFilter("all")}
          />
        ) : null}
      </div>

      {hasWithheldListings ? (
        <div className="flex flex-col gap-3 border-t border-border bg-primary/5 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium tracking-tight">
              {t("withheldTitle", { shown: format.number(rows.length), total: format.number(totalMatched) })}
            </p>
            <p className="mt-1 text-[13px] text-muted-foreground">{t("withheldBody")}</p>
          </div>
          <Button type="button" size="sm" onClick={() => setIsUpgradeOpen(true)} className="shrink-0">
            <Crown aria-hidden="true" />
            {t("showWithheld", { count: format.number(withheldCount) })}
          </Button>
        </div>
      ) : null}

      <Dialog open={isUpgradeOpen} onOpenChange={setIsUpgradeOpen}>
        {isUpgradeOpen ? (
          <DialogContent closeLabel={t("closeUpgrade")}>
            <DialogTitle>{t("upgradeTitle", { count: format.number(withheldCount) })}</DialogTitle>
            <DialogDescription>{t("upgradeBody")}</DialogDescription>
            <ul className="mt-4 grid gap-2 text-sm">
              {["upgradePointListings", "upgradePointTracker", "upgradePointMonitoring"].map((key) => (
                <li key={key} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                  <span>{t(key)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-5 flex flex-wrap gap-2">
              <Button asChild size="sm">
                <Link href="/workspace/settings">{t("upgradeCta")}</Link>
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => setIsUpgradeOpen(false)}>
                {t("upgradeDismiss")}
              </Button>
            </div>
          </DialogContent>
        ) : null}
      </Dialog>

      <ListingsPager
        page={currentPage}
        pageCount={pageCount}
        rangeStart={pageStart + 1}
        rangeEnd={pageStart + visibleListings.length}
        total={filteredListings.length}
        onChange={setPage}
      />
    </Card>
  );
}

/**
 * Two hundred listings as one continuous table is a wall, not a queue. Ten at a
 * time gives the reader a position they can hold onto.
 *
 * Renders nothing on a single page rather than showing a disabled "1 of 1",
 * which is chrome that never does anything — and every free tenant would see
 * it on every load, since ten listings is exactly one page.
 */
function ListingsPager({
  page,
  pageCount,
  rangeStart,
  rangeEnd,
  total,
  onChange
}: {
  page: number;
  pageCount: number;
  rangeStart: number;
  rangeEnd: number;
  total: number;
  onChange: (page: number) => void;
}) {
  const t = useTranslations("Listings");
  const format = useFormatter();

  if (pageCount <= 1) {
    return null;
  }

  return (
    <nav
      aria-label={t("pagination")}
      className="flex flex-col gap-3 border-t border-border p-5 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="text-[13px] text-muted-foreground" aria-live="polite">
        {t("pageRange", {
          from: format.number(rangeStart),
          to: format.number(rangeEnd),
          total: format.number(total)
        })}
      </p>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => onChange(page - 1)}
          disabled={page <= 1}
          aria-label={t("previousPage")}
        >
          <ArrowLeft aria-hidden="true" />
          {t("previous")}
        </Button>
        <span className="px-1 font-mono text-[13px] tabular-nums text-muted-foreground">
          {t("pageOf", { page: format.number(page), pageCount: format.number(pageCount) })}
        </span>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => onChange(page + 1)}
          disabled={page >= pageCount}
          aria-label={t("nextPage")}
        >
          {t("next")}
          <ArrowRight aria-hidden="true" />
        </Button>
      </div>
    </nav>
  );
}

/**
 * The main list holds only what has not been acted on yet — but only where the
 * lifecycle applies. Without this gate a free tenant would watch listings
 * disappear with no Application Tracker to find them in.
 */
function matchesMainList(listing: JobListing, hasLifecycle: boolean) {
  return !hasLifecycle || !actionedStages.includes(listing.stage);
}

/** The save control repeats in the mobile card and the table row. */
function SaveButton({
  listing,
  busy,
  onSave,
  label
}: {
  listing: JobListing;
  busy: boolean;
  onSave: () => void;
  label: string;
}) {
  return (
    <Button
      type="button"
      size="icon"
      variant={listing.stage === "saved" ? "primary" : "outline"}
      className="mt-0.5 size-8 shrink-0 rounded-xl"
      onClick={onSave}
      disabled={busy}
      aria-pressed={listing.stage === "saved"}
      aria-label={label}
    >
      <Bookmark aria-hidden="true" />
    </Button>
  );
}

/**
 * A finished run that saved nothing is the product's most misread state: the
 * sources answered, the relevance filter discarded everything, and "0 new
 * listing(s) were added" reads as a broken scraper. Naming the sites checked
 * and pointing at the filters says which of the two actually happened.
 */
function runCompletionMessage(
  t: ReturnType<typeof useTranslations<"Listings">>,
  run: {
    status: JobSearchRunStatus;
    jobs_found: number;
    jobs_fetched?: number;
    coverage_count: number;
  }
) {
  if (run.status !== "completed") {
    return t("scrapeFinishedWithIssues", { discovered: run.jobs_found });
  }
  if (run.jobs_found === 0) {
    // The distinction the user could never see: sources that returned nothing
    // versus sources that returned plenty and had it all filtered away. Both
    // used to read as "0 added", which looks like a broken scraper.
    const fetched = run.jobs_fetched ?? 0;
    if (fetched > 0) {
      return t("scrapeFinishedAllFiltered", {
        sources: run.coverage_count,
        fetched
      });
    }
    return t("scrapeFinishedNoMatches", { sources: run.coverage_count });
  }
  return t("scrapeFinished", { discovered: run.jobs_found });
}

function ListingsEmptyState({
  total,
  isFiltered,
  isInboxCleared,
  hiddenByPreferences,
  onShowAll,
  onShowSaved
}: {
  total: number;
  isFiltered: boolean;
  isInboxCleared: boolean;
  hiddenByPreferences: number;
  onShowAll: () => void;
  onShowSaved: () => void;
}) {
  const t = useTranslations("Listings");

  // Checked before the causes below because it is not a failure at all. The
  // listings are not missing — they are in Saved and Applied, which is what a
  // draining inbox is meant to do.
  if (isInboxCleared) {
    return (
      <EmptyState
        className="border-0 shadow-none"
        icon={CheckCircle2}
        title={t("inboxClearedTitle")}
        description={t("inboxClearedBody", { count: total })}
        action={
          <Button size="sm" variant="outline" onClick={onShowSaved}>
            {t("viewSaved")}
          </Button>
        }
      />
    );
  }

  // The third cause, and the one that has been mistaken for a broken scraper:
  // the API returned listings and `isRelevantToPreferences` removed all of
  // them. On screen that was indistinguishable from "nothing was found", under
  // a run banner reporting a count. Name it.
  if (total === 0 && hiddenByPreferences > 0) {
    return (
      <EmptyState
        className="border-0 shadow-none"
        icon={Filter}
        title={t("hiddenByPreferencesTitle")}
        description={t("hiddenByPreferencesBody", { count: hiddenByPreferences })}
        action={
          <Button size="sm" variant="outline" asChild>
            <Link href="/workspace/job-preferences">{t("widenFilters")}</Link>
          </Button>
        }
      />
    );
  }

  // An empty result has two very different causes, and showing one message for
  // both is why a working filter read as a broken product.
  if (isFiltered && total > 0) {
    return (
      <EmptyState
        className="border-0 shadow-none"
        icon={Filter}
        title={t("noFilterMatchesTitle")}
        description={t("noFilterMatchesBody", { count: total })}
        action={
          <Button size="sm" variant="outline" onClick={onShowAll}>
            {t("showAll")}
          </Button>
        }
      />
    );
  }

  return (
    <EmptyState
      className="border-0 shadow-none"
      icon={Inbox}
      title={t("emptyTitle")}
      description={t("emptyBody")}
    />
  );
}

function JobSearchLoader({ progress }: { progress: JobSearchProgress }) {
  const t = useTranslations("Listings");
  return (
    <div className="border-b border-border bg-primary/5 p-5">
      <div className="grid gap-4 lg:grid-cols-[auto_1fr_auto] lg:items-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
          <LoaderCircle className="h-7 w-7 animate-spin" aria-hidden="true" />
        </div>
        <div>
          <p className="text-sm font-semibold">{t("searchingJobSites")}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("matchingPreferences")} {t("progressiveResults")}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card px-4 py-3 text-sm">
          <p className="font-semibold">{progress.jobsFound}</p>
          <p className="mt-1 text-xs text-muted-foreground">{t("foundSoFar")}</p>
          <p className="mt-1 text-xs text-muted-foreground">{t("coverageChecked", { count: progress.coverageCount })}</p>
        </div>
      </div>
    </div>
  );
}

function DetailPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 font-semibold text-foreground">{value}</p>
    </div>
  );
}

function stageVariant(stage: JobListingStage) {
  if (stage === "saved") {
    return "accent" as const;
  }
  if (stage === "applied" || stage === "interview" || stage === "offer") {
    return "success" as const;
  }
  return "neutral" as const;
}

function isActiveRunStatus(status: JobSearchRunStatus) {
  return status === "queued" || status === "running";
}

function filterLabel(
  filter: FilterStage,
  t: ReturnType<typeof useTranslations<"Listings">>,
  hasLifecycle: boolean
) {
  const labels: Record<FilterStage, string> = {
    // "All" stops being true once acting on a listing removes it: the tab holds
    // what is left to do, so it is named for that.
    all: hasLifecycle ? t("inbox") : t("all"),
    saved: t("saved"),
    applied: t("applied"),
    interview: t("interview")
  };
  return labels[filter];
}

function stageLabel(
  stage: JobListingStage,
  t: ReturnType<typeof useTranslations<"Listings">>
) {
  const labels: Record<JobListingStage, string> = {
    new: t("new"),
    saved: t("saved"),
    applied: t("applied"),
    interview: t("interview"),
    offer: t("offer")
  };
  return labels[stage];
}

function employmentTypeLabel(
  employmentType: string,
  t: ReturnType<typeof useTranslations<"Listings">>
) {
  const supported: Record<string, string> = {
    apprenticeship: t("employmentTypes.apprenticeship"),
    internship: t("employmentTypes.internship"),
    freelance: t("employmentTypes.freelance"),
    fixed_term: t("employmentTypes.fixedTerm"),
    temporary: t("employmentTypes.temporary"),
    permanent: t("employmentTypes.permanent"),
    part_time: t("employmentTypes.partTime"),
    full_time: t("employmentTypes.fullTime"),
    contract: t("employmentTypes.contract"),
    volunteer: t("employmentTypes.volunteer"),
    unspecified: t("employmentTypes.unspecified")
  };
  return supported[employmentType] ?? t("employmentTypes.unspecified");
}

function summarizeJobDescription(description: string, fallback: string) {
  const cleaned = description
    .replace(/<br\s*\/?>/gi, ". ")
    .replace(/<\/?(?:p|li|ul|ol|div|section|h[1-6])[^>]*>/gi, ". ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#(?:39|x27);/gi, "'")
    .replace(/[\p{Extended_Pictographic}\uFE0F]/gu, " ")
    .replace(/[•●▪◦◆■►→]+/g, ". ")
    .replace(/\s+/g, " ")
    .replace(/\s+\./g, ".")
    .trim();

  if (!cleaned) {
    return fallback;
  }

  const overview = cleaned
    .split(/\b(?:requirements?|qualifications?|what you(?:'ll| will) do|responsibilities|bonus points?|you should(?:n't| not) apply|benefits?|missions?|profil recherch[ée]|comp[ée]tences?|pr[ée]requis|avantages?)\b\s*:?\s*/i)[0]
    .trim();
  const source = overview.length >= 90 ? overview : cleaned;
  const sentences = source.match(/[^.!?]+[.!?]+|[^.!?]+$/g) ?? [source];
  const summary = sentences
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length >= 24)
    .slice(0, 3)
    .join(" ");

  return truncateAtWord(summary || source, 420);
}

function truncateAtWord(value: string, maximumLength: number) {
  if (value.length <= maximumLength) {
    return value;
  }
  const shortened = value.slice(0, maximumLength + 1);
  const lastSpace = shortened.lastIndexOf(" ");
  return `${shortened.slice(0, lastSpace > maximumLength * 0.7 ? lastSpace : maximumLength).trim()}...`;
}

function visibleListingTags(tags: string[]) {
  const hiddenValues = new Set([
    "api",
    "ats",
    "job-search",
    "public-ats",
    "public-careers",
    "catalog-managed",
    "company-careers",
    "direct-job-links",
    "official-api",
    "partner-api",
    "public-api",
    "aggregator",
    "remote-allowed"
  ]);
  return tags
    .filter((tag) => {
      const normalized = tag.trim().toLowerCase();
      return (
        normalized &&
        !hiddenValues.has(normalized) &&
        !/^(?:adapter|connector|country|city|region|keyword|employment-type):/.test(normalized)
      );
    })
    .slice(0, 4);
}
