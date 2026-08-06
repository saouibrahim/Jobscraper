import { ArrowRight, CheckCircle2, KanbanSquare, Radar, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import { LandingDemo } from "@/components/landing-demo";
import { MotionReveal, MotionStagger, MotionStaggerItem } from "@/components/motion-primitives";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, Panel } from "@/components/ui/card";
import { publicPageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  return publicPageMetadata("home", await getLocale(), "/");
}

/**
 * Illustrative rows for the workspace panel. Companies are real boards JobScraper
 * reads; the scores stand in for a signed-in user's own CV match. The live,
 * genuinely fetched listings are in <LandingDemo/> further down the page.
 */
const PANEL_ROWS = [
  { role: "Software Engineer", company: "360Learning", place: "Paris, Remote", fit: 96 },
  { role: "Backend Developer", company: "Qonto", place: "Paris", fit: 91 },
  { role: "Product Engineer", company: "Linear", place: "Remote", fit: 88 },
  { role: "Data Analyst", company: "France Travail", place: "Lyon", fit: 84 },
  { role: "Full Stack Engineer", company: "Datadog", place: "Paris", fit: 79 }
];

/** Source families JobScraper genuinely reads, shown as the discovery card's evidence. */
const SCAN_ROWS = [
  { name: "France Travail", kind: "official API" },
  { name: "Adzuna · Reed · Jooble", kind: "official API" },
  { name: "USAJOBS", kind: "official API" },
  { name: "Greenhouse · Lever · Ashby", kind: "ATS feed" },
  { name: "Remotive · Remote OK · Jobicy", kind: "remote feed" }
];

const SOURCES = [
  "France Travail",
  "Adzuna",
  "Reed",
  "USAJOBS",
  "Jooble",
  "Greenhouse",
  "Lever",
  "Ashby",
  "Remotive"
];

