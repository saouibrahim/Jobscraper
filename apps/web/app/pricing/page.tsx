import { ArrowRight, CheckCircle2, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

const plans = [
  {
    name: "Free",
    price: "$0",
    description: "For one job seeker starting a structured search.",
    cta: "Start free",
    href: "/signup",
    features: ["Automatic location-based job coverage", "3 ad-supported scrape starts per 24 hours", "CV analysis and matching", "Listing inbox and application pipeline", "Manual searches whenever you need them"]
  },
  {
    name: "Pro",
    price: "$49",
    description: "For active searches across multiple markets.",
    cta: "Choose Pro",
    href: "/signup",
    highlighted: true,
    features: ["Automatic monitoring every 3 hours", "Broader market coverage as connectors are added", "No advertising", "CV-to-job scoring", "Priority support"]
  },
  {
    name: "Enterprise Solutions",
    price: "Custom",
    description: "For schools, academies, formation centers, and placement teams.",
    cta: "Discuss enterprise",
    href: "/contact?topic=enterprise",
    features: ["Custom market coverage", "Shared workflows", "Admin controls", "Priority onboarding", "Custom support"]
  }
];

export default function PricingPage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <section className="border-b border-border bg-card">
        <div className="mx-auto max-w-7xl px-4 py-16 text-center sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Pricing</p>
          <h1 className="mx-auto mt-3 max-w-3xl text-4xl font-semibold tracking-normal sm:text-5xl">
            Start simple, scale when your search gets serious.
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-muted-foreground">
            Free stays genuinely useful for testing and occasional searches. Pro is built for active job seekers who want continuous monitoring and apply to opportunities every day.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-4 lg:grid-cols-3">
          {plans.map((plan) => (
            <article
              key={plan.name}
              className={`rounded-lg border p-6 shadow-soft ${
                plan.highlighted ? "border-primary bg-primary/10" : "border-border bg-card"
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-xl font-semibold">{plan.name}</h2>
                {plan.highlighted ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    Popular
                  </span>
                ) : null}
              </div>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">{plan.description}</p>
              <div className="mt-5 flex items-end gap-1">
                <span className="text-4xl font-semibold">{plan.price}</span>
                <span className="pb-1 text-sm text-muted-foreground">{plan.price === "Custom" ? "" : "/month"}</span>
              </div>
              <Link
                href={plan.href}
                className={`mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold ${
                  plan.highlighted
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
                Fair usage and cancellation
              </div>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Plans can be cancelled from billing settings after Stripe is connected. Listing and AI limits protect platform cost while keeping the user experience predictable.
              </p>
            </div>
            <Link href="/refund-policy" className="inline-flex h-10 w-fit items-center rounded-lg border border-border bg-background px-3 text-sm font-semibold">
              Refund policy
            </Link>
          </div>
        </section>
      </section>
      <SiteFooter />
    </main>
  );
}
