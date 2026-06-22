import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getTranslations } from "next-intl/server";

export type LegalSection = {
  title: string;
  body: string[];
};

export async function LegalPage({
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
  const t = await getTranslations("LegalPage");
  return (
    <main className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <section className="border-b border-navy bg-navy text-white">
        <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">{eyebrow}</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-normal sm:text-5xl">{title}</h1>
          <p className="mt-4 text-sm text-white/60">{t("lastUpdated", { date: updated })}</p>
          <p className="mt-5 text-base leading-7 text-white/75">{intro}</p>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[240px_minmax(0,1fr)] lg:px-8">
        <aside className="h-fit rounded-lg border border-border bg-card p-4 shadow-soft lg:sticky lg:top-24">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">{t("onThisPage")}</p>
          <nav className="mt-3 grid gap-1 text-sm">
            {sections.map((section) => (
              <a
                key={section.title}
                href={`#${sectionId(section.title)}`}
                className="rounded-lg px-2 py-2 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                {section.title.replace(/^\d+\.\s*/, "")}
              </a>
            ))}
          </nav>
        </aside>
        <div className="grid gap-4">
          {sections.map((section) => (
            <article
              id={sectionId(section.title)}
              key={section.title}
              className="scroll-mt-24 rounded-lg border border-border bg-card p-5 shadow-soft sm:p-6"
            >
              <h2 className="text-lg font-semibold">{section.title}</h2>
              <div className="mt-3 grid gap-3 text-sm leading-7 text-muted-foreground">
                {section.body.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}

function sectionId(title: string) {
  return title
    .toLowerCase()
    .replace(/^\d+\.\s*/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}