export default async function Home() {
  const t = await getTranslations("Home");

  const capabilities = [
    { icon: Sparkles, title: t("capabilities.matchingTitle"), body: t("capabilities.matchingBody") },
    {
      icon: KanbanSquare,
      title: t("capabilities.assistantTitle"),
      body: t("capabilities.assistantBody")
    }
  ];
  /** Each point states something the visitor can confirm from this page or the product itself. */
  const proofPoints = [
    { title: t("proof.title1"), body: t("proof.body1"), check: t("proof.check1") },
    { title: t("proof.title2"), body: t("proof.body2"), check: t("proof.check2") },
    { title: t("proof.title3"), body: t("proof.body3"), check: t("proof.check3") },
    { title: t("proof.title4"), body: t("proof.body4"), check: t("proof.check4") }
  ];
  const workflow = [
    t("workflow.step1"),
    t("workflow.step2"),
    t("workflow.step3"),
    t("workflow.step4"),
    t("workflow.step5")
  ];

  return (
    <main className="min-h-screen bg-background text-foreground">
      <SiteHeader />

      <section className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -top-56 h-[38rem] bg-[radial-gradient(58%_66%_at_50%_42%,var(--hero-wash),transparent_70%)]"
        />

        <div className="relative mx-auto max-w-3xl px-4 pt-20 text-center sm:px-6 lg:px-8">
          <MotionReveal distance={10} visibleInitially>
            <Badge live>{t("badge")}</Badge>
            <h1 className="mt-6 text-[2.75rem] font-semibold leading-[1.04] tracking-tightest sm:text-6xl lg:text-[4.25rem]">
              {t("title")}
            </h1>
            <p className="mx-auto mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">
              {t("description")}
            </p>
            <div className="mt-9 flex flex-wrap justify-center gap-3">
              <Button asChild size="lg">
                <Link href="/signup">
                  {t("startFree")}
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="#demo">{t("seeLive")}</Link>
              </Button>
            </div>
            <p className="mt-5 text-[13.5px] text-muted-foreground/80">{t("assurance")}</p>
          </MotionReveal>
        </div>

        <MotionReveal
          className="relative mx-auto mt-16 max-w-7xl px-4 sm:px-6 lg:px-8"
          distance={12}
        >
          {/* Both cards straddle an edge the panel leaves empty: the chrome bar's
              right end, and the panel's bottom rule. Anywhere else covers a row. */}
          <StatCard
            className="-top-7 right-12 hidden lg:block"
            label={t("stats.sourcesLabel")}
            value={t("stats.sourcesValue")}
          />
          <StatCard
            className="-bottom-7 left-12 hidden lg:block"
            label={t("stats.cadenceLabel")}
            value={t("stats.cadenceValue")}
          />

          <Panel>
            <div className="flex items-center gap-2 border-b border-border bg-muted/40 px-5 py-3">
              <span className="size-2.5 rounded-full bg-border" />
              <span className="size-2.5 rounded-full bg-border" />
              <span className="size-2.5 rounded-full bg-border" />
              <span className="ml-3 rounded-lg bg-muted px-3 py-1 font-mono text-[11.5px] text-muted-foreground">
                jobscraper.app/workspace/listings
              </span>
            </div>

            <div className="grid sm:grid-cols-[13rem_1fr]">
              <aside className="hidden border-r border-border bg-muted/25 p-4 sm:block">
                <p className="px-2.5 pb-3 text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
                  {t("panel.workspace")}
                </p>
                <nav className="grid gap-0.5 text-[13.5px]">
                  <span className="rounded-lg bg-accent px-2.5 py-2 font-medium text-accent-foreground">
                    {t("panel.listings")}
                  </span>
                  <span className="px-2.5 py-2 text-muted-foreground">{t("panel.tracker")}</span>
                  <span className="px-2.5 py-2 text-muted-foreground">{t("panel.cvStudio")}</span>
                  <span className="px-2.5 py-2 text-muted-foreground">{t("panel.preferences")}</span>
                  <span className="px-2.5 py-2 text-muted-foreground">{t("panel.sources")}</span>
                </nav>
              </aside>

              <div>
                <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
                  <div className="flex items-center gap-2.5">
                    <p className="font-medium tracking-tight">{t("panel.title")}</p>
                    <Badge variant="neutral" size="sm">
                      {t("panel.example")}
                    </Badge>
                  </div>
                  <Badge variant="neutral" size="sm" className="hidden sm:inline-flex">
                    {t("panel.rankedBy")}
                  </Badge>
                </div>
                <ul>
                  {PANEL_ROWS.map((row) => (
                    <li
                      key={row.role}
                      className="flex items-center justify-between gap-4 border-b border-border px-5 py-4 last:border-b-0"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[14.5px] font-medium tracking-tight">{row.role}</p>
                        <p className="mt-0.5 truncate text-[12.5px] text-muted-foreground">
                          {row.company} · {row.place}
                        </p>
                      </div>
                      <Badge
                        variant={row.fit >= 85 ? "success" : "neutral"}
                        size="sm"
                        className="shrink-0 font-mono"
                      >
                        {row.fit}%
                      </Badge>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </Panel>
        </MotionReveal>
      </section>

      <LandingDemo />

      <section className="mx-auto max-w-7xl px-4 py-20 text-center sm:px-6 lg:px-8">
        <p className="text-sm text-muted-foreground">{t("sourcesStrip")}</p>
        <MotionStagger className="mt-6 flex flex-wrap justify-center gap-2.5">
          {SOURCES.map((source) => (
            <MotionStaggerItem key={source}>
              <span className="inline-flex items-center rounded-full border border-border bg-card px-4 py-2 text-[13.5px] text-foreground/80 shadow-1">
                {source}
              </span>
            </MotionStaggerItem>
          ))}
        </MotionStagger>
      </section>

      <section className="border-y border-border bg-muted/30">
        <div className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
          <MotionReveal className="max-w-2xl">
            <Badge variant="neutral">{t("proof.eyebrow")}</Badge>
            <h2 className="mt-6 text-balance text-4xl font-semibold tracking-tighter sm:text-[3rem] sm:leading-[1.08]">
              {t("proof.title")}
            </h2>
            <p className="mt-5 text-lg leading-relaxed text-muted-foreground">{t("proof.body")}</p>
          </MotionReveal>

          <MotionStagger className="mt-12 grid gap-5 sm:grid-cols-2">
            {proofPoints.map((point) => (
              <MotionStaggerItem key={point.title}>
                <Card className="flex h-full flex-col gap-4 p-8">
                  <h3 className="text-xl font-medium tracking-tighter">{point.title}</h3>
                  <p className="leading-relaxed text-muted-foreground">{point.body}</p>
                  <p className="mt-auto flex items-start gap-2.5 border-t border-border pt-4 text-[13px] leading-relaxed text-muted-foreground">
                    <CheckCircle2
                      className="mt-px size-4 shrink-0 text-success"
                      aria-hidden="true"
                    />
                    <span>
                      <span className="font-medium text-foreground/80">
                        {t("proof.verifyLabel")}
                      </span>{" "}
                      — {point.check}
                    </span>
                  </p>
                </Card>
              </MotionStaggerItem>
            ))}
          </MotionStagger>

          <MotionReveal>
            <p className="mt-8 text-[13.5px] text-muted-foreground/80">{t("proof.footnote")}</p>
          </MotionReveal>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
        <MotionReveal className="max-w-2xl">
          <h2 className="text-balance text-4xl font-semibold tracking-tighter sm:text-[3rem] sm:leading-[1.08]">
            {t("progressTitle")}
          </h2>
          <p className="mt-5 text-lg leading-relaxed text-muted-foreground">{t("progressBody")}</p>
        </MotionReveal>

        <div className="mt-12 grid gap-5 lg:grid-cols-[1.35fr_1fr]">
          <MotionReveal>
            <Card className="flex h-full flex-col justify-between gap-10 p-8">
              <div>
                <IconTile icon={Radar} />
                <h3 className="mt-6 text-2xl font-medium tracking-tighter">
                  {t("capabilities.discoveryTitle")}
                </h3>
                <p className="mt-3 leading-relaxed text-muted-foreground">
                  {t("capabilities.discoveryBody")}
                </p>
              </div>
              <ul aria-hidden="true" className="grid gap-2">
                {SCAN_ROWS.map((row) => (
                  <li
                    key={row.name}
                    className="flex items-center justify-between gap-4 rounded-xl border border-border bg-muted/40 px-4 py-3"
                  >
                    <span className="truncate text-[13.5px] text-foreground/80">{row.name}</span>
                    <span className="shrink-0 font-mono text-[11.5px] text-success">{row.kind}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </MotionReveal>

          <MotionStagger className="grid gap-5">
            {capabilities.map((item) => (
              <MotionStaggerItem key={item.title}>
                <Card className="h-full p-8">
                  <IconTile icon={item.icon} />
                  <h3 className="mt-6 text-2xl font-medium tracking-tighter">{item.title}</h3>
                  <p className="mt-3 leading-relaxed text-muted-foreground">{item.body}</p>
                </Card>
              </MotionStaggerItem>
            ))}
          </MotionStagger>

          <MotionReveal className="lg:col-span-2">
            <Card className="grid gap-6 p-8 sm:grid-cols-[auto_1fr] sm:items-center sm:gap-10">
              <IconTile icon={ShieldCheck} />
              <div>
                <h3 className="text-2xl font-medium tracking-tighter">
                  {t("capabilities.responsibleTitle")}
                </h3>
                <p className="mt-3 max-w-3xl leading-relaxed text-muted-foreground">
                  {t("capabilities.responsibleBody")}
                </p>
              </div>
            </Card>
          </MotionReveal>
        </div>
      </section>

      <section className="border-t border-border bg-muted/30">
        <div className="mx-auto grid max-w-7xl gap-14 px-4 py-24 sm:px-6 lg:grid-cols-[0.85fr_1.15fr] lg:px-8">
          <MotionReveal>
            <h2 className="text-balance text-4xl font-semibold tracking-tighter sm:text-[3rem] sm:leading-[1.08]">
              {t("workflow.title")}
            </h2>
            <p className="mt-5 text-lg leading-relaxed text-muted-foreground">{t("workflow.body")}</p>
          </MotionReveal>

          <MotionStagger className="grid">
            {workflow.map((item, index) => (
              <MotionStaggerItem key={item}>
                <div className="grid grid-cols-[2rem_1fr] items-start gap-5 border-b border-border py-5 last:border-b-0">
                  <span
                    className={`grid size-8 place-items-center rounded-lg border font-mono text-[12px] ${
                      index === 0
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card text-muted-foreground shadow-1"
                    }`}
                  >
                    {index + 1}
                  </span>
                  <p className="pt-1 leading-relaxed">{item}</p>
                </div>
              </MotionStaggerItem>
            ))}
          </MotionStagger>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
        <Card className="flex flex-col items-center gap-7 px-6 py-16 text-center">
          <CheckCircle2 className="size-8 text-primary" aria-hidden="true" />
          <h2 className="max-w-2xl text-balance text-4xl font-semibold tracking-tighter sm:text-[3rem] sm:leading-[1.08]">
            {t("closingTitle")}
          </h2>
          <p className="max-w-lg text-lg leading-relaxed text-muted-foreground">
            {t("closingBody")}
          </p>
          <Button asChild size="lg">
            <Link href="/signup">
              {t("startFree")}
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
          <p className="text-[13.5px] text-muted-foreground/80">{t("assurance")}</p>
        </Card>
      </section>

      <SiteFooter />
    </main>
  );
}

function IconTile({ icon: Icon }: { icon: typeof Radar }) {
  return (
    <span className="grid size-11 place-items-center rounded-xl border border-accent-border bg-accent text-accent-foreground">
      <Icon className="size-5" aria-hidden="true" />
    </span>
  );
}

function StatCard({
  className,
  label,
  value
}: {
  className?: string;
  label: string;
  value: string;
}) {
  return (
    <div
      className={`absolute z-10 rounded-2xl border border-border bg-card px-4 py-3 shadow-3 ${className}`}
    >
      <p className="text-[11.5px] text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-semibold tracking-tighter">{value}</p>
    </div>
  );
}
