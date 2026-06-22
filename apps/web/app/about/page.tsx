import { Bot, BriefcaseBusiness, Globe2, ShieldCheck, Sparkles, Workflow } from "lucide-react";
import Link from "next/link";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { publicPageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  return publicPageMetadata("about", await getLocale(), "/about");
}

export default async function AboutPage() {
  const t = await getTranslations("AboutPage");
  const values = [
    { icon: Globe2, title: t("values.localTitle"), body: t("values.localBody") },
    { icon: Bot, title: t("values.practicalTitle"), body: t("values.practicalBody") },
    { icon: Workflow, title: t("values.trackingTitle"), body: t("values.trackingBody") },
    { icon: ShieldCheck, title: t("values.trustTitle"), body: t("values.trustBody") }
  ];
  return (
    <main className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <section className="border-b border-border bg-card">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:px-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{t("eyebrow")}</p>
            <h1 className="mt-3 text-4xl font-semibold tracking-normal sm:text-5xl">{t("title")}</h1>
            <p className="mt-5 text-base leading-7 text-muted-foreground">
              {t("body")}
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/signup" className="inline-flex h-11 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-hover">
                {t("startFree")}
              </Link>
              <Link href="/contact" className="inline-flex h-11 items-center rounded-lg border border-border bg-background px-4 text-sm font-semibold">
                {t("contact")}
              </Link>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {[
              [t("cards.listingsTitle"), t("cards.listingsBody")],
              [t("cards.cvTitle"), t("cards.cvBody")],
              [t("cards.pipelineTitle"), t("cards.pipelineBody")],
              [t("cards.sourcingTitle"), t("cards.sourcingBody")]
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
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{t("principles")}</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-normal">{t("principlesTitle")}</h2>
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
