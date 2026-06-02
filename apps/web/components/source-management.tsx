"use client";

import { useState } from "react";
import { CheckCircle2, CirclePause, ExternalLink, Globe2, Play, Radio, ServerCog, TriangleAlert } from "lucide-react";
import Link from "next/link";

import { createScrapeRun } from "@/lib/client-api";
import { customerSafeErrorMessage, errorDetail, reportSupportEvent } from "@/lib/support";
import type { JobSource, SourceStatus } from "@/lib/api";

type SourceManagementProps = {
  sources: JobSource[];
  onComplete?: () => void;
};

const sourceTypeLabels: Record<JobSource["sourceType"], string> = {
  ats: "ATS",
  job_board: "Job board",
  company_site: "Company site",
  rss: "RSS"
};

const statusMeta: Record<
  SourceStatus,
  {
    label: string;
    className: string;
    icon: typeof CheckCircle2;
  }
> = {
  healthy: {
    label: "Healthy",
    className: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    icon: CheckCircle2
  },
  degraded: {
    label: "Degraded",
    className: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
    icon: TriangleAlert
  },
  paused: {
    label: "Paused",
    className: "bg-muted text-muted-foreground",
    icon: CirclePause
  }
};

const sourceIcons: Record<JobSource["sourceType"], typeof ServerCog> = {
  ats: ServerCog,
  job_board: Globe2,
  company_site: ExternalLink,
  rss: Radio
};

export function SourceManagement({ sources, onComplete }: SourceManagementProps) {
  const [runningSourceId, setRunningSourceId] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  async function runSource(source: JobSource) {
    setRunningSourceId(source.id);
    setStatus(null);
    try {
      const run = await createScrapeRun({ source_id: source.id, limit: 25 });
      if (run.status === "succeeded") {
        setStatus(`${source.name} finished. ${run.jobs_discovered} new listing(s) were added.`);
        onComplete?.();
        return;
      }
      void reportSupportEvent({
        type: "error",
        title: "Manual source scrape failed",
        message: run.error ?? "Scrape failed.",
        severity: "medium",
        context: { sourceId: source.id, sourceName: source.name }
      });
      setStatus(customerSafeErrorMessage);
    } catch (error) {
      void reportSupportEvent({
        type: "error",
        title: "Manual scrape request failed",
        message: errorDetail(error),
        severity: "medium",
        context: { sourceId: source.id, sourceName: source.name }
      });
      setStatus(customerSafeErrorMessage);
    } finally {
      setRunningSourceId(null);
    }
  }

  return (
    <section className="rounded-lg border border-border bg-card shadow-soft">
      <div className="flex flex-col gap-3 border-b border-border p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Sources</p>
          <h2 className="mt-1 text-lg font-semibold tracking-normal">Source management</h2>
        </div>
        <Link href="/app/sources#add-source" className="inline-flex h-9 w-fit items-center gap-2 rounded-lg border border-border bg-background px-3 text-sm font-medium transition hover:bg-muted">
          <ServerCog className="h-4 w-4" aria-hidden="true" />
          Configure
        </Link>
      </div>

      <div className="divide-y divide-border">
        {sources.map((source) => {
          const meta = statusMeta[source.status];
          const StatusIcon = meta.icon;
          const SourceIcon = sourceIcons[source.sourceType];
          return (
            <article key={source.id} className="grid gap-4 p-5 md:grid-cols-[minmax(0,1.2fr)_120px_120px_92px_120px] md:items-center">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <SourceIcon className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-semibold">{source.name}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {sourceTypeLabels[source.sourceType]} / {source.lastRun}
                  </p>
                </div>
              </div>

              <div>
                <p className="text-xs text-muted-foreground">Listings</p>
                <p className="mt-1 text-sm font-semibold">{source.listingCount.toLocaleString()}</p>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-muted-foreground">Success</p>
                  <p className="text-xs font-semibold">{source.successRate}%</p>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${source.successRate}%` }} />
                </div>
              </div>

              <div className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${meta.className}`}>
                <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" />
                {meta.label}
              </div>

              <button
                type="button"
                onClick={() => runSource(source)}
                disabled={runningSourceId === source.id || !source.enabled}
                className="inline-flex h-9 w-fit items-center justify-center gap-2 rounded-lg border border-border bg-background px-3 text-sm font-semibold transition hover:bg-muted disabled:opacity-60"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                {runningSourceId === source.id ? "Running..." : "Scrape"}
              </button>
            </article>
          );
        })}
        {!sources.length ? (
          <p className="p-5 text-sm text-muted-foreground">Choose recommended job sites above to start scraping.</p>
        ) : null}
      </div>
      {status ? <p className="border-t border-border px-5 py-3 text-sm text-muted-foreground">{status}</p> : null}
    </section>
  );
}
