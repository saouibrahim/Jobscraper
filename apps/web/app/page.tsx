import {
  ArrowRight,
  BellRing,
  BriefcaseBusiness,
  CheckCircle2,
  FileSearch,
  KanbanSquare,
  MapPin,
  Radar,
  ShieldCheck,
  Sparkles,
  Target
} from "lucide-react";
import Link from "next/link";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import { LandingDemo } from "@/components/landing-demo";
import {
  MotionCard,
  MotionReveal,
  MotionStagger,
  MotionStaggerItem
} from "@/components/motion-primitives";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { publicPageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  return publicPageMetadata("home", await getLocale(), "/");
}

export default async function Home() {
  const t = await getTranslations("Home");
  const metrics = [
    { label: t("metrics.sources"), value: "40+" },
    { label: t("metrics.cadence"), value: "5h" },
    { label: t("metrics.ranking"), value: t("metrics.cvAware") }
  ];
  const capabilities = [
    { icon: Radar, title: t("capabilities.discoveryTitle"), body: t("capabilities.discoveryBody") },
    { icon: Sparkles, title: t("capabilities.matchingTitle"), body: t("capabilities.matchingBody") },
    { icon: KanbanSquare, title: t("capabilities.assistantTitle"), body: t("capabilities.assistantBody") },
    { icon: ShieldCheck, title: t("capabilities.responsibleTitle"), body: t("capabilities.responsibleBody") }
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

      <section className="relative min-h-[82svh] overflow-hidden border-b border-navy bg-navy text-white">
        <HeroCrawlerScene
          cvScoreLabel={t("crawler.cvScore")}
          locationLabel={t("crawler.location")}
          strongFitsLabel={t("crawler.strongFits")}
          productEngineerLabel={t("crawler.productEngineer")}
          backendDeveloperLabel={t("crawler.backendDeveloper")}
          dataAnalystLabel={t("crawler.dataAnalyst")}
          companyCareersLabel={t("crawler.companyCareers")}
        />
        <div className="hidden" aria-hidden="true">
          <div className="absolute left-1/2 top-12 w-[1120px] max-w-[92vw] -translate-x-1/2 rounded-lg border border-border bg-card shadow-panel">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <BriefcaseBusiness className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-semibold">{t("hiddenDemo.commandCenter")}</p>
                  <p className="text-xs text-muted-foreground">{t("hiddenDemo.search")}</p>
                </div>
              </div>
              <div className="hidden items-center gap-2 md:flex">
                <span className="rounded-full bg-accent/10 px-3 py-1 text-xs font-semibold text-accent">
                  {t("hiddenDemo.newRoles")}
                </span>
                <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                  {t("hiddenDemo.highMatches")}
                </span>
              </div>
            </div>
            <div className="grid gap-4 p-5 lg:grid-cols-[1.2fr_0.8fr]">
              <div className="grid gap-3">
                {[
                  [t("hiddenDemo.seniorProductEngineer"), "Mistral AI", "96%", t("hiddenDemo.companyPage")],
                  [t("hiddenDemo.fullStackEngineer"), "Qonto", "93%", "Welcome to the Jungle"],
                  [t("hiddenDemo.backendPlatformEngineer"), "Doctolib", "89%", "APEC"]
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
                    {t("hiddenDemo.cvAnalysis")}
                  </div>
                  <p className="mt-3 text-3xl font-semibold">87</p>
                  <p className="mt-1 text-xs text-muted-foreground">{t("hiddenDemo.profileAdvice")}</p>
                </div>
                <div className="rounded-lg border border-border bg-background p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <BellRing className="h-4 w-4 text-accent" />
                    {t("hiddenDemo.followUpQueue")}
                  </div>
                  <div className="mt-3 grid gap-2 text-xs text-muted-foreground">
                    <span>{t("hiddenDemo.interviews")}</span>
                    <span>{t("hiddenDemo.checkIns")}</span>
                    <span>{t("hiddenDemo.savedRoles")}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="relative mx-auto flex min-h-[82svh] min-w-0 max-w-7xl flex-col justify-center px-4 pb-16 pt-20 sm:px-6 lg:px-8">
          <MotionReveal className="w-full min-w-0 max-w-3xl" distance={12} visibleInitially>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">{t("eyebrow")}</p>
            <h1 className="mt-4 text-5xl font-semibold tracking-normal text-white sm:text-6xl lg:text-7xl">
              JobScraper
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-8 text-white/75">
              {t("description")}
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/signup"
                className="inline-flex h-12 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-soft transition hover:bg-primary-hover"
              >
                {t("startFree")}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="#demo"
                className="inline-flex h-12 items-center gap-2 rounded-lg border border-white/20 bg-white/5 px-5 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                {t("tryDemo")}
              </Link>
            </div>
          </MotionReveal>

          <MotionStagger className="mt-12 grid max-w-2xl gap-3 sm:grid-cols-3">
            {metrics.map((metric) => (
              <MotionStaggerItem key={metric.label}>
                <div className="border-l-2 border-accent bg-white/5 px-4 py-3 backdrop-blur">
                  <p className="text-2xl font-semibold">{metric.value}</p>
                  <p className="mt-1 text-xs text-white/65">{metric.label}</p>
                </div>
              </MotionStaggerItem>
            ))}
          </MotionStagger>
        </div>
      </section>

      <LandingDemo />

      <section className="bg-background">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <MotionReveal className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">{t("progressEyebrow")}</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-normal sm:text-4xl">{t("progressTitle")}</h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
              {t("progressBody")}
            </p>
          </MotionReveal>
          <MotionStagger className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {capabilities.map((item) => {
              const Icon = item.icon;
              return (
                <MotionStaggerItem key={item.title}>
                  <MotionCard className="h-full rounded-lg border border-border bg-card p-5 shadow-soft">
                    <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h3 className="mt-4 text-base font-semibold">{item.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.body}</p>
                  </MotionCard>
                </MotionStaggerItem>
              );
            })}
          </MotionStagger>
        </div>
      </section>

      <section className="border-t border-border bg-card">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-[0.85fr_1.15fr] lg:px-8">
          <MotionReveal>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{t("workflow.eyebrow")}</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-normal">{t("workflow.title")}</h2>
          </MotionReveal>
          <MotionStagger className="grid gap-3">
            {workflow.map((item) => (
              <MotionStaggerItem key={item}>
                <div className="flex items-center gap-3 rounded-lg border border-border bg-background p-4 text-sm font-medium">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                  {item}
                </div>
              </MotionStaggerItem>
            ))}
          </MotionStagger>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}

function HeroCrawlerScene({
  cvScoreLabel,
  locationLabel,
  strongFitsLabel,
  productEngineerLabel,
  backendDeveloperLabel,
  dataAnalystLabel,
  companyCareersLabel
}: {
  cvScoreLabel: string;
  locationLabel: string;
  strongFitsLabel: string;
  productEngineerLabel: string;
  backendDeveloperLabel: string;
  dataAnalystLabel: string;
  companyCareersLabel: string;
}) {
  const jobCards = [
    { title: productEngineerLabel, source: companyCareersLabel, score: "96%", className: "crawler-job-card crawler-job-card-a" },
    { title: backendDeveloperLabel, source: "Welcome to the Jungle", score: "91%", className: "crawler-job-card crawler-job-card-b" },
    { title: dataAnalystLabel, source: "France Travail", score: "84%", className: "crawler-job-card crawler-job-card-c" }
  ];

  return (
    <div className="hero-crawler-scene" aria-hidden="true">
      <div className="crawler-grid" />
      <div className="crawler-radar crawler-radar-a" />
      <div className="crawler-radar crawler-radar-b" />
      <div className="crawler-thread crawler-thread-a" />
      <div className="crawler-thread crawler-thread-b" />

      <div className="crawler-suitcase">
        <div className="crawler-suitcase-handle" />
        <div className="crawler-suitcase-lock">
          <BriefcaseBusiness className="h-5 w-5" />
        </div>
        <div className="crawler-suitcase-lines">
          <span />
          <span />
          <span />
        </div>
      </div>

      <div className="crawler-spider">
        <span className="crawler-leg leg-1" />
        <span className="crawler-leg leg-2" />
        <span className="crawler-leg leg-3" />
        <span className="crawler-leg leg-4" />
        <span className="crawler-leg leg-5" />
        <span className="crawler-leg leg-6" />
        <span className="crawler-eye eye-1" />
        <span className="crawler-eye eye-2" />
      </div>

      {jobCards.map((card) => (
        <div key={card.title} className={card.className}>
          <div>
            <p>{card.title}</p>
            <span>{card.source}</span>
          </div>
          <strong>{card.score}</strong>
        </div>
      ))}

      <div className="crawler-signal signal-a">
        <FileSearch className="h-4 w-4" />
        {cvScoreLabel} 87
      </div>
      <div className="crawler-signal signal-b">
        <MapPin className="h-4 w-4" />
        {locationLabel}
      </div>
      <div className="crawler-signal signal-c">
        <Target className="h-4 w-4" />
        17 {strongFitsLabel}
      </div>
    </div>
  );
}
