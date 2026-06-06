import {
  ArrowRight,
  BellRing,
  BriefcaseBusiness,
  CheckCircle2,
  FileSearch,
  KanbanSquare,
  MapPin,
  Radar,
  ShieldCheck,
  Sparkles,
  Target
} from "lucide-react";
import Link from "next/link";

import { LandingDemo } from "@/components/landing-demo";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

const metrics = [
  { label: "Sources scanned", value: "40+" },
  { label: "Refresh cadence", value: "5h" },
  { label: "AI ranking", value: "CV-aware" }
];

const capabilities = [
  {
    icon: Radar,
    title: "Smart source discovery",
    body: "Find real job sources for your target role and location, including public ATS boards, official APIs, local job boards, and company career pages."
  },
  {
    icon: Sparkles,
    title: "CV-to-job matching",
    body: "See which jobs fit you best, then put the strongest opportunities first based on your CV, preferences, skills, seniority, and location."
  },
  {
    icon: KanbanSquare,
    title: "Application assistant",
    body: "Save roles, prepare tailored application messages, open the original job, and track replies without losing opportunities across tabs."
  },
  {
    icon: ShieldCheck,
    title: "Responsible public sourcing",
    body: "JobScraper focuses on legally accessible public job pages and does not use private, blocked, login-only, or paywalled channels."
  }
];

