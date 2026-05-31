import { DatabaseZap, FileSearch, Globe2, ShieldCheck } from "lucide-react";

const steps = [
  {
    icon: Globe2,
    title: "Fetch",
    body: "The API sends the selected source to the scraper service. Scrapling fetches static pages, dynamic pages, or browser-backed pages depending on the source."
  },
  {
    icon: FileSearch,
    title: "Extract",
    body: "Generic selectors look for job cards, titles, companies, locations, descriptions, and apply links. Custom selectors can be added per source."
  },
  {
    icon: DatabaseZap,
    title: "Normalize",
    body: "Raw listings are cleaned, deduplicated, converted into JobScraper jobs, and saved into the listings inbox."
  },
  {
    icon: ShieldCheck,
    title: "Respect Access",
    body: "Restricted sources like LinkedIn and Glassdoor require official APIs, partner feeds, exports, or explicit customer authorization."
  }
];

export function ScrapingExplainer() {
  return (
    <section className="mb-5 rounded-lg border border-border bg-card p-5 shadow-soft">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">How scraping works</p>
        <h2 className="mt-1 text-lg font-semibold tracking-normal">From source URL to ranked listing inbox</h2>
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
