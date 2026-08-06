import { ArrowRight, CheckCircle2, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatPlanPrice } from "@/lib/pricing";
import { publicPageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  return publicPageMetadata("pricing", await getLocale(), "/pricing");
}

export default async function PricingPage() {
  const t = await getTranslations("Pricing");
  const locale = await getLocale();
  const plans = [
    {
      name: t("free"),
      price: formatPlanPrice(locale, "starter"),
      description: t("freeBody"),
      cta: t("startFree"),
      href: "/signup",
      // The Application Tracker was advertised here and is Pro-gated in the
      // API, so this page promised free users a 403. It now states the free
      // listing cap instead, which is the honest shape of the tier: a good
      // preview, not a smaller version of everything.
      features: [
        t("features.locationCoverage"),
        t("features.freeStarts"),
        t("features.cvMatching"),
        t("features.inboxPipeline"),
        t("features.freeListingCap"),
        t("features.manualSearch")
      ]
    },
    {
      name: t("pro"),
      price: formatPlanPrice(locale, "growth"),
      description: t("proBody"),
      cta: t("choosePro"),
      href: "/signup",
      highlighted: true,
      features: [
        t("features.fullListings"),
        t("features.pipeline"),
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

  const comparison = [
    { label: t("compare.row1"), free: t("compare.row1Free"), pro: t("compare.row1Pro") },
    { label: t("compare.row2"), free: t("compare.row2Free"), pro: t("compare.row2Pro") },
    { label: t("compare.row3"), free: t("compare.row3Free"), pro: t("compare.row3Pro") },
    { label: t("compare.row4"), free: t("compare.row4Free"), pro: t("compare.row4Pro") }
  ];

  return (
    <main className="min-h-screen bg-background text-foreground">
      <SiteHeader />

      <section className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -top-56 h-[32rem] bg-[radial-gradient(52%_60%_at_50%_44%,var(--hero-wash),transparent_70%)]"
        />
        <div className="relative mx-auto max-w-7xl px-4 pt-20 text-center sm:px-6 lg:px-8">
          <h1 className="mx-auto max-w-3xl text-balance text-4xl font-semibold tracking-tightest sm:text-[3.25rem] sm:leading-[1.06]">
            {t("title")}
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground">
            {t("body")}
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid items-start gap-5 lg:grid-cols-3">
          {plans.map((plan) => (
            <Card
              key={plan.name}
              className={`flex flex-col p-8 ${
                plan.highlighted ? "border-primary/40 shadow-3 ring-1 ring-primary/15" : ""
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-xl font-medium tracking-tight">{plan.name}</h2>
                {plan.highlighted ? (
                  <Badge size="sm">
                    <Sparkles className="size-3.5" aria-hidden="true" />
                    {t("popular")}
                  </Badge>
                ) : null}
              </div>

              <p className="mt-3 text-[14.5px] leading-relaxed text-muted-foreground">
                {plan.description}
              </p>

              <div className="mt-7 flex items-end gap-1.5">
                <span className="text-5xl font-semibold tracking-tightest">{plan.price}</span>
                <span className="pb-2 text-sm text-muted-foreground">
                  {plan.price === t("custom") ? "" : t("perMonth")}
                </span>
              </div>

              <Button
                asChild
                size="lg"
                variant={plan.highlighted ? "primary" : "outline"}
                // French CTAs run long enough to clip against the button's
                // default nowrap, so this one is allowed to wrap.
                className="mt-7 h-auto min-h-12 w-full whitespace-normal py-2.5 text-center"
              >
                <Link href={plan.href}>
                  {plan.cta}
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>

              <div className="mt-8 grid gap-3.5 border-t border-border pt-7">
                {plan.features.map((feature) => (
                  <div key={feature} className="flex gap-2.5 text-[14.5px] text-muted-foreground">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    {feature}
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>

        {/* The three cards list what each plan has; only a side-by-side says what
            free actually costs you. Every figure here is a real limit in the API. */}
        <Card className="mt-6 p-8">
          <h2 className="text-2xl font-medium tracking-tighter">{t("compare.title")}</h2>
          <p className="mt-3 max-w-3xl leading-relaxed text-muted-foreground">
            {t("compare.body")}
          </p>

          <div className="mt-8 overflow-x-auto">
            <table className="w-full min-w-[34rem] border-collapse text-left text-[14.5px]">
              <thead>
                <tr className="border-b border-border">
                  <th scope="col" className="pb-3 pr-4 font-medium tracking-tight">
                    <span className="sr-only">{t("compare.title")}</span>
                  </th>
                  <th
                    scope="col"
                    className="pb-3 pr-4 font-medium tracking-tight text-muted-foreground"
                  >
                    {t("compare.columnFree")}
                  </th>
                  <th scope="col" className="pb-3 font-medium tracking-tight text-primary">
                    {t("compare.columnPro")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {comparison.map((row) => (
                  <tr key={row.label} className="border-b border-border last:border-b-0">
                    <th
                      scope="row"
                      className="py-4 pr-4 align-top font-medium tracking-tight text-foreground"
                    >
                      {row.label}
                    </th>
                    <td className="py-4 pr-4 align-top text-muted-foreground">{row.free}</td>
                    <td className="py-4 align-top text-foreground">{row.pro}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="mt-7 border-t border-border pt-6 text-[15px] leading-relaxed">
            {t("compare.kicker")}
          </p>
        </Card>

        <Card className="mt-6 p-8">
          <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="flex items-center gap-2 font-medium tracking-tight">
                <ShieldCheck className="size-4 text-primary" aria-hidden="true" />
                {t("fairUsage")}
              </div>
              <p className="mt-2 max-w-3xl text-[14.5px] leading-relaxed text-muted-foreground">
                {t("fairUsageBody")}
              </p>
            </div>
            <Button asChild variant="outline" className="w-fit shrink-0">
              <Link href="/refund-policy">{t("refundPolicy")}</Link>
            </Button>
          </div>
        </Card>
      </section>

      <SiteFooter />
    </main>
  );
}