export default function Home() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <SiteHeader />

      <section className="relative min-h-[82svh] overflow-hidden border-b border-navy bg-navy text-white">
        <HeroCrawlerScene />
        <div className="hidden" aria-hidden="true">
          <div className="absolute left-1/2 top-12 w-[1120px] max-w-[92vw] -translate-x-1/2 rounded-lg border border-border bg-card shadow-panel">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <BriefcaseBusiness className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-semibold">JobScraper command center</p>
                  <p className="text-xs text-muted-foreground">Paris · Product Engineer · Remote OK</p>
                </div>
              </div>
              <div className="hidden items-center gap-2 md:flex">
                <span className="rounded-full bg-accent/10 px-3 py-1 text-xs font-semibold text-accent">
                  182 new roles
                </span>
                <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                  17 high matches
                </span>
              </div>
            </div>
            <div className="grid gap-4 p-5 lg:grid-cols-[1.2fr_0.8fr]">
              <div className="grid gap-3">
                {[
                  ["Senior Product Engineer", "Mistral AI", "96%", "Company page"],
                  ["Full Stack Engineer", "Qonto", "93%", "Welcome to the Jungle"],
                  ["Backend Platform Engineer", "Doctolib", "89%", "APEC"]
                ].map(([title, company, score, source]) => (
                  <div key={title} className="rounded-lg border border-border bg-background p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold">{title}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {company} · {source}
                        </p>
                      </div>
                      <span className="rounded-full bg-primary/10 px-2 py-1 text-xs font-semibold text-primary">{score}</span>
                    </div>
                    <div className="mt-3 h-2 rounded-full bg-muted">
                      <div className="h-2 rounded-full bg-primary" style={{ width: score }} />
                    </div>
                  </div>
                ))}
              </div>
              <div className="grid gap-3">
                <div className="rounded-lg border border-border bg-background p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <FileSearch className="h-4 w-4 text-primary" />
                    CV analysis
                  </div>
                  <p className="mt-3 text-3xl font-semibold">87</p>
                  <p className="mt-1 text-xs text-muted-foreground">Strong profile, add measurable impact to top projects.</p>
                </div>
                <div className="rounded-lg border border-border bg-background p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <BellRing className="h-4 w-4 text-accent" />
                    Follow-up queue
                  </div>
                  <div className="mt-3 grid gap-2 text-xs text-muted-foreground">
                    <span>3 interviews to prepare</span>
                    <span>5 applications need a check-in</span>
                    <span>12 saved roles ready to apply</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="relative mx-auto flex min-h-[82svh] max-w-7xl flex-col justify-center px-4 pb-16 pt-20 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Powerful job search automation</p>
            <h1 className="mt-4 text-5xl font-semibold tracking-normal text-white sm:text-6xl lg:text-7xl">
              JobScraper
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-8 text-white/75">
              Stop wasting hours searching job boards. JobScraper finds relevant jobs, checks real sources, organizes listings, and helps you apply faster.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/signup"
                className="inline-flex h-12 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-soft transition hover:bg-primary-hover"
              >
                Start free
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="#demo"
                className="inline-flex h-12 items-center gap-2 rounded-lg border border-white/20 bg-white/5 px-5 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                Try the demo
              </Link>
            </div>
          </div>

          <div className="mt-12 grid max-w-2xl gap-3 sm:grid-cols-3">
            {metrics.map((metric) => (
              <div key={metric.label} className="border-l-2 border-accent bg-white/5 px-4 py-3 backdrop-blur">
                <p className="text-2xl font-semibold">{metric.value}</p>
                <p className="mt-1 text-xs text-white/65">{metric.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <LandingDemo />

      <section className="bg-background">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Less searching, more progress</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-normal sm:text-4xl">Find, organize, and act on opportunities automatically.</h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
              JobScraper saves time, reduces manual work, and helps you reach better opportunities faster. Intelligent assistance fills your profile, ranks jobs, and helps prepare tailored applications.
            </p>
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {capabilities.map((item) => {
              const Icon = item.icon;
              return (
                <article key={item.title} className="rounded-lg border border-border bg-card p-5 shadow-soft">
                  <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold">{item.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.body}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="border-t border-border bg-card">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-[0.85fr_1.15fr] lg:px-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">User flow path</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-normal">A clear workflow from setup to applications.</h2>
          </div>
          <div className="grid gap-3">
            {[
              "Fill CV or preferences with target roles, locations, and skills",
              "Find public sources for the selected job market",
              "Choose sources based on your plan",
              "Review scraped listings from multiple sources in one inbox",
              "Open the job link, apply, and track every response"
            ].map((item) => (
              <div key={item} className="flex items-center gap-3 rounded-lg border border-border bg-background p-4 text-sm font-medium">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                {item}
              </div>
            ))}
          </div>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}

function HeroCrawlerScene() {
  const jobCards = [
    { title: "Product Engineer", source: "Company careers", score: "96%", className: "crawler-job-card crawler-job-card-a" },
    { title: "Backend Developer", source: "Welcome to the Jungle", score: "91%", className: "crawler-job-card crawler-job-card-b" },
    { title: "Data Analyst", source: "France Travail", score: "84%", className: "crawler-job-card crawler-job-card-c" }
  ];

  return (
    <div className="hero-crawler-scene" aria-hidden="true">
      <div className="crawler-grid" />
      <div className="crawler-radar crawler-radar-a" />
      <div className="crawler-radar crawler-radar-b" />
      <div className="crawler-thread crawler-thread-a" />
      <div className="crawler-thread crawler-thread-b" />

      <div className="crawler-suitcase">
        <div className="crawler-suitcase-handle" />
        <div className="crawler-suitcase-lock">
          <BriefcaseBusiness className="h-5 w-5" />
        </div>
        <div className="crawler-suitcase-lines">
          <span />
          <span />
          <span />
        </div>
      </div>

      <div className="crawler-spider">
        <span className="crawler-leg leg-1" />
        <span className="crawler-leg leg-2" />
        <span className="crawler-leg leg-3" />
        <span className="crawler-leg leg-4" />
        <span className="crawler-leg leg-5" />
        <span className="crawler-leg leg-6" />
        <span className="crawler-eye eye-1" />
        <span className="crawler-eye eye-2" />
      </div>

      {jobCards.map((card) => (
        <div key={card.title} className={card.className}>
          <div>
            <p>{card.title}</p>
            <span>{card.source}</span>
          </div>
          <strong>{card.score}</strong>
        </div>
      ))}

      <div className="crawler-signal signal-a">
        <FileSearch className="h-4 w-4" />
        CV score 87
      </div>
      <div className="crawler-signal signal-b">
        <MapPin className="h-4 w-4" />
        Paris + Remote
      </div>
      <div className="crawler-signal signal-c">
        <Target className="h-4 w-4" />
        17 strong fits
      </div>
    </div>
  );
}
