"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, ArrowUpRight, Bookmark, CheckCircle2, ExternalLink, LoaderCircle, MapPin, MoreHorizontal, X } from "lucide-react";
import { m } from "motion/react";
import { useFormatter, useTranslations } from "next-intl";

import { RewardedScrapeButton } from "@/components/rewarded-scrape-button";
import { MotionDialog, MotionProgress } from "@/components/motion-primitives";
import { createApplication, createBookmark, createScrapeRunsBatch, getJobSearchRunListings, type JobSearchRunStatus } from "@/lib/client-api";
import { useAppFeedback } from "@/components/app-feedback";
import type { ApplicationStage, JobListing, JobListingStage, JobSource } from "@/lib/api";
import { customerSafeErrorMessage, errorDetail, reportSupportEvent } from "@/lib/support";

type ListingsTableProps = {
  listings: JobListing[];
  sources: JobSource[];
  activeRunId?: string | null;
  onChanged?: () => void | Promise<void>;
};

type ScrapeProgress = {
  total: number;
  completed: number;
  discovered: number;
};

type JobSearchProgress = {
  status: JobSearchRunStatus;
  jobsFound: number;
  currentSource?: string | null;
  selectedSources: string[];
};

type FilterStage = "all" | "saved" | "applied" | "interview";
type ListingSort = "compatibility_desc" | "compatibility_asc" | "original";

const filters: FilterStage[] = ["all", "saved", "applied", "interview"];

