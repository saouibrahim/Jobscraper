import { Bot, BriefcaseBusiness, Globe2, ShieldCheck, Sparkles, Workflow } from "lucide-react";
import Link from "next/link";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

const values = [
  {
    icon: Globe2,
    title: "Local job markets matter",
    body: "The best search is different in Paris, London, Berlin, New York, or remote markets, so coverage should adapt automatically."
  },
  {
    icon: Bot,
    title: "Intelligence should be practical",
    body: "Matching and generation should answer useful questions: which jobs fit best, what should come first, and how can each application improve?"
  },
  {
    icon: Workflow,
    title: "Tracking creates momentum",
    body: "A job search needs reliable discovery, applications, follow-ups, interviews, and notes in one clear pipeline."
  },
  {
    icon: ShieldCheck,
    title: "Trust is product work",
    body: "Provider keys stay platform-admin-only, user data needs tenant boundaries, and scraping must respect legal constraints."
  }
];

export default function AboutPage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <section className="border-b border-border bg-card">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:px-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">About JobScraper</p>
            <h1 className="mt-3 text-4xl font-semibold tracking-normal sm:text-5xl">A powerful automation tool for serious job searching.</h1>
            <p className="mt-5 text-base leading-7 text-muted-foreground">
              JobScraper is built for people who want a systematic search instead of a scattered browser-tab mess. It finds relevant jobs, checks real sources, ranks opportunities against your CV, and keeps applications moving in one workflow.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/signup" className="inline-flex h-11 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-hover">
                Start free
              </Link>
              <Link href="/contact" className="inline-flex h-11 items-center rounded-lg border border-border bg-background px-4 text-sm font-semibold">
                Contact us
              </Link>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {[
              ["Listings", "Relevant, deduplicated jobs from automatically matched job sites"],
              ["CV score", "Clear feedback that turns your CV into a stronger search strategy"],
              ["Pipeline", "Applications, interviews, offers, and reminders"],
              ["Responsible sourcing", "Public career pages and accessible job sources only"]
            ].map(([label, body]) => (
              <article key={label} className="rounded-lg border border-border bg-background p-5 shadow-soft">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  {label === "CV score" ? <Sparkles className="h-5 w-5" /> : <BriefcaseBusiness className="h-5 w-5" />}
                </div>
                <h2 className="mt-4 text-base font-semibold">{label}</h2>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section>
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Principles</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-normal">Built like a SaaS, shaped around job seekers.</h2>
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {values.map((item) => {
              const Icon = item.icon;
              return (
                <article key={item.title} className="rounded-lg border border-border bg-card p-5 shadow-soft">
                  <Icon className="h-5 w-5 text-primary" aria-hidden="true" />
                  <h3 className="mt-4 text-base font-semibold">{item.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.body}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}
