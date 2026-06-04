"use client";

import { useState } from "react";
import {
  CheckCircle2,
  CirclePause,
  ExternalLink,
  Globe2,
  LoaderCircle,
  Radio,
  ServerCog,
  Settings2,
  Trash2,
  TriangleAlert,
  X
} from "lucide-react";

import type { JobSource, SourceStatus } from "@/lib/api";
import { deleteSource } from "@/lib/client-api";
import { customerSafeErrorMessage, errorDetail, reportSupportEvent } from "@/lib/support";

type SourceManagementProps = {
  sources: JobSource[];
  onComplete?: () => void | Promise<void>;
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
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [sourceToDelete, setSourceToDelete] = useState<JobSource | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  async function confirmDelete() {
    if (!sourceToDelete) {
      return;
    }
    setIsDeleting(true);
    setStatus(null);
    try {
      await deleteSource(sourceToDelete.id);
      setStatus(`${sourceToDelete.name} was deleted.`);
      setSourceToDelete(null);
      await onComplete?.();
    } catch (error) {
      void reportSupportEvent({
        type: "error",
        title: "Source deletion failed",
        message: errorDetail(error),
        severity: "medium",
        context: { sourceId: sourceToDelete.id, sourceName: sourceToDelete.name }
      });
      setStatus(customerSafeErrorMessage);
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <section className="rounded-lg border border-border bg-card shadow-soft">
      <div className="flex flex-col gap-3 border-b border-border p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Sources</p>
          <h2 className="mt-1 text-lg font-semibold tracking-normal">Source management</h2>
        </div>
        <button
          type="button"
          onClick={() => setIsConfigOpen((current) => !current)}
          className="inline-flex h-9 w-fit items-center gap-2 rounded-lg border border-border bg-background px-3 text-sm font-medium transition hover:bg-muted active:scale-[0.98]"
        >
          <Settings2 className="h-4 w-4" aria-hidden="true" />
          Configure
        </button>
      </div>

      {isConfigOpen ? (
        <div className="border-b border-border bg-background/55 p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold">Configure connected sources</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Delete sources you no longer want JobScraper to use. Existing jobs stay in your inbox and pipeline.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsConfigOpen(false)}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border text-muted-foreground transition hover:bg-muted hover:text-foreground"
              aria-label="Close source configuration"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          {status ? <p className="mt-3 rounded-lg border border-border bg-card px-3 py-2 text-sm text-muted-foreground">{status}</p> : null}
          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            {sources.map((source) => (
              <SourceConfigCard key={source.id} source={source} onDelete={() => setSourceToDelete(source)} />
            ))}
            {!sources.length ? (
              <p className="rounded-lg border border-dashed border-border bg-card p-4 text-sm text-muted-foreground">
                No sources are connected yet.
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="divide-y divide-border">
        {sources.map((source) => {
          const meta = statusMeta[source.status];
          const StatusIcon = meta.icon;
          const SourceIcon = sourceIcons[source.sourceType];
          return (
            <article key={source.id} className="grid gap-4 p-5 md:grid-cols-[minmax(0,1.2fr)_120px_120px_92px_auto] md:items-center">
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
                onClick={() => setSourceToDelete(source)}
                className="inline-flex h-9 w-fit items-center gap-2 rounded-lg border border-border bg-background px-3 text-sm font-semibold text-muted-foreground transition hover:border-rose-500/50 hover:bg-rose-500/10 hover:text-rose-600 active:scale-[0.98]"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Delete
              </button>
            </article>
          );
        })}
        {!sources.length ? (
          <p className="p-5 text-sm text-muted-foreground">Choose recommended job sites above to start scraping.</p>
        ) : null}
      </div>

      {sourceToDelete ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="delete-source-title">
          <div className="w-full max-w-md rounded-lg border border-border bg-card p-5 shadow-soft">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-rose-500/10 text-rose-600">
                <Trash2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h3 id="delete-source-title" className="text-base font-semibold">Delete {sourceToDelete.name}?</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  JobScraper will stop using this source for future scraping. Jobs already found from it will stay saved in your account.
                </p>
              </div>
            </div>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setSourceToDelete(null)}
                disabled={isDeleting}
                className="h-10 rounded-lg border border-border bg-background px-4 text-sm font-semibold transition hover:bg-muted disabled:opacity-60"
              >
                Keep source
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={isDeleting}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-rose-600 px-4 text-sm font-semibold text-white transition hover:bg-rose-500 disabled:opacity-60"
              >
                {isDeleting ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Trash2 className="h-4 w-4" aria-hidden="true" />}
                {isDeleting ? "Deleting..." : "Delete source"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function SourceConfigCard({ source, onDelete }: { source: JobSource; onDelete: () => void }) {
  const meta = statusMeta[source.status];
  const StatusIcon = meta.icon;
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{source.name}</p>
          <p className="mt-1 text-xs text-muted-foreground">{sourceTypeLabels[source.sourceType]} / {source.listingCount} listings</p>
        </div>
        <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${meta.className}`}>
          <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" />
          {meta.label}
        </span>
      </div>
      <button
        type="button"
        onClick={onDelete}
        className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-background px-3 text-sm font-semibold text-muted-foreground transition hover:border-rose-500/50 hover:bg-rose-500/10 hover:text-rose-600 active:scale-[0.98]"
      >
        <Trash2 className="h-4 w-4" aria-hidden="true" />
        Delete source
      </button>
    </div>
  );
}
