"use client";

import { useMemo, useState } from "react";
import { ArrowUpRight, Bookmark, MapPin, MoreHorizontal } from "lucide-react";

import { createApplication } from "@/lib/client-api";
import type { ApplicationStage, JobListing } from "@/lib/api";

type ListingsTableProps = {
  listings: JobListing[];
};

type FilterStage = "all" | "saved" | "applied" | "interview";

const stageLabels: Record<ApplicationStage, string> = {
  saved: "Saved",
  applied: "Applied",
  interview: "Interview",
  offer: "Offer"
};

const filters: Array<{ label: string; value: FilterStage }> = [
  { label: "All", value: "all" },
  { label: "Saved", value: "saved" },
  { label: "Applied", value: "applied" },
  { label: "Interview", value: "interview" }
];

export function ListingsTable({ listings }: ListingsTableProps) {
  const [activeFilter, setActiveFilter] = useState<FilterStage>("all");
  const [openedListing, setOpenedListing] = useState<JobListing | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const filteredListings = useMemo(
    () => listings.filter((listing) => activeFilter === "all" || listing.stage === activeFilter),
    [activeFilter, listings]
  );

  function openListing(listing: JobListing) {
    setOpenedListing(listing);
    setStatus(null);
    window.open(listing.url, "_blank", "noopener,noreferrer");
  }

  async function markApplied() {
    if (!openedListing) {
      return;
    }
    try {
      await createApplication({
        job_id: openedListing.id,
        stage: "applied",
        notes: "Marked applied after opening the original job listing."
      });
      setStatus(`${openedListing.title} moved to Applied. I will track follow-up status from the pipeline.`);
      setOpenedListing(null);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not mark this job as applied.");
    }
  }

  return (
    <section className="overflow-hidden rounded-lg border border-border bg-card shadow-soft">
      <div className="flex flex-col gap-3 border-b border-border p-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Listings</p>
          <h2 className="mt-1 text-lg font-semibold tracking-normal">Qualified listing inbox</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Showing {filteredListings.length} of {listings.length} listings.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {filters.map((filter) => (
            <button
              key={filter.value}
              type="button"
              onClick={() => setActiveFilter(filter.value)}
              className={`h-9 rounded-lg border px-3 text-sm font-medium transition ${
                activeFilter === filter.value
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </div>

      {openedListing ? (
        <div className="border-b border-border bg-primary/5 p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-sm font-semibold">Did you apply to {openedListing.company}?</p>
              <p className="mt-1 text-sm text-muted-foreground">
                If you submitted the application on the job site, I will move it into Applied tracking.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={markApplied}
                className="h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground"
              >
                Yes, applied
              </button>
              <button
                type="button"
                onClick={() => setOpenedListing(null)}
                className="h-10 rounded-lg border border-border bg-background px-4 text-sm font-semibold"
              >
                Not yet
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {status ? <p className="border-b border-border p-4 text-sm text-muted-foreground">{status}</p> : null}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[980px] border-collapse text-left text-sm">
          <thead className="bg-muted/50 text-xs uppercase tracking-[0.14em] text-muted-foreground">
            <tr>
              <th className="px-5 py-3 font-semibold">Role</th>
              <th className="px-5 py-3 font-semibold">Location</th>
              <th className="px-5 py-3 font-semibold">Source</th>
              <th className="px-5 py-3 font-semibold">Salary</th>
              <th className="px-5 py-3 font-semibold">Match</th>
              <th className="px-5 py-3 font-semibold">Stage</th>
              <th className="px-5 py-3 font-semibold">Posted</th>
              <th className="px-5 py-3 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filteredListings.map((listing) => (
              <tr key={listing.id} className="transition hover:bg-muted/30">
                <td className="px-5 py-4">
                  <div className="flex items-start gap-3">
                    <button
                      className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border text-muted-foreground transition hover:bg-muted hover:text-foreground"
                      aria-label={`Save ${listing.title}`}
                    >
                      <Bookmark className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <div className="min-w-0">
                      <p className="font-semibold text-card-foreground">{listing.title}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{listing.company}</p>
                      <p className="mt-2 max-w-xl text-xs text-muted-foreground">{listing.description}</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {listing.tags.map((tag) => (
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
                  {listing.remote ? <p className="mt-1 text-xs text-primary">Remote eligible</p> : null}
                </td>
                <td className="px-5 py-4 text-muted-foreground">{listing.source}</td>
                <td className="px-5 py-4 font-medium">{listing.salary}</td>
                <td className="px-5 py-4">
                  <div className="flex items-center gap-2">
                    <div className="h-2 w-20 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${listing.matchScore}%` }} />
                    </div>
                    <span className="text-xs font-semibold">{listing.matchScore}%</span>
                  </div>
                </td>
                <td className="px-5 py-4">
                  <span className="rounded-full bg-cyan-500/10 px-2.5 py-1 text-xs font-semibold text-cyan-700 dark:text-cyan-300">
                    {stageLabels[listing.stage]}
                  </span>
                </td>
                <td className="px-5 py-4 text-muted-foreground">{listing.postedAt}</td>
                <td className="px-5 py-4">
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => openListing(listing)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-border text-muted-foreground transition hover:bg-muted hover:text-foreground"
                      aria-label={`Open ${listing.title}`}
                    >
                      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button className="flex h-8 w-8 items-center justify-center rounded-lg border border-border text-muted-foreground transition hover:bg-muted hover:text-foreground" aria-label={`More actions for ${listing.title}`}>
                      <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filteredListings.length === 0 ? (
          <p className="p-5 text-sm text-muted-foreground">No listings match this filter yet.</p>
        ) : null}
      </div>
    </section>
  );
}
