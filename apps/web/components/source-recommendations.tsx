"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Play, Sparkles } from "lucide-react";

import {
  createScrapeRun,
  createSource,
  getProfile,
  getSourceRecommendations,
  getTenant,
  type SourceRecommendation
} from "@/lib/client-api";
import {
  STARTER_SOURCE_LIMIT,
  canCreateIncludedStarterSource,
  canManageSources,
  sourceManagementRequirement
} from "@/lib/permissions";
import { customerSafeErrorMessage, errorDetail, reportSupportEvent } from "@/lib/support";

export function SourceRecommendations({
  existingSourceCount,
  onComplete
}: {
  existingSourceCount: number;
  onComplete?: () => void;
}) {
  const [recommendations, setRecommendations] = useState<SourceRecommendation[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCheckingAccess, setIsCheckingAccess] = useState(true);
  const [canAddSources, setCanAddSources] = useState(false);
  const [sourceSelectionLimit, setSourceSelectionLimit] = useState(0);
  const [status, setStatus] = useState<{ type: "success" | "error" | "info"; message: string } | null>(null);

  useEffect(() => {
    let mounted = true;
    getSourceRecommendations()
      .then((items) => {
        if (!mounted) {
          return;
        }
        setRecommendations(items);
        setSelected(
          items
            .filter((item) => !isRestrictedSource(item))
            .slice(0, Math.min(3, items.length))
            .map((item) => item.id)
        );
      })
      .catch((error) => {
        void reportSupportEvent({
          type: "error",
          title: "Source recommendations failed",
          message: errorDetail(error),
          severity: "medium"
        });
        setRecommendations([]);
        setStatus({ type: "error", message: customerSafeErrorMessage });
      });

    getProfile()
      .then(async (profile) => {
        const tenant = profile.permissions.includes("platform:admin")
          ? null
          : await getTenant(profile.tenant_id).catch(() => null);
        if (mounted) {
          const canAddBeyondStarter = canManageSources(profile, tenant);
          const includedSlotsLeft = Math.max(STARTER_SOURCE_LIMIT - existingSourceCount, 0);
          const limit = canAddBeyondStarter ? STARTER_SOURCE_LIMIT : includedSlotsLeft;
          setCanAddSources(canAddBeyondStarter || canCreateIncludedStarterSource(profile, existingSourceCount));
          setSourceSelectionLimit(limit);
          setSelected((current) => current.slice(0, limit));
        }
      })
      .catch((error) => {
        void reportSupportEvent({
          type: "error",
          title: "Recommended source access check failed",
          message: errorDetail(error),
          severity: "medium"
        });
        if (mounted) {
          setCanAddSources(false);
          setSourceSelectionLimit(0);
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

  const selectedItems = useMemo(
    () => recommendations.filter((item) => selected.includes(item.id)),
    [recommendations, selected]
  );
  const includedSlotsLeft = Math.max(STARTER_SOURCE_LIMIT - existingSourceCount, 0);
  const selectionLimit = Math.max(sourceSelectionLimit, 0);

  function toggle(id: string) {
    setSelected((current) => {
      if (current.includes(id)) {
        return current.filter((item) => item !== id);
      }
      if (current.length >= selectionLimit) {
        setStatus({
          type: "info",
          message: canAddSources
            ? `Choose up to ${selectionLimit} job site(s) at once.`
            : `Starter has ${includedSlotsLeft} source slot(s) left.`
        });
        return current;
      }
      setStatus(null);
      return [...current, id];
    });
  }

  async function activateSelected() {
    if (!canAddSources) {
      setStatus({ type: "info", message: sourceManagementRequirement() });
      return;
    }

    setIsSubmitting(true);
    setStatus(null);
    try {
      const created = [];
      const failed = [];
      const skipped = [];
      let jobsDiscovered = 0;
      for (const item of selectedItems) {
        const restricted = isRestrictedSource(item);
        const source = await createSource({
          name: item.name,
          type: item.type,
          url: item.url,
          cadence_minutes: item.cadence_minutes,
          tags: restricted ? [...item.tags, "authorization-required"] : item.tags,
          is_active: true
        });
        if (restricted) {
          skipped.push(source.name);
          created.push(source.name);
          continue;
        }
        const run = await createScrapeRun({ source_id: source.id, limit: 25 });
        if (run.status === "succeeded") {
          jobsDiscovered += run.jobs_discovered;
        } else {
          failed.push(source.name);
          void reportSupportEvent({
            type: "error",
            title: "Recommended source scrape failed",
            message: run.error ?? "Scrape failed.",
            severity: "medium",
            context: { sourceId: source.id, sourceName: source.name }
          });
        }
        created.push(source.name);
      }
      if (failed.length) {
        setStatus({
          type: "error",
          message: `Added ${created.length} source(s). ${failed.length} source(s) need attention. We created an internal ticket for review.`
        });
      } else if (skipped.length) {
        setStatus({
          type: "info",
          message: `Added ${created.length} source(s) and found ${jobsDiscovered} listing(s). ${skipped.join(", ")} needs official or customer-authorized access before scraping.`
        });
      } else {
        setStatus({
          type: "success",
          message: `Added ${created.length} source(s) and found ${jobsDiscovered} new listing(s). Current cadence: every 3 hours.`
        });
      }
      onComplete?.();
    } catch (error) {
      void reportSupportEvent({
        type: "error",
        title: "Recommended source activation failed",
        message: errorDetail(error),
        severity: "medium",
        context: { selected: selectedItems.map((item) => item.name) }
      });
      setStatus({ type: "error", message: customerSafeErrorMessage });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="mb-5 rounded-lg border border-border bg-card p-5 shadow-soft">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Recommended sites</p>
          <h2 className="mt-1 text-lg font-semibold tracking-normal">Choose where to search</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Recommendations use your job preferences and target locations. Public sources can run immediately; restricted sources need official or user-authorized access.
          </p>
        </div>
        <button
          type="button"
          onClick={activateSelected}
          disabled={isSubmitting || isCheckingAccess || !canAddSources || selectedItems.length === 0}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60"
        >
          <Play className="h-4 w-4" aria-hidden="true" />
          {isSubmitting ? "Starting..." : canAddSources ? "Start scraping" : "Add sources to scrape"}
        </button>
      </div>

      {!isCheckingAccess && !canAddSources ? (
        <p className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-700 dark:text-amber-300">
          {sourceManagementRequirement()} You can still run scraping from any connected sources below.
        </p>
      ) : null}

      <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {recommendations.map((item) => {
          const isSelected = selected.includes(item.id);
          const restricted = isRestrictedSource(item);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => toggle(item.id)}
              className={`min-h-40 rounded-lg border p-4 text-left transition ${
                isSelected
                  ? "border-primary bg-primary/10"
                  : "border-border bg-background/70 hover:border-primary/50"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">{item.name}</p>
                  <p className="mt-1 text-xs uppercase tracking-[0.14em] text-muted-foreground">
                    {item.region}
                    {restricted ? " / setup required" : ""}
                  </p>
                </div>
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full border ${
                    isSelected ? "border-primary bg-primary text-primary-foreground" : "border-border"
                  }`}
                >
                  {isSelected ? <Check className="h-4 w-4" aria-hidden="true" /> : <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />}
                </span>
              </div>
              <p className="mt-3 text-sm text-muted-foreground">{item.reason}</p>
              {restricted ? (
                <p className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2 py-1.5 text-xs font-medium text-amber-700 dark:text-amber-300">
                  Restricted source. Add it for setup, then use official, partner, export, or user-authorized access.
                </p>
              ) : null}
              <div className="mt-3 flex flex-wrap gap-1.5">
                {item.tags.map((tag) => (
                  <span key={tag} className="rounded-full bg-muted px-2 py-1 text-[11px] font-semibold text-muted-foreground">
                    {tag}
                  </span>
                ))}
              </div>
            </button>
          );
        })}
      </div>

      {status ? (
        <p
          className={`mt-4 rounded-lg border px-3 py-2 text-sm ${
            status.type === "success"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
              : status.type === "error"
                ? "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                : "border-border bg-background text-muted-foreground"
          }`}
        >
          {status.message}
        </p>
      ) : null}
    </section>
  );
}

function isRestrictedSource(item: SourceRecommendation) {
  const id = item.id.toLowerCase();
  const name = item.name.toLowerCase();
  return id.includes("linkedin") || id.includes("glassdoor") || name.includes("linkedin") || name.includes("glassdoor");
}
