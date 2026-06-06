"use client";

import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Clock3, ExternalLink, Filter, Globe2, Search, Sparkles } from "lucide-react";

import { demoJobLinks } from "@/lib/demo-job-links";

type JobType = "Product Engineer" | "Data Analyst" | "Marketing Manager" | "UX Designer";
type Country = "France" | "United States" | "United Kingdom" | "Germany";

type DemoJob = {
  title: string;
  company: string;
  location: string;
  source: string;
  score: number;
  posted: string;
  salary: string;
  tags: string[];
};

const jobTypes: JobType[] = ["Product Engineer", "Data Analyst", "Marketing Manager", "UX Designer"];
const countries: Country[] = ["France", "United States", "United Kingdom", "Germany"];

const countrySources: Record<Country, string[]> = {
  France: ["LinkedIn", "Indeed", "France Travail", "APEC", "Welcome to the Jungle"],
  "United States": ["LinkedIn", "Indeed", "Built In", "Glassdoor", "Company pages"],
  "United Kingdom": ["LinkedIn", "Indeed", "Reed", "Totaljobs", "Company pages"],
  Germany: ["LinkedIn", "Indeed", "StepStone", "Bundesagentur fur Arbeit", "Company pages"]
};

const jobsByCountry: Record<Country, Record<JobType, DemoJob[]>> = {
  France: {
    "Product Engineer": [
      {
        title: "Full Stack Product Engineer",
        company: "Qonto",
        location: "Paris, hybrid",
        source: "Welcome to the Jungle",
        score: 94,
        posted: "14 min ago",
        salary: "EUR 62k-82k",
        tags: ["React", "Python", "Fintech"]
      },
      {
        title: "Backend Product Engineer",
        company: "Mistral AI",
        location: "Paris",
        source: "Company page",
        score: 91,
        posted: "31 min ago",
        salary: "EUR 75k-105k",
        tags: ["FastAPI", "LLM", "Infra"]
      }
    ],
    "Data Analyst": [
      {
        title: "Product Data Analyst",
        company: "Doctolib",
        location: "Paris",
        source: "APEC",
        score: 92,
        posted: "21 min ago",
        salary: "EUR 48k-65k",
        tags: ["SQL", "dbt", "Healthtech"]
      },
      {
        title: "Growth Data Analyst",
        company: "Alan",
        location: "Remote France",
        source: "LinkedIn",
        score: 88,
        posted: "44 min ago",
        salary: "EUR 52k-70k",
        tags: ["Python", "Looker", "Growth"]
      }
    ],
    "Marketing Manager": [
      {
        title: "B2B Marketing Manager",
        company: "Pennylane",
        location: "Paris",
        source: "LinkedIn",
        score: 90,
        posted: "18 min ago",
        salary: "EUR 55k-72k",
        tags: ["SaaS", "Lifecycle", "CRM"]
      },
      {
        title: "Demand Generation Manager",
        company: "Spendesk",
        location: "Paris, hybrid",
        source: "Welcome to the Jungle",
        score: 87,
        posted: "1 hr ago",
        salary: "EUR 58k-78k",
        tags: ["Paid", "HubSpot", "B2B"]
      }
    ],
    "UX Designer": [
      {
        title: "Senior Product Designer",
        company: "Back Market",
        location: "Bordeaux, hybrid",
        source: "Company page",
        score: 93,
        posted: "26 min ago",
        salary: "EUR 60k-80k",
        tags: ["Design systems", "Research", "Marketplace"]
      },
      {
        title: "UX Designer",
        company: "Swile",
        location: "Remote France",
        source: "Indeed",
        score: 86,
        posted: "2 hr ago",
        salary: "EUR 46k-62k",
        tags: ["Figma", "Mobile", "Employee benefits"]
      }
    ]
  },
  "United States": {
    "Product Engineer": [
      {
        title: "Senior Product Engineer",
        company: "Ramp",
        location: "New York, NY",
        source: "Company page",
        score: 96,
        posted: "9 min ago",
        salary: "$170k-$220k",
        tags: ["React", "Python", "Fintech"]
      },
      {
        title: "AI Product Engineer",
        company: "Linear",
        location: "Remote US",
        source: "LinkedIn",
        score: 92,
        posted: "37 min ago",
        salary: "$165k-$210k",
        tags: ["TypeScript", "AI", "B2B SaaS"]
      }
    ],
    "Data Analyst": [
      {
        title: "Revenue Data Analyst",
        company: "Notion",
        location: "San Francisco, CA",
        source: "Built In",
        score: 90,
        posted: "22 min ago",
        salary: "$118k-$155k",
        tags: ["SQL", "Revenue", "Dashboards"]
      },
      {
        title: "Product Analytics Lead",
        company: "Mercury",
        location: "Remote US",
        source: "Company page",
        score: 89,
        posted: "1 hr ago",
        salary: "$145k-$190k",
        tags: ["Experimentation", "dbt", "Product"]
      }
    ],
    "Marketing Manager": [
      {
        title: "Growth Marketing Manager",
        company: "Airtable",
        location: "Austin, TX",
        source: "LinkedIn",
        score: 91,
        posted: "29 min ago",
        salary: "$125k-$165k",
        tags: ["Lifecycle", "PLG", "Experimentation"]
      },
      {
        title: "Product Marketing Manager",
        company: "Figma",
        location: "New York, NY",
        source: "Glassdoor",
        score: 88,
        posted: "2 hr ago",
        salary: "$135k-$178k",
        tags: ["Launches", "Research", "Design"]
      }
    ],
    "UX Designer": [
      {
        title: "Staff Product Designer",
        company: "Stripe",
        location: "Seattle, WA",
        source: "Company page",
        score: 95,
        posted: "17 min ago",
        salary: "$178k-$240k",
        tags: ["Systems", "Fintech", "Enterprise"]
      },
      {
        title: "UX Research Designer",
        company: "HubSpot",
        location: "Remote US",
        source: "Indeed",
        score: 87,
        posted: "53 min ago",
        salary: "$110k-$148k",
        tags: ["Research", "CRM", "Journey maps"]
      }
    ]
  },
  "United Kingdom": {
    "Product Engineer": [
      {
        title: "Product Engineer",
        company: "Monzo",
        location: "London",
        source: "Company page",
        score: 93,
        posted: "19 min ago",
        salary: "GBP 85k-115k",
        tags: ["Backend", "Fintech", "Platform"]
      },
      {
        title: "Full Stack Engineer",
        company: "Synthesia",
        location: "London, hybrid",
        source: "LinkedIn",
        score: 89,
        posted: "1 hr ago",
        salary: "GBP 78k-105k",
        tags: ["React", "AI", "Video"]
      }
    ],
    "Data Analyst": [
      {
        title: "Commercial Data Analyst",
        company: "Wise",
        location: "London",
        source: "Reed",
        score: 91,
        posted: "25 min ago",
        salary: "GBP 55k-72k",
        tags: ["SQL", "Finance", "Looker"]
      },
      {
        title: "Product Analyst",
        company: "Deliveroo",
        location: "Manchester",
        source: "Indeed",
        score: 86,
        posted: "1 hr ago",
        salary: "GBP 48k-68k",
        tags: ["Experimentation", "Marketplace", "Python"]
      }
    ],
    "Marketing Manager": [
      {
        title: "Performance Marketing Manager",
        company: "GoCardless",
        location: "London",
        source: "Totaljobs",
        score: 88,
        posted: "39 min ago",
        salary: "GBP 62k-82k",
        tags: ["Paid search", "B2B", "Finance"]
      },
      {
        title: "Lifecycle Marketing Manager",
        company: "Pleo",
        location: "Remote UK",
        source: "LinkedIn",
        score: 87,
        posted: "2 hr ago",
        salary: "GBP 58k-76k",
        tags: ["CRM", "SaaS", "Email"]
      }
    ],
    "UX Designer": [
      {
        title: "Senior UX Designer",
        company: "Checkout.com",
        location: "London",
        source: "Company page",
        score: 90,
        posted: "33 min ago",
        salary: "GBP 75k-98k",
        tags: ["Payments", "Research", "Figma"]
      },
      {
        title: "Product Designer",
        company: "Octopus Energy",
        location: "Remote UK",
        source: "Indeed",
        score: 85,
        posted: "2 hr ago",
        salary: "GBP 52k-70k",
        tags: ["Mobile", "Energy", "UX"]
      }
    ]
  },
  Germany: {
    "Product Engineer": [
      {
        title: "Senior Product Engineer",
        company: "Personio",
        location: "Munich, hybrid",
        source: "StepStone",
        score: 92,
        posted: "12 min ago",
        salary: "EUR 78k-104k",
        tags: ["TypeScript", "HRtech", "Platform"]
      },
      {
        title: "Backend Product Engineer",
        company: "N26",
        location: "Berlin",
        source: "LinkedIn",
        score: 89,
        posted: "48 min ago",
        salary: "EUR 72k-98k",
        tags: ["Kotlin", "Fintech", "APIs"]
      }
    ],
    "Data Analyst": [
      {
        title: "Product Data Analyst",
        company: "Trade Republic",
        location: "Berlin",
        source: "Company page",
        score: 91,
        posted: "27 min ago",
        salary: "EUR 60k-82k",
        tags: ["SQL", "Finance", "Product"]
      },
      {
        title: "Operations Analyst",
        company: "Celonis",
        location: "Munich",
        source: "Indeed",
        score: 86,
        posted: "1 hr ago",
        salary: "EUR 55k-74k",
        tags: ["Process mining", "Analytics", "SaaS"]
      }
    ],
    "Marketing Manager": [
      {
        title: "Field Marketing Manager",
        company: "Miro",
        location: "Berlin",
        source: "LinkedIn",
        score: 89,
        posted: "35 min ago",
        salary: "EUR 65k-85k",
        tags: ["Events", "B2B", "Pipeline"]
      },
      {
        title: "Growth Marketing Manager",
        company: "Taxfix",
        location: "Berlin, hybrid",
        source: "StepStone",
        score: 84,
        posted: "2 hr ago",
        salary: "EUR 58k-76k",
        tags: ["Paid social", "Mobile", "Growth"]
      }
    ],
    "UX Designer": [
      {
        title: "Senior Product Designer",
        company: "Contentful",
        location: "Berlin",
        source: "Company page",
        score: 92,
        posted: "16 min ago",
        salary: "EUR 68k-92k",
        tags: ["CMS", "Design systems", "Enterprise"]
      },
      {
        title: "UX Designer",
        company: "Zalando",
        location: "Hamburg",
        source: "Bundesagentur fur Arbeit",
        score: 85,
        posted: "1 hr ago",
        salary: "EUR 55k-73k",
        tags: ["Commerce", "Research", "Mobile"]
      }
    ]
  }
};

