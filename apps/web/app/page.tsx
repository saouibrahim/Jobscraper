import {
  ArrowRight,
  BellRing,
  BriefcaseBusiness,
  CheckCircle2,
  FileSearch,
  KanbanSquare,
  Radar,
  ShieldCheck,
  Sparkles
} from "lucide-react";
import Link from "next/link";

import { LandingDemo } from "@/components/landing-demo";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

const metrics = [
  { label: "Sources scanned", value: "40+" },
  { label: "Refresh cadence", value: "3h" },
  { label: "AI ranking", value: "CV-aware" }
];

const capabilities = [
  {
    icon: Radar,
    title: "Country-aware sourcing",
    body: "Start from LinkedIn and Indeed, then add local boards like France Travail, APEC, Reed, StepStone, and company career pages."
  },
  {
    icon: Sparkles,
    title: "CV-first ranking",
    body: "Every listing can be matched against the user's CV, preferences, skills, seniority, and location constraints."
  },
  {
    icon: KanbanSquare,
    title: "Application CRM",
    body: "Saved, applied, interview, offer, and follow-up states live in one pipeline with notes, tags, and reminders."
  },
  {
    icon: ShieldCheck,
    title: "SaaS controls",
    body: "Global AI provider settings stay owner-only while users get safe AI-powered analysis inside the app."
  }
];

export default function Home() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <SiteHeader />

      <section className="relative min-h-[82svh] overflow-hidden border-b border-border bg-background">
        <div className="absolute inset-0 opacity-70" aria-hidden="true">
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
                <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  182 new roles
                </span>
                <span className="rounded-full bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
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
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">AI-native job search automation</p>
            <h1 className="mt-4 text-5xl font-semibold tracking-normal text-foreground sm:text-6xl lg:text-7xl">
              JobScraper
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-8 text-muted-foreground">
              A job search CRM that finds roles, ranks them against a CV, tracks applications, and keeps the whole process moving without spreadsheets.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/signup"
                className="inline-flex h-12 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-soft transition hover:opacity-90"
              >
                Start free
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="#demo"
                className="inline-flex h-12 items-center gap-2 rounded-lg border border-border bg-card px-5 text-sm font-semibold transition hover:bg-muted"
              >
                Try the demo
              </Link>
            </div>
          </div>

          <div className="mt-12 grid max-w-2xl gap-3 sm:grid-cols-3">
            {metrics.map((metric) => (
              <div key={metric.label} className="border-l-2 border-primary bg-background/80 px-4 py-3">
                <p className="text-2xl font-semibold">{metric.value}</p>
                <p className="mt-1 text-xs text-muted-foreground">{metric.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <LandingDemo />

      <section className="bg-background">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Built for real job search operations</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-normal sm:text-4xl">From CV upload to response tracking.</h2>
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
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Launch path</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-normal">A SaaS flow users understand immediately.</h2>
          </div>
          <div className="grid gap-3">
            {[
              "Create an account with OAuth",
              "Add job preferences and target locations",
              "Upload a CV and get an AI score",
              "Choose suggested sources for the country",
              "Review scraped listings and track applications"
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
