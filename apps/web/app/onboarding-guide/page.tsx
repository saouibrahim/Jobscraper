import { ArrowRight, CheckCircle2, FileText, Globe2, MousePointerClick, Settings, Sparkles } from "lucide-react";
import Link from "next/link";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

const steps = [
  {
    icon: Settings,
    title: "1. Fill your job preferences",
    body: "Add target titles, target locations, remote preference, seniority, skills, salary range, and excluded keywords.",
    href: "/app/job-preferences",
    cta: "Open preferences"
  },
  {
    icon: FileText,
    title: "2. Upload your CV",
    body: "Upload a PDF or Word CV. JobScraper extracts text and sends it to the configured AI provider for analysis.",
    href: "/app/resumes",
    cta: "Open CV Studio"
  },
  {
    icon: Sparkles,
    title: "3. Review the AI score",
    body: "Use the scorecard, strengths, gaps, and suggestions to improve the CV before applying.",
    href: "/app/resumes",
    cta: "Review CV"
  },
  {
    icon: Globe2,
    title: "4. Choose job sites",
    body: "Pick recommended sources based on your country and job type. Starter plans can limit how many active sources are enabled.",
    href: "/app/sources",
    cta: "Choose sources"
  },
  {
    icon: MousePointerClick,
    title: "5. Track applications",
    body: "Open a listing, apply on the original site, then mark it as applied so follow-ups and stages stay organized.",
    href: "/app/listings",
    cta: "Review listings"
  }
];

export default function OnboardingGuidePage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <section className="border-b border-border bg-card">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Guide</p>
          <h1 className="mt-3 max-w-3xl text-4xl font-semibold tracking-normal sm:text-5xl">
            Set up JobScraper in five clear steps.
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-muted-foreground">
            This is the basic flow every new user should understand: preferences, CV, AI review, source selection, and application tracking.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/signup" className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground">
              Create account
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link href="/app" className="inline-flex h-11 items-center rounded-lg border border-border bg-background px-4 text-sm font-semibold">
              Open app
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-4 lg:grid-cols-5">
          {steps.map((step) => {
            const Icon = step.icon;
            return (
              <article key={step.title} className="rounded-lg border border-border bg-card p-5 shadow-soft">
                <Icon className="h-5 w-5 text-primary" aria-hidden="true" />
                <h2 className="mt-4 text-base font-semibold">{step.title}</h2>
                <p className="mt-2 min-h-24 text-sm leading-6 text-muted-foreground">{step.body}</p>
                <Link href={step.href} className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-primary">
                  {step.cta}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </article>
            );
          })}
        </div>

        <section className="mt-8 rounded-lg border border-border bg-card p-5 shadow-soft">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <h2 className="text-lg font-semibold">What makes a good first setup?</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Add at least three target job titles, two locations, five skills, one CV, and three sources. That gives the matching and scraping workflow enough signal to be useful.
              </p>
            </div>
          </div>
        </section>
      </section>
      <SiteFooter />
    </main>
  );
}
