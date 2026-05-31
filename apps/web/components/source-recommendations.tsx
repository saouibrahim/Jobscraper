"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Play, Sparkles } from "lucide-react";

import {
  createScrapeRun,
  createSource,
  getSourceRecommendations,
  type SourceRecommendation
} from "@/lib/client-api";

const FREE_SOURCE_LIMIT = 4;

export function SourceRecommendations() {
  const [recommendations, setRecommendations] = useState<SourceRecommendation[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [status, setStatus] = useState<{ type: "success" | "error" | "info"; message: string } | null>(null);

  useEffect(() => {
    getSourceRecommendations()
      .then((items) => {
        setRecommendations(items);
        setSelected(items.slice(0, Math.min(3, items.length)).map((item) => item.id));
      })
      .catch(() => {
        setRecommendations([]);
        setStatus({ type: "error", message: "Could not load recommended job sites." });
      });
  }, []);

  const selectedItems = useMemo(
    () => recommendations.filter((item) => selected.includes(item.id)),
    [recommendations, selected]
  );

  function toggle(id: string) {
    setSelected((current) => {
      if (current.includes(id)) {
        return current.filter((item) => item !== id);
      }
      if (current.length >= FREE_SOURCE_LIMIT) {
        setStatus({ type: "info", message: `Starter limit: choose up to ${FREE_SOURCE_LIMIT} job sites for now.` });
        return current;
      }
      setStatus(null);
      return [...current, id];
    });
  }

  async function activateSelected() {
    setIsSubmitting(true);
    setStatus(null);
    try {
      const created = [];
      const failed = [];
      let jobsDiscovered = 0;
      for (const item of selectedItems) {
        const source = await createSource({
          name: item.name,
          type: item.type,
          url: item.url,
          cadence_minutes: item.cadence_minutes,
          tags: item.tags,
          is_active: true
        });
        const run = await createScrapeRun({ source_id: source.id, limit: 25 });
        if (run.status === "succeeded") {
          jobsDiscovered += run.jobs_discovered;
        } else {
          failed.push(`${source.name}: ${run.error ?? "scrape failed"}`);
        }
        created.push(source.name);
      }
      if (failed.length) {
        setStatus({
          type: "error",
          message: `Added ${created.length} source(s). ${failed.length} source(s) need attention: ${failed.join(" ")}`
        });
      } else {
        setStatus({
          type: "success",
          message: `Added ${created.length} source(s) and found ${jobsDiscovered} new listing(s). Current cadence: every 3 hours.`
        });
      }
    } catch (error) {
      setStatus({ type: "error", message: error instanceof Error ? error.message : "Could not activate selected sources." });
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
          disabled={isSubmitting || selectedItems.length === 0}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60"
        >
          <Play className="h-4 w-4" aria-hidden="true" />
          {isSubmitting ? "Starting..." : "Start scraping"}
        </button>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {recommendations.map((item) => {
          const isSelected = selected.includes(item.id);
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
                  <p className="mt-1 text-xs uppercase tracking-[0.14em] text-muted-foreground">{item.region}</p>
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
