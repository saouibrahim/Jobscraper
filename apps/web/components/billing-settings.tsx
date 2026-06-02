"use client";

import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, CircleAlert, CreditCard, ExternalLink, Receipt, ShieldCheck } from "lucide-react";

import {
  createBillingCheckout,
  createBillingPortal,
  getProfile,
  getTenant,
  type TenantPlan,
  type TenantRecord
} from "@/lib/client-api";
import { customerSafeErrorMessage, errorDetail, reportSupportEvent } from "@/lib/support";

const plans: Array<{
  id: TenantPlan;
  name: string;
  price: string;
  description: string;
  features: string[];
  highlighted?: boolean;
}> = [
  {
    id: "starter",
    name: "Starter",
    price: "$19",
    description: "For one job seeker running a focused search.",
    features: ["3 active sources", "250 listings per month", "CV analysis", "Application pipeline"]
  },
  {
    id: "growth",
    name: "Pro",
    price: "$49",
    description: "For active searches across several markets.",
    highlighted: true,
    features: ["10 active sources", "2,500 listings per month", "AI job scoring", "Priority support"]
  },
  {
    id: "scale",
    name: "Team",
    price: "$149",
    description: "For coaches, schools, and small placement teams.",
    features: ["Shared pipelines", "Team accounts", "Admin controls", "Custom source setup"]
  }
];

const statusLabels: Record<string, string> = {
  active: "Active",
  trialing: "Trial",
  suspended: "Suspended"
};

export function BillingSettingsPanel() {
  const [tenant, setTenant] = useState<TenantRecord | null>(null);
  const [userEmail, setUserEmail] = useState<string | undefined>();
  const [busyPlan, setBusyPlan] = useState<TenantPlan | null>(null);
  const [isPortalLoading, setIsPortalLoading] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const currentPlan = useMemo(() => {
    return plans.find((plan) => plan.id === tenant?.plan) ?? plans[0];
  }, [tenant?.plan]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const profileResponse = await getProfile();
        if (cancelled) {
          return;
        }
        setUserEmail(profileResponse.email);
        const tenantResponse = await getTenant(profileResponse.tenant_id);
        if (!cancelled) {
          setTenant(tenantResponse);
        }
      } catch (error) {
        if (!cancelled) {
          void reportSupportEvent({
            type: "error",
            title: "Billing settings load failed",
            message: errorDetail(error),
            severity: "medium"
          });
          setNotice({ type: "error", message: customerSafeErrorMessage });
        }
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  async function startCheckout(plan: TenantPlan) {
    if (busyPlan) {
      return;
    }
    setNotice(null);
    setBusyPlan(plan);
    try {
      const origin = window.location.origin;
      const checkout = await createBillingCheckout({
        plan,
        seats: 1,
        success_url: `${origin}/app/settings?checkout=success`,
        cancel_url: `${origin}/app/settings?checkout=cancelled`
      });
      window.location.assign(checkout.checkout_url);
    } catch (error) {
      void reportSupportEvent({
        type: "error",
        title: "Stripe checkout failed",
        message: errorDetail(error),
        severity: "high",
        userEmail,
        context: { plan, tenantId: tenant?.id }
      });
      setNotice({ type: "error", message: customerSafeErrorMessage });
      setBusyPlan(null);
    }
  }

  async function openPortal() {
    if (isPortalLoading) {
      return;
    }
    setNotice(null);
    setIsPortalLoading(true);
    try {
      const portal = await createBillingPortal({
        return_url: `${window.location.origin}/app/settings`
      });
      window.location.assign(portal.portal_url);
    } catch (error) {
      void reportSupportEvent({
        type: "error",
        title: "Stripe portal failed",
        message: errorDetail(error),
        severity: "medium",
        userEmail,
        context: { tenantId: tenant?.id }
      });
      setNotice({ type: "error", message: customerSafeErrorMessage });
      setIsPortalLoading(false);
    }
  }

  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-soft">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Billing</p>
          <h2 className="mt-1 text-lg font-semibold tracking-normal">Subscription and plan limits</h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
            Upgrade through Stripe Checkout, manage invoices in the Stripe portal, and keep scraping limits predictable as usage grows.
          </p>
        </div>

        <div className="rounded-lg border border-border bg-background p-4 lg:min-w-72">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Receipt className="h-4 w-4 text-primary" aria-hidden="true" />
            Current subscription
          </div>
          <div className="mt-3 flex items-end justify-between gap-3">
            <div>
              <p className="text-2xl font-semibold">{currentPlan.name}</p>
              <p className="text-xs text-muted-foreground">
                {tenant ? statusLabels[tenant.status] ?? tenant.status : "Loading"}
              </p>
            </div>
            <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              {currentPlan.price}/mo
            </span>
          </div>
          {tenant?.current_period_end ? (
            <p className="mt-3 text-xs text-muted-foreground">
              Current period ends {new Date(tenant.current_period_end).toLocaleDateString()}
            </p>
          ) : null}
          <button
            type="button"
            onClick={openPortal}
            disabled={!tenant?.stripe_customer_id || isPortalLoading}
            className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
          >
            <CreditCard className="h-4 w-4" aria-hidden="true" />
            {isPortalLoading ? "Opening..." : "Manage billing"}
          </button>
        </div>
      </div>

      {notice ? (
        <div
          className={`mt-4 flex gap-2 rounded-lg border p-3 text-sm ${
            notice.type === "error"
              ? "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300"
              : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
          }`}
        >
          {notice.type === "error" ? (
            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{notice.message}</span>
        </div>
      ) : null}

      <div className="mt-5 grid gap-3 lg:grid-cols-3">
        {plans.map((plan) => {
          const isCurrent = tenant?.plan === plan.id;
          return (
            <article
              key={plan.id}
              className={`rounded-lg border p-5 ${
                plan.highlighted ? "border-primary bg-primary/10" : "border-border bg-background"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold">{plan.name}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{plan.description}</p>
                </div>
                {isCurrent ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Current
                  </span>
                ) : null}
              </div>

              <div className="mt-4 flex items-end gap-1">
                <span className="text-3xl font-semibold">{plan.price}</span>
                <span className="pb-1 text-sm text-muted-foreground">/month</span>
              </div>

              <button
                type="button"
                onClick={() => startCheckout(plan.id)}
                disabled={busyPlan !== null || isCurrent}
                className={`mt-5 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg px-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${
                  plan.highlighted
                    ? "bg-primary text-primary-foreground"
                    : "border border-border bg-card text-foreground"
                }`}
              >
                {busyPlan === plan.id ? "Opening..." : isCurrent ? "Current plan" : "Choose plan"}
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </button>

              <div className="mt-5 grid gap-2">
                {plan.features.map((feature) => (
                  <div key={feature} className="flex gap-2 text-sm text-muted-foreground">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    {feature}
                  </div>
                ))}
              </div>
            </article>
          );
        })}
      </div>

      <p className="mt-4 text-xs leading-5 text-muted-foreground">
        Stripe handles card details, invoices, tax settings, failed payment recovery, cancellations, and receipt delivery. JobScraper only stores the Stripe customer and subscription IDs needed to keep the account plan in sync.
      </p>
    </section>
  );
}
