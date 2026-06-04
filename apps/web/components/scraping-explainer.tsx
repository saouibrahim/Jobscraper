import { DatabaseZap, FileSearch, Globe2, ShieldCheck } from "lucide-react";

const steps = [
  {
    icon: Globe2,
    title: "Find public job pages",
    body: "JobScraper checks the sources you selected, such as public ATS boards, company career pages, and configured official job APIs."
  },
  {
    icon: FileSearch,
    title: "Read useful job details",
    body: "When a public listing is available, we collect the role title, company, location, description, salary signals, skills, and apply link."
  },
  {
    icon: DatabaseZap,
    title: "Rank and organize",
    body: "Listings are cleaned, deduplicated, scored against your selected CV, and added to your inbox while the search continues."
  },
  {
    icon: ShieldCheck,
    title: "Respect Access",
    body: "We do not scrape illegally or through private, login-only, blocked, captcha-protected, or paywalled channels."
  }
];

export function ScrapingExplainer() {
  return (
    <section className="mb-5 rounded-lg border border-border bg-card p-5 shadow-soft">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">How scraping works</p>
        <h2 className="mt-1 text-lg font-semibold tracking-normal">From selected sources to ranked listings</h2>
      </div>
      <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {steps.map((step) => {
          const Icon = step.icon;
          return (
            <article key={step.title} className="rounded-lg border border-border bg-background p-4">
              <Icon className="h-5 w-5 text-primary" aria-hidden="true" />
              <h3 className="mt-3 text-sm font-semibold">{step.title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{step.body}</p>
            </article>
          );
        })}
      </div>
    </section>
  );
}
