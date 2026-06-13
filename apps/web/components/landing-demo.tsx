"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  ExternalLink,
  Filter,
  Globe2,
  LoaderCircle,
  Search,
  Sparkles
} from "lucide-react";
import { AnimatePresence, m } from "motion/react";

import { MotionCard, MotionReveal } from "@/components/motion-primitives";

type JobType = "Product Engineer" | "Data Analyst" | "Marketing Manager" | "UX Designer";
type Country = "France" | "United States" | "United Kingdom" | "Germany";

type DemoJob = {
  id: string;
  title: string;
  company: string;
  location: string;
  source: string;
  applyUrl: string;
  relevanceScore: number;
  posted: string;
  salary: string;
  tags: string[];
};

type DemoResponse = {
  jobs: DemoJob[];
  exactMatch: boolean;
  feedsAvailable: number;
  checkedAt: string;
};

const jobTypes: JobType[] = ["Product Engineer", "Data Analyst", "Marketing Manager", "UX Designer"];
const countries: Country[] = ["France", "United States", "United Kingdom", "Germany"];

export function LandingDemo() {
  const [jobType, setJobType] = useState<JobType>("Product Engineer");
  const [country, setCountry] = useState<Country>("France");
  const [result, setResult] = useState<DemoResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();

    fetch(`/api/demo-jobs?role=${encodeURIComponent(jobType)}&country=${encodeURIComponent(country)}`, {
      signal: controller.signal
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error("Live job sources are temporarily unavailable.");
        }
        return response.json() as Promise<DemoResponse>;
      })
      .then(setResult)
      .catch((requestError: unknown) => {
        if (requestError instanceof DOMException && requestError.name === "AbortError") {
          return;
        }
        setError(requestError instanceof Error ? requestError.message : "Unable to load live jobs.");
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, [country, jobType]);

  return (
    <section id="demo" className="border-y border-border bg-card">
      <div className="mx-auto grid min-w-0 max-w-7xl gap-6 px-4 py-12 sm:px-6 lg:grid-cols-[0.86fr_1.14fr] lg:px-8">
        <MotionReveal className="flex min-w-0 flex-col justify-center">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Live job discovery</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-normal sm:text-4xl">
            Open real opportunities, not placeholder links.
          </h2>
          <p className="mt-4 max-w-xl text-sm leading-6 text-muted-foreground">
            Choose a role and country. This preview reads public ATS feeds and links directly to currently published job details.
          </p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <label className="grid gap-2 text-sm font-medium">
              Type of job
              <span className="relative">
                <Filter className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-muted-foreground" aria-hidden="true" />
                <select
                  value={jobType}
                  onChange={(event) => {
                    setIsLoading(true);
                    setError(null);
                    setJobType(event.target.value as JobType);
                  }}
                  className="h-11 w-full appearance-none rounded-lg border border-border bg-background pl-9 pr-3 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
                >
                  {jobTypes.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              </span>
            </label>
            <label className="grid gap-2 text-sm font-medium">
              Country
              <span className="relative">
                <Globe2 className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-muted-foreground" aria-hidden="true" />
                <select
                  value={country}
                  onChange={(event) => {
                    setIsLoading(true);
                    setError(null);
                    setCountry(event.target.value as Country);
                  }}
                  className="h-11 w-full appearance-none rounded-lg border border-border bg-background pl-9 pr-3 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
                >
                  {countries.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              </span>
            </label>
          </div>
          <p className="mt-4 text-xs leading-5 text-muted-foreground">
            Availability changes when employers publish or close roles. JobScraper refreshes these public sources instead of keeping expired job URLs.
          </p>
        </MotionReveal>

        <MotionReveal className="min-w-0" delay={0.08}>
        <div className="overflow-hidden rounded-lg border border-border bg-background shadow-panel">
          <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold">Live public listings</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {result ? `${result.feedsAvailable} ATS feeds responded` : "Checking public ATS feeds"}
              </p>
            </div>
            <div className="flex w-fit items-center gap-2 rounded-full bg-accent/10 px-3 py-1 text-xs font-semibold text-accent">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Relevance ranked
            </div>
          </div>

          <AnimatePresence mode="wait" initial={false}>
          {isLoading ? (
            <m.div
              key="loading"
              className="flex min-h-72 flex-col items-center justify-center gap-3 p-8 text-center"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <LoaderCircle className="h-7 w-7 animate-spin text-primary" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold">Checking live job feeds</p>
                <p className="mt-1 text-xs text-muted-foreground">Looking for current {jobType.toLowerCase()} roles.</p>
              </div>
            </m.div>
          ) : error ? (
            <m.div
              key="error"
              className="flex min-h-72 flex-col items-center justify-center gap-3 p-8 text-center"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
            >
              <AlertCircle className="h-7 w-7 text-danger" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold">The live preview could not reach its sources</p>
                <p className="mt-1 max-w-sm text-xs leading-5 text-muted-foreground">{error} Please try again shortly.</p>
              </div>
            </m.div>
          ) : result?.jobs.length ? (
            <m.div
              key={`${jobType}-${country}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
            >
              {!result.exactMatch ? (
                <div className="border-b border-border bg-accent/5 px-4 py-3 text-xs text-muted-foreground">
                  No exact {country} match was available in the responding feeds, so these are the closest live roles.
                </div>
              ) : null}
              <div className="grid gap-3 p-4">
                {result.jobs.map((job) => (
                  <MotionCard key={job.id} className="rounded-lg border border-border bg-card p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-semibold">{job.title}</h3>
                          <span className="rounded-full bg-accent/10 px-2 py-1 text-xs font-semibold text-accent">
                            {job.relevanceScore}% demo relevance
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {job.company} · {job.location}
                        </p>
                      </div>
                      <a
                        href={job.applyUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex h-9 w-fit shrink-0 items-center gap-2 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
                      >
                        <ExternalLink className="h-4 w-4" aria-hidden="true" />
                        Open job
                      </a>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {job.tags.map((tag) => (
                        <span key={tag} className="rounded-full bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">
                          {tag}
                        </span>
                      ))}
                    </div>
                    <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5">
                        <Search className="h-3.5 w-3.5" aria-hidden="true" />
                        {job.source}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
                        {job.posted}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        {job.salary}
                      </span>
                    </div>
                  </MotionCard>
                ))}
              </div>
            </m.div>
          ) : (
            <m.div
              key="empty"
              className="flex min-h-72 items-center justify-center p-8 text-center text-sm text-muted-foreground"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              No live listings were returned by the responding feeds. Try another filter.
            </m.div>
          )}
          </AnimatePresence>
        </div>
        </MotionReveal>
      </div>
    </section>
  );
}
