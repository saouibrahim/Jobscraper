import {
  Bot,
  BriefcaseBusiness,
  Globe2,
  KanbanSquare,
  Radar,
  ShieldCheck,
  Sparkles,
  Workflow
} from "lucide-react";
import Link from "next/link";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { publicPageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  return publicPageMetadata("about", await getLocale(), "/about");
}

export default async function AboutPage() {
  const t = await getTranslations("AboutPage");

  // Icons are bound per card. They used to be chosen by comparing the label to
  // an English string, which stopped matching once the labels were translated.
  const cards = [
    { icon: BriefcaseBusiness, title: t("cards.listingsTitle"), body: t("cards.listingsBody") },
    { icon: Sparkles, title: t("cards.cvTitle"), body: t("cards.cvBody") },
    { icon: KanbanSquare, title: t("cards.pipelineTitle"), body: t("cards.pipelineBody") },
    { icon: Radar, title: t("cards.sourcingTitle"), body: t("cards.sourcingBody") }
  ];

  const values = [
    { icon: Globe2, title: t("values.localTitle"), body: t("values.localBody") },
    { icon: Bot, title: t("values.practicalTitle"), body: t("values.practicalBody") },
    { icon: Workflow, title: t("values.trackingTitle"), body: t("values.trackingBody") },
    { icon: ShieldCheck, title: t("values.trustTitle"), body: t("values.trustBody") }
  ];

  return (
    <main className="min-h-screen bg-background text-foreground">
      <SiteHeader />

      <section className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -top-56 h-[32rem] bg-[radial-gradient(52%_60%_at_50%_44%,hsl(var(--primary)/0.09),transparent_70%)]"
        />
        <div className="relative mx-auto grid max-w-6xl gap-14 px-4 pt-20 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:px-8">
          <div>
            <p className="text-sm font-medium text-deep-blue">{t("eyebrow")}</p>
            <h1 className="mt-4 text-4xl font-semibold tracking-tightest sm:text-[3.25rem] sm:leading-[1.06]">
              {t("title")}
            </h1>
            <p className="mt-6 text-lg leading-relaxed text-muted-foreground">{t("body")}</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/signup">{t("startFree")}</Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/contact">{t("contact")}</Link>
              </Button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {cards.map((card) => {
              const Icon = card.icon;
              return (
                <Card key={card.title} className="p-6">
                  <span className="grid size-10 place-items-center rounded-xl border border-accent-border bg-accent text-accent-foreground">
                    <Icon className="size-[18px]" aria-hidden="true" />
                  </span>
                  <h2 className="mt-5 font-medium tracking-tight">{card.title}</h2>
                  <p className="mt-2 text-[14.5px] leading-relaxed text-muted-foreground">
                    {card.body}
                  </p>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-24 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-deep-blue">{t("principles")}</p>
          <h2 className="mt-4 text-3xl font-semibold tracking-tighter sm:text-[2.5rem] sm:leading-[1.1]">
            {t("principlesTitle")}
          </h2>
        </div>
        <div className="mt-12 grid gap-5 md:grid-cols-2">
          {values.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.title} className="p-8">
                <span className="grid size-11 place-items-center rounded-xl border border-accent-border bg-accent text-accent-foreground">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-6 text-xl font-medium tracking-tight">{item.title}</h3>
                <p className="mt-3 leading-relaxed text-muted-foreground">{item.body}</p>
              </Card>
            );
          })}
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