export function ListingsTable({ listings, sources, activeRunId, onChanged }: ListingsTableProps) {
  const t = useTranslations("Listings");
  const format = useFormatter();
  const { notify } = useAppFeedback();
  const [stageOverrides, setStageOverrides] = useState<Record<string, ApplicationStage>>({});
  const [activeFilter, setActiveFilter] = useState<FilterStage>("all");
  const [listingSort, setListingSort] = useState<ListingSort>("compatibility_desc");
  const [openedListing, setOpenedListing] = useState<JobListing | null>(null);
  const [detailsListing, setDetailsListing] = useState<JobListing | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busyJobId, setBusyJobId] = useState<string | null>(null);
  const [isScraping, setIsScraping] = useState(false);
  const [scrapeProgress, setScrapeProgress] = useState<ScrapeProgress>({ total: 0, completed: 0, discovered: 0 });
  const [jobSearchProgress, setJobSearchProgress] = useState<JobSearchProgress | null>(null);

  useEffect(() => {
    if (!activeRunId) {
      return;
    }

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    async function pollRun() {
      try {
        const run = await getJobSearchRunListings(activeRunId as string);
        if (cancelled) {
          return;
        }
        setJobSearchProgress({
          status: run.status,
          jobsFound: run.jobs_found,
          currentSource: run.current_source,
          selectedSources: run.selected_sources
        });
        await onChanged?.();
        if (run.status === "running" || run.status === "queued") {
          timer = setTimeout(pollRun, 1800);
        } else {
          window.localStorage.removeItem("jobscraper.activeJobSearchRunId");
        }
      } catch (error) {
        if (!cancelled) {
          void reportSupportEvent({
            type: "error",
            title: "Job search progress polling failed",
            message: errorDetail(error),
            severity: "medium",
            context: { runId: activeRunId }
          });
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
  }, [activeRunId, onChanged]);

  const rows = useMemo(
    () => listings.map((listing) => ({ ...listing, stage: stageOverrides[listing.id] ?? listing.stage })),
    [listings, stageOverrides]
  );

  const filteredListings = useMemo(
    () => {
      const filtered = rows.filter((listing) => activeFilter === "all" || listing.stage === activeFilter);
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
    [activeFilter, listingSort, rows]
  );

  const counts = useMemo(
    () => ({
      all: rows.length,
      saved: rows.filter((listing) => listing.stage === "saved").length,
      applied: rows.filter((listing) => listing.stage === "applied").length,
      interview: rows.filter((listing) => listing.stage === "interview").length
    }),
    [rows]
  );
  const activeSources = useMemo(() => sources.filter((source) => source.enabled), [sources]);

  async function startScraper(rewardedAdCredit: string | null) {
    if (!activeSources.length) {
      setStatus(t("chooseSourcesFirst"));
      return;
    }

    setIsScraping(true);
    setStatus(null);
    setScrapeProgress({ total: activeSources.length, completed: 0, discovered: 0 });
    let discovered = 0;
    let failed = 0;

    try {
      const runs = await createScrapeRunsBatch({
        source_ids: activeSources.map((source) => source.id),
        limit: 25,
        rewarded_ad_credit: rewardedAdCredit
      });
      runs.forEach((run) => {
        if (run.status === "succeeded") {
          discovered += run.jobs_discovered;
        } else {
          failed += 1;
          const source = activeSources.find((item) => item.id === run.source_id);
          void reportSupportEvent({
            type: "error",
            title: "Listing page scrape failed",
            message: run.error ?? "Scrape failed.",
            severity: "medium",
            context: { sourceId: run.source_id, sourceName: source?.name }
          });
        }
      });
      setScrapeProgress({
        total: activeSources.length,
        completed: activeSources.length,
        discovered
      });
      await onChanged?.();
      setStatus(
        failed
          ? t("scrapeFinishedErrors", { failed, discovered })
          : t("scrapeFinished", { discovered })
      );
    } catch (error) {
      void reportSupportEvent({
        type: "error",
        title: "Listing page scrape request failed",
        message: errorDetail(error),
        severity: "medium",
        context: { sourceIds: activeSources.map((source) => source.id) }
      });
      setStatus(customerSafeErrorMessage);
      notify({
        kind: "error",
        title: t("scrapeCouldNotStart"),
        message: customerSafeErrorMessage
      });
    } finally {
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
    setBusyJobId(listing.id);
    setStatus(null);
    try {
      await Promise.all([
        createBookmark({ job_id: listing.id, notes: "Saved from the listing inbox." }),
        createApplication({
          job_id: listing.id,
          stage: "wishlist",
          notes: "Saved from the listing inbox."
        })
      ]);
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
      setStatus(customerSafeErrorMessage);
      notify({
        kind: "error",
        title: t("jobNotSaved"),
        message: customerSafeErrorMessage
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
      setOpenedListing(null);
      onChanged?.();
    } catch (error) {
      void reportSupportEvent({
        type: "error",
        title: "Mark listing applied failed",
        message: errorDetail(error),
        severity: "medium",
        context: { jobId: listing.id, title: listing.title }
      });
      setStatus(customerSafeErrorMessage);
    } finally {
      setBusyJobId(null);
    }
  }

  function updateListingStage(jobId: string, stage: ApplicationStage) {
    setStageOverrides((current) => ({ ...current, [jobId]: stage }));
    setDetailsListing((current) => (current?.id === jobId ? { ...current, stage } : current));
  }

  return (
    <section className="overflow-hidden rounded-lg border border-border bg-card shadow-soft">
      <div className="flex flex-col gap-3 border-b border-border p-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{t("eyebrow")}</p>
          <h2 className="mt-1 text-lg font-semibold tracking-normal">{t("title")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("showing", {
              shown: format.number(filteredListings.length),
              total: format.number(rows.length),
              sources: format.number(activeSources.length)
            })}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <RewardedScrapeButton
            onUnlocked={startScraper}
            disabled={activeSources.length === 0}
            busy={isScraping}
            label={t("startScraper")}
            busyLabel={t("scraping")}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground transition disabled:opacity-60"
          />
          <label className="relative">
            <span className="sr-only">{t("sortListings")}</span>
            <ArrowUpDown className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <select
              value={listingSort}
              onChange={(event) => setListingSort(event.target.value as ListingSort)}
              className="h-9 rounded-lg border border-border bg-background pl-9 pr-8 text-sm font-medium text-foreground outline-none focus:border-primary"
              aria-label={t("sortListings")}
            >
              <option value="compatibility_desc">{t("bestMatchFirst")}</option>
              <option value="compatibility_asc">{t("lowestMatchFirst")}</option>
              <option value="original">{t("originalOrder")}</option>
            </select>
          </label>
          {filters.map((filter) => (
            <button
              key={filter}
              type="button"
              onClick={() => setActiveFilter(filter)}
              className={`h-9 rounded-lg border px-3 text-sm font-medium transition ${
                activeFilter === filter
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {filterLabel(filter, t)} <span className="tabular-nums">{format.number(counts[filter])}</span>
            </button>
          ))}
        </div>
      </div>

      {jobSearchProgress && isActiveRunStatus(jobSearchProgress.status) ? <JobSearchLoader progress={jobSearchProgress} /> : null}
      {isScraping ? <ScrapeLoader progress={scrapeProgress} sources={activeSources.map((source) => source.name)} /> : null}

      <MotionDialog
        open={Boolean(openedListing)}
        labelledBy="application-check-title"
        panelClassName="w-full max-w-md rounded-lg border border-border bg-card p-5 shadow-soft sm:p-6"
        backdropClassName="z-[70]"
      >
        {openedListing ? (
          <>
            <div className="flex items-start justify-between gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <button
                type="button"
                onClick={() => setOpenedListing(null)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border text-muted-foreground transition hover:bg-muted hover:text-foreground"
                aria-label="Close application question"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <h2 id="application-check-title" className="mt-5 text-xl font-semibold tracking-normal">
              {t("didApply", { title: openedListing.title, company: openedListing.company })}
            </h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              {t("didApplyBody")}
            </p>
            <div className="mt-6 grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => markApplied()}
                disabled={busyJobId === openedListing.id}
                className="h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
              >
                {busyJobId === openedListing.id ? t("updating") : t("yesApplied")}
              </button>
              <button
                type="button"
                onClick={() => setOpenedListing(null)}
                className="h-11 rounded-lg border border-border bg-background px-4 text-sm font-semibold transition hover:bg-muted"
              >
                {t("notYet")}
              </button>
            </div>
          </>
        ) : null}
      </MotionDialog>

      <MotionDialog
        open={Boolean(detailsListing)}
        panelClassName="max-h-[88vh] w-full max-w-4xl overflow-y-auto rounded-lg border border-border bg-card p-5 shadow-soft"
      >
        {detailsListing ? (
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold">{detailsListing.title}</p>
              <p className="mt-1 text-sm text-muted-foreground">{detailsListing.company} / {detailsListing.location}</p>
              <div className="mt-3 grid gap-3 md:grid-cols-[120px_1fr]">
                <div className="rounded-lg border border-border bg-card p-3">
                  <p className="text-xs text-muted-foreground">{t("cvCompatibility")}</p>
                  <p className="mt-1 text-2xl font-semibold text-primary">{detailsListing.matchScore}%</p>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                    <MotionProgress className="h-full rounded-full bg-primary" value={detailsListing.matchScore} />
                  </div>
                </div>
                <div className="rounded-lg border border-border bg-card p-3">
                  <p className="text-xs text-muted-foreground">{t("quickSummary")}</p>
                  <p className="mt-2 text-sm leading-6 text-foreground">
                    {summarizeJobDescription(detailsListing.description)}
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {t("summaryFootnote")}
                  </p>
                </div>
              </div>
              <div className="mt-3 grid gap-2 text-sm text-muted-foreground sm:grid-cols-2 lg:grid-cols-4">
                <DetailPill label={t("source")} value={detailsListing.source} />
                <DetailPill label={t("salary")} value={detailsListing.salary} />
                <DetailPill label={t("posted")} value={detailsListing.postedAt} />
                <DetailPill label={t("workMode")} value={detailsListing.remote ? t("remoteEligible") : t("onSiteHybrid")} />
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => openOriginalListing(detailsListing)}
                  className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground"
                >
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  {t("openJobListing")}
                </button>
                <button
                  type="button"
                  onClick={() => saveListing(detailsListing)}
                  disabled={busyJobId === detailsListing.id}
                  className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-semibold transition hover:bg-muted disabled:opacity-60"
                >
                  <Bookmark className="h-4 w-4" aria-hidden="true" />
                  {t("save")}
                </button>
                <button
                  type="button"
                  onClick={() => markApplied(detailsListing)}
                  disabled={busyJobId === detailsListing.id}
                  className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground disabled:opacity-60"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  {t("markApplied")}
                </button>
                <button
                  type="button"
                  onClick={() => setDetailsListing(null)}
                  className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-semibold transition hover:bg-muted"
                >
                  {t("close")}
                </button>
              </div>
            </div>
            <button type="button" onClick={() => setDetailsListing(null)} className="h-8 w-8 shrink-0 rounded-lg border border-border" aria-label="Close details">
              <X className="mx-auto h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </MotionDialog>

      {status ? <p className="border-b border-border p-4 text-sm text-muted-foreground">{status}</p> : null}

      <div className="divide-y divide-border lg:hidden">
        {filteredListings.map((listing) => (
          <m.article key={listing.id} layout className="p-4">
            <div className="flex items-start gap-3">
              <button
                type="button"
                onClick={() => saveListing(listing)}
                disabled={busyJobId === listing.id}
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition disabled:opacity-60 ${
                  listing.stage === "saved"
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border text-muted-foreground"
                }`}
                aria-label={`Save ${listing.title}`}
              >
                <Bookmark className="h-4 w-4" aria-hidden="true" />
              </button>
              <div className="min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => setDetailsListing(listing)}
                  className="text-left text-sm font-semibold text-card-foreground"
                >
                  {listing.title}
                </button>
                <p className="mt-1 text-xs text-muted-foreground">{listing.company}</p>
              </div>
              <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${stageClass(listing.stage)}`}>
                {stageLabel(listing.stage, t)}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
              <div>
                <p className="text-muted-foreground">{t("location")}</p>
                <p className="mt-1 font-medium text-foreground">{listing.location}</p>
                {listing.remote ? <p className="mt-1 text-primary">{t("remoteEligible")}</p> : null}
              </div>
              <div>
                <p className="text-muted-foreground">{t("source")}</p>
                <p className="mt-1 font-medium text-foreground">{listing.source}</p>
              </div>
              <div>
                <p className="text-muted-foreground">{t("salary")}</p>
                <p className="mt-1 font-medium text-foreground">{listing.salary}</p>
              </div>
              <div>
                <p className="text-muted-foreground">{t("posted")}</p>
                <p className="mt-1 font-medium text-foreground">{listing.postedAt}</p>
              </div>
            </div>

            <div className="mt-4">
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="text-muted-foreground">{t("cvCompatibility")}</span>
                <span className="font-semibold">{listing.matchScore}%</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary" style={{ width: `${listing.matchScore}%` }} />
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {listing.tags.slice(0, 4).map((tag) => (
                <span key={tag} className="rounded-full bg-muted px-2 py-1 text-[11px] font-medium text-muted-foreground">
                  {tag}
                </span>
              ))}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDetailsListing(listing)}
                className="h-9 rounded-lg border border-border bg-background text-sm font-semibold"
              >
                {t("viewDetails")}
              </button>
              <button
                type="button"
                onClick={() => openOriginalListing(listing)}
                className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-primary text-sm font-semibold text-primary-foreground"
              >
                {t("openJob")}
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </m.article>
        ))}
        {filteredListings.length === 0 ? (
          <p className="p-5 text-sm text-muted-foreground">{t("noFilterMatches")}</p>
        ) : null}
      </div>

      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full min-w-[980px] border-collapse text-left text-sm">
          <thead className="bg-muted/50 text-xs uppercase tracking-[0.14em] text-muted-foreground">
            <tr>
              <th className="px-5 py-3 font-semibold">{t("role")}</th>
              <th className="px-5 py-3 font-semibold">{t("location")}</th>
              <th className="px-5 py-3 font-semibold">{t("source")}</th>
              <th className="px-5 py-3 font-semibold">{t("salary")}</th>
              <th className="px-5 py-3 font-semibold">
                <button
                  type="button"
                  onClick={() =>
                    setListingSort((current) =>
                      current === "compatibility_desc" ? "compatibility_asc" : "compatibility_desc"
                    )
                  }
                  className="inline-flex items-center gap-1.5 transition hover:text-foreground"
                  aria-label={listingSort === "compatibility_desc" ? t("sortLowToHigh") : t("sortHighToLow")}
                >
                  {t("cvFit")}
                  {listingSort === "compatibility_desc" ? (
                    <ArrowDown className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  ) : listingSort === "compatibility_asc" ? (
                    <ArrowUp className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  ) : (
                    <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
              </th>
              <th className="px-5 py-3 font-semibold">{t("stage")}</th>
              <th className="px-5 py-3 font-semibold">{t("posted")}</th>
              <th className="px-5 py-3 text-right font-semibold">{t("actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filteredListings.map((listing) => (
              <m.tr key={listing.id} layout className="transition hover:bg-muted/30">
                <td className="px-5 py-4">
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => saveListing(listing)}
                      disabled={busyJobId === listing.id}
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition disabled:opacity-60 ${
                        listing.stage === "saved"
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border text-muted-foreground hover:bg-muted hover:text-foreground"
                      }`}
                      aria-label={t("saveJobAria", { title: listing.title })}
                    >
                      <Bookmark className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => setDetailsListing(listing)}
                        className="text-left font-semibold text-card-foreground transition hover:text-primary"
                      >
                        {listing.title}
                      </button>
                      <p className="mt-1 text-xs text-muted-foreground">{listing.company}</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {listing.tags.slice(0, 4).map((tag) => (
                          <span key={tag} className="rounded-full bg-muted px-2 py-1 text-[11px] font-medium text-muted-foreground">
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </td>
                <td className="px-5 py-4 text-muted-foreground">
                  <div className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    {listing.location}
                  </div>
                  {listing.remote ? <p className="mt-1 text-xs text-primary">{t("remoteEligible")}</p> : null}
                </td>
                <td className="px-5 py-4 text-muted-foreground">{listing.source}</td>
                <td className="px-5 py-4 font-medium">{listing.salary}</td>
                <td className="px-5 py-4">
                  <div className="flex items-center gap-2">
                    <div className="h-2 w-20 overflow-hidden rounded-full bg-muted">
                      <MotionProgress className="h-full rounded-full bg-primary" value={listing.matchScore} />
                    </div>
                    <span className="text-xs font-semibold">{listing.matchScore}%</span>
                  </div>
                </td>
                <td className="px-5 py-4">
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${stageClass(listing.stage)}`}>
                    {stageLabel(listing.stage, t)}
                  </span>
                </td>
                <td className="px-5 py-4 text-muted-foreground">{listing.postedAt}</td>
                <td className="px-5 py-4">
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => openOriginalListing(listing)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-border text-muted-foreground transition hover:bg-muted hover:text-foreground"
                      aria-label={t("openJobAria", { title: listing.title })}
                    >
                      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDetailsListing(listing)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-border text-muted-foreground transition hover:bg-muted hover:text-foreground"
                      aria-label={t("moreActionsAria", { title: listing.title })}
                    >
                      <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </td>
              </m.tr>
            ))}
          </tbody>
        </table>
        {filteredListings.length === 0 ? (
          <p className="p-5 text-sm text-muted-foreground">{t("noFilterMatches")}</p>
        ) : null}
      </div>
    </section>
  );
}

function ScrapeLoader({ progress, sources }: { progress: ScrapeProgress; sources: string[] }) {
  const t = useTranslations("Listings");
  const percent = progress.total ? Math.round((progress.completed / progress.total) * 100) : 0;

  return (
    <div className="border-b border-border bg-primary/5 p-5">
      <div className="grid gap-4 lg:grid-cols-[auto_1fr_auto] lg:items-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
          <LoaderCircle className="h-7 w-7 animate-spin" aria-hidden="true" />
        </div>
        <div>
          <p className="text-sm font-semibold">{t("scrapingSavedSources")}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("runningSources", { count: progress.total })}
          </p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
            <MotionProgress className="h-full rounded-full bg-primary" value={percent} />
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {sources.slice(0, 6).map((source) => (
              <span key={source} className="rounded-full bg-background px-2.5 py-1 text-xs font-semibold text-muted-foreground">
                {source}
              </span>
            ))}
          </div>
        </div>
        <div className="rounded-lg border border-border bg-card px-4 py-3 text-sm">
          <p className="font-semibold">{progress.completed}/{progress.total}</p>
          <p className="mt-1 text-xs text-muted-foreground">{t("newFound", { count: progress.discovered })}</p>
        </div>
      </div>
    </div>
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
          <p className="text-sm font-semibold">{t("scrapingSelectedSources")}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {progress.currentSource ? t("checkingSource", { source: progress.currentSource }) : t("preparingSources")} {t("progressiveResults")}
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {progress.selectedSources.slice(0, 8).map((source) => (
              <span key={source} className="rounded-full bg-background px-2.5 py-1 text-xs font-semibold text-muted-foreground">
                {source.replaceAll("_", " ")}
              </span>
            ))}
          </div>
        </div>
        <div className="rounded-lg border border-border bg-card px-4 py-3 text-sm">
          <p className="font-semibold">{progress.jobsFound}</p>
          <p className="mt-1 text-xs text-muted-foreground">{t("foundSoFar")}</p>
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

function stageClass(stage: JobListingStage) {
  const classes: Record<JobListingStage, string> = {
    new: "bg-muted text-muted-foreground",
    saved: "bg-primary/10 text-primary",
    applied: "bg-accent/10 text-accent",
    interview: "bg-deep-blue/10 text-deep-blue",
    offer: "bg-accent/10 text-accent"
  };
  return classes[stage];
}

function isActiveRunStatus(status: JobSearchRunStatus) {
  return status === "queued" || status === "running";
}

function filterLabel(
  filter: FilterStage,
  t: ReturnType<typeof useTranslations<"Listings">>
) {
  const labels: Record<FilterStage, string> = {
    all: t("all"),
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

function summarizeJobDescription(description: string) {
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
    return "A detailed summary is not available yet. Open the original listing to review the role.";
  }

  const overview = cleaned
    .split(/\b(?:requirements?|qualifications?|what you(?:'ll| will) do|responsibilities|bonus points?|you should(?:n't| not) apply|benefits?)\b\s*:?\s*/i)[0]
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
