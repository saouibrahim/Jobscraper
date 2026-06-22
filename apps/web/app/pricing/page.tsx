import { ArrowRight, CheckCircle2, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { publicPageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  return publicPageMetadata("pricing", await getLocale(), "/pricing");
}

export default async function PricingPage() {
  const t = await getTranslations("Pricing");
  const plans = [
    {
      name: t("free"),
      price: "$0",
      description: t("freeBody"),
      cta: t("startFree"),
      href: "/signup",
      features: [
        t("features.locationCoverage"),
        t("features.freeStarts"),
        t("features.cvMatching"),
        t("features.inboxPipeline"),
        t("features.manualSearch")
      ]
    },
    {
      name: t("pro"),
      price: "$15",
      description: t("proBody"),
      cta: t("choosePro"),
      href: "/signup",
      highlighted: true,
      features: [
        t("features.monitoring"),
        t("features.broaderCoverage"),
        t("features.noAds"),
        t("features.cvScoring"),
        t("features.prioritySupport")
      ]
    },
    {
      name: t("enterprise"),
      price: t("custom"),
      description: t("enterpriseBody"),
      cta: t("discussEnterprise"),
      href: "/contact?topic=enterprise",
      features: [
        t("features.customCoverage"),
        t("features.sharedWorkflows"),
        t("features.adminControls"),
        t("features.priorityOnboarding"),
        t("features.customSupport")
      ]
    }
  ];
  return (
    <main className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <section className="border-b border-border bg-card">
        <div className="mx-auto max-w-7xl px-4 py-16 text-center sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{t("eyebrow")}</p>
          <h1 className="mx-auto mt-3 max-w-3xl text-4xl font-semibold tracking-normal sm:text-5xl">
            {t("title")}
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-muted-foreground">
            {t("body")}
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-4 lg:grid-cols-3">
          {plans.map((plan) => (
            <article
              key={plan.name}
              className={`rounded-lg border p-6 shadow-soft ${plan.highlighted ? "border-primary bg-primary/10" : "border-border bg-card"
                }`}
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-xl font-semibold">{plan.name}</h2>
                {plan.highlighted ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    {t("popular")}
                  </span>
                ) : null}
              </div>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">{plan.description}</p>
              <div className="mt-5 flex items-end gap-1">
                <span className="text-4xl font-semibold">{plan.price}</span>
                <span className="pb-1 text-sm text-muted-foreground">{plan.price === t("custom") ? "" : t("perMonth")}</span>
              </div>
              <Link
                href={plan.href}
                className={`mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold ${plan.highlighted
                    ? "bg-primary text-primary-foreground hover:bg-primary-hover"
                    : "border border-border bg-background text-foreground"
                  }`}
              >
                {plan.cta}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <div className="mt-6 grid gap-3">
                {plan.features.map((feature) => (
                  <div key={feature} className="flex gap-2 text-sm text-muted-foreground">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    {feature}
                  </div>
                ))}
              </div>
            </article>
          ))}
        </div>

        <section className="mt-8 rounded-lg border border-border bg-card p-5 shadow-soft">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold">
                <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                {t("fairUsage")}
              </div>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {t("fairUsageBody")}
              </p>
            </div>
            <Link href="/refund-policy" className="inline-flex h-10 w-fit items-center rounded-lg border border-border bg-background px-3 text-sm font-semibold">
              {t("refundPolicy")}
            </Link>
          </div>
        </section>
      </section>
      <SiteFooter />
    </main>
  );
}