export function LandingDemo() {
  const [jobType, setJobType] = useState<JobType>("Product Engineer");
  const [country, setCountry] = useState<Country>("France");

  const jobs = jobsByCountry[country][jobType];
  const sources = countrySources[country];
  const discoveredCount = useMemo(() => jobs.reduce((sum, job) => sum + job.score, 0) + sources.length * 17, [jobs, sources]);

  useEffect(() => {
    jobs.forEach((job) => {
      void fetch(`/api/demo-link-health?company=${encodeURIComponent(job.company)}`);
    });
  }, [jobs]);

  return (
    <section id="demo" className="border-y border-border bg-card">
      <div className="mx-auto grid min-w-0 max-w-7xl gap-6 px-4 py-12 sm:px-6 lg:grid-cols-[0.86fr_1.14fr] lg:px-8">
        <div className="flex min-w-0 flex-col justify-center">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Live scraping preview</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-normal sm:text-4xl">Try the discovery flow before signing up.</h2>
          <p className="mt-4 max-w-xl text-sm leading-6 text-muted-foreground">
            Pick a role and country. JobScraper selects the right sources, normalizes the results, ranks the match, and prepares the application pipeline.
          </p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <label className="grid gap-2 text-sm font-medium">
              Type of job
              <span className="relative">
                <Filter className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-muted-foreground" aria-hidden="true" />
                <select
                  value={jobType}
                  onChange={(event) => setJobType(event.target.value as JobType)}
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
                  onChange={(event) => setCountry(event.target.value as Country)}
                  className="h-11 w-full appearance-none rounded-lg border border-border bg-background pl-9 pr-3 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
                >
                  {countries.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              </span>
            </label>
          </div>
        </div>

        <div className="min-w-0 rounded-lg border border-border bg-background shadow-panel">
          <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold">{discoveredCount} listings discovered</p>
              <p className="mt-1 text-xs text-muted-foreground">Deduplicated across {sources.length} source types</p>
            </div>
            <div className="flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              AI ranked
            </div>
          </div>

          <div className="flex gap-2 overflow-x-auto border-b border-border px-4 py-3">
            {sources.map((source) => (
              <span key={source} className="shrink-0 rounded-full border border-border bg-card px-3 py-1 text-xs font-semibold">
                {source}
              </span>
            ))}
          </div>

          <div className="grid gap-3 p-4">
            {jobs.map((job) => (
              <article key={`${job.company}-${job.title}`} className="rounded-lg border border-border bg-card p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-semibold">{job.title}</h3>
                      <span className="rounded-full bg-emerald-500/10 px-2 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                        {job.score}% match
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {job.company} · {job.location}
                    </p>
                  </div>
                  <a
                    href={demoJobLinks[job.company]}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-9 w-fit items-center gap-2 rounded-lg border border-border px-3 text-sm font-semibold transition hover:bg-muted"
                  >
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    View careers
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
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
