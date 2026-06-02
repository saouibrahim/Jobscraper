"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";

import { createScrapeRun, createSource, getProfile, getTenant, type SourceCreatePayload } from "@/lib/client-api";
import { canCreateIncludedStarterSource, canManageSources, sourceManagementRequirement } from "@/lib/permissions";
import { customerSafeErrorMessage, errorDetail, reportSupportEvent } from "@/lib/support";

export function SourceCreateForm({
  existingSourceCount,
  onComplete
}: {
  existingSourceCount: number;
  onComplete?: () => void;
}) {
  const [status, setStatus] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCheckingAccess, setIsCheckingAccess] = useState(true);
  const [canAddSources, setCanAddSources] = useState(false);

  useEffect(() => {
    let mounted = true;
    getProfile()
      .then(async (profile) => {
        const tenant = profile.permissions.includes("platform:admin")
          ? null
          : await getTenant(profile.tenant_id).catch(() => null);
        if (mounted) {
          setCanAddSources(canManageSources(profile, tenant) || canCreateIncludedStarterSource(profile, existingSourceCount));
        }
      })
      .catch((error) => {
        void reportSupportEvent({
          type: "error",
          title: "Source access check failed",
          message: errorDetail(error),
          severity: "medium"
        });
        if (mounted) {
          setCanAddSources(false);
        }
      })
      .finally(() => {
        if (mounted) {
          setIsCheckingAccess(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, [existingSourceCount]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setIsSubmitting(true);
    setStatus(null);

    try {
      const source = await createSource({
        name: String(form.get("name") ?? ""),
        type: String(form.get("type") ?? "company_site") as SourceCreatePayload["type"],
        url: String(form.get("url") ?? ""),
        cadence_minutes: Number(form.get("cadence_minutes") || 180),
        tags: splitList(String(form.get("tags") ?? "")),
        is_active: form.get("is_active") === "on"
      });
      if (form.get("run_now") === "on") {
        const run = await createScrapeRun({ source_id: source.id, limit: 25 });
        if (run.status === "succeeded") {
          setStatus(`Source created and ${run.jobs_discovered} new listing(s) were added.`);
        } else {
          void reportSupportEvent({
            type: "error",
            title: "First scrape failed after source creation",
            message: run.error ?? "Scrape failed.",
            severity: "medium",
            context: { sourceId: source.id, sourceName: source.name }
          });
          setStatus(customerSafeErrorMessage);
        }
      } else {
        setStatus("Source created. Open it from Sources or start a scrape when you are ready.");
      }
      event.currentTarget.reset();
      onComplete?.();
    } catch (error) {
      void reportSupportEvent({
        type: "error",
        title: "Source creation failed",
        message: errorDetail(error),
        severity: "medium"
      });
      setStatus(customerSafeErrorMessage);
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isCheckingAccess) {
    return (
      <section className="mb-5 rounded-lg border border-border bg-card p-5 text-sm text-muted-foreground shadow-soft">
        Checking source permissions...
      </section>
    );
  }

  if (!canAddSources) {
    return (
      <section className="mb-5 rounded-lg border border-border bg-card p-5 shadow-soft">
        <p className="text-sm font-semibold">Source creation is gated</p>
        <p className="mt-2 text-sm text-muted-foreground">{sourceManagementRequirement()}</p>
      </section>
    );
  }

  return (
    <form id="add-source" onSubmit={submit} className="mb-5 grid gap-4 rounded-lg border border-border bg-card p-5 shadow-soft lg:grid-cols-[1fr_140px_1fr_120px_auto] lg:items-end">
      <label className="grid gap-2 text-sm font-medium">
        Name
        <input name="name" required placeholder="Company career page" className="h-11 rounded-lg border border-border bg-background px-3 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10" />
      </label>
      <label className="grid gap-2 text-sm font-medium">
        Type
        <select name="type" defaultValue="company_site" className="h-11 rounded-lg border border-border bg-background px-3 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10">
          <option value="company_site">Company</option>
          <option value="job_board">Job board</option>
          <option value="ats">ATS</option>
          <option value="rss">RSS</option>
          <option value="api">API</option>
        </select>
      </label>
      <label className="grid gap-2 text-sm font-medium">
        URL
        <input name="url" type="url" required placeholder="https://example.com/careers" className="h-11 rounded-lg border border-border bg-background px-3 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10" />
      </label>
      <label className="grid gap-2 text-sm font-medium">
        Cadence
        <input name="cadence_minutes" type="number" min="15" defaultValue="180" className="h-11 rounded-lg border border-border bg-background px-3 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10" />
      </label>
      <button className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60" disabled={isSubmitting}>
        <Plus className="h-4 w-4" aria-hidden="true" />
        Add
      </button>
      <label className="grid gap-2 text-sm font-medium lg:col-span-2">
        Tags
        <input name="tags" placeholder="remote, backend, europe" className="h-11 rounded-lg border border-border bg-background px-3 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10" />
      </label>
      <label className="flex items-center gap-2 text-sm lg:col-span-3">
        <input name="is_active" type="checkbox" defaultChecked className="h-4 w-4" />
        Enable source immediately
      </label>
      <label className="flex items-center gap-2 text-sm lg:col-span-2">
        <input name="run_now" type="checkbox" defaultChecked className="h-4 w-4" />
        Run the first scrape now
      </label>
      {status ? <p className="text-sm text-muted-foreground lg:col-span-5">{status}</p> : null}
    </form>
  );
}

function splitList(value: string) {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}
