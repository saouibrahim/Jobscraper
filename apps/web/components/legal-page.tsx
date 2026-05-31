import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export type LegalSection = {
  title: string;
  body: string[];
};

export function LegalPage({
  title,
  eyebrow,
  updated,
  intro,
  sections
}: {
  title: string;
  eyebrow: string;
  updated: string;
  intro: string;
  sections: LegalSection[];
}) {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <section className="border-b border-border bg-card">
        <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{eyebrow}</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-normal sm:text-5xl">{title}</h1>
          <p className="mt-4 text-sm text-muted-foreground">Last updated: {updated}</p>
          <p className="mt-5 text-base leading-7 text-muted-foreground">{intro}</p>
        </div>
      </section>

      <section className="mx-auto grid max-w-4xl gap-4 px-4 py-10 sm:px-6 lg:px-8">
        {sections.map((section) => (
          <article key={section.title} className="rounded-lg border border-border bg-card p-5 shadow-soft">
            <h2 className="text-lg font-semibold">{section.title}</h2>
            <div className="mt-3 grid gap-3 text-sm leading-6 text-muted-foreground">
              {section.body.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
          </article>
        ))}
      </section>
      <SiteFooter />
    </main>
  );
}
