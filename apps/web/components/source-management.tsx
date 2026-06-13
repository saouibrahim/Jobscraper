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
  Trash2,
  TriangleAlert
} from "lucide-react";
import { m } from "motion/react";

import type { JobSource, SourceStatus } from "@/lib/api";
import { useAppFeedback } from "@/components/app-feedback";
import { MotionDialog, MotionProgress } from "@/components/motion-primitives";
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
    className: "bg-accent/10 text-accent",
    icon: CheckCircle2
  },
  degraded: {
    label: "Degraded",
    className: "bg-primary/10 text-primary",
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
  const { notify } = useAppFeedback();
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
      notify({
        kind: "success",
        title: "Source deleted",
        message: `${sourceToDelete.name} will no longer be used for future searches.`
      });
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
      notify({
        kind: "error",
        title: "Source not deleted",
        message: customerSafeErrorMessage
      });
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <section id="saved-sources" className="scroll-mt-24 rounded-lg border border-border bg-card shadow-soft">
      <div className="flex flex-col gap-3 border-b border-border p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Sources</p>
          <h2 className="mt-1 text-lg font-semibold tracking-normal">Source management</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Delete sources you no longer want JobScraper to use. Existing jobs stay in your inbox and pipeline.
          </p>
        </div>
        {status ? <p className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-muted-foreground">{status}</p> : null}
      </div>

      <div className="divide-y divide-border">
        {sources.map((source) => {
          const meta = statusMeta[source.status];
          const StatusIcon = meta.icon;
          const SourceIcon = sourceIcons[source.sourceType];
          return (
            <m.article
              key={source.id}
              layout
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="grid gap-4 p-5 md:grid-cols-[minmax(0,1.2fr)_120px_120px_92px_auto] md:items-center"
            >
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
                  <MotionProgress className="h-full rounded-full bg-primary" value={source.successRate} />
                </div>
              </div>

              <div className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${meta.className}`}>
                <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" />
                {meta.label}
              </div>

              <button
                type="button"
                onClick={() => setSourceToDelete(source)}
                      className="inline-flex h-9 w-fit items-center gap-2 rounded-lg border border-border bg-background px-3 text-sm font-semibold text-muted-foreground transition hover:border-danger/50 hover:bg-danger/10 hover:text-danger active:scale-[0.98]"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Delete
              </button>
            </m.article>
          );
        })}
        {!sources.length ? (
          <p className="p-5 text-sm text-muted-foreground">Choose recommended job sites above to start scraping.</p>
        ) : null}
      </div>

      <MotionDialog
        open={Boolean(sourceToDelete)}
        labelledBy="delete-source-title"
        panelClassName="w-full max-w-md rounded-lg border border-border bg-card p-5 shadow-soft"
      >
        {sourceToDelete ? (
          <>
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-danger/10 text-danger">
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
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-danger px-4 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
              >
                {isDeleting ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Trash2 className="h-4 w-4" aria-hidden="true" />}
                {isDeleting ? "Deleting..." : "Delete source"}
              </button>
            </div>
          </>
        ) : null}
      </MotionDialog>
    </section>
  );
}
