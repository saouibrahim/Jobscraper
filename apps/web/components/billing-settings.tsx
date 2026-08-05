"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, CircleAlert, CreditCard, ExternalLink, FlaskConical, LoaderCircle, Receipt, ShieldCheck } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { useAppFeedback } from "@/components/app-feedback";
import {
  createBillingCheckout,
  createBillingPortal,
  getProfile,
  getTenant,
  updateOwnerTestingPlan,
  type TenantPlan,
  type TenantRecord
} from "@/lib/client-api";
import { errorDetail, reportSupportEvent } from "@/lib/support";
import { Card } from "@/components/ui/card";
import { formatPlanPrice } from "@/lib/pricing";

type PlanDefinition = {
  id: TenantPlan;
  name: string;
  price: string;
  description: string;
  features: string[];
  highlighted?: boolean;
};

export function BillingSettingsPanel() {
  const t = useTranslations("Billing");
  const locale = useLocale();
  const { notify } = useAppFeedback();
  const [tenant, setTenant] = useState<TenantRecord | null>(null);
  const [userEmail, setUserEmail] = useState<string | undefined>();
  const [busyPlan, setBusyPlan] = useState<TenantPlan | null>(null);
  const [testingPlanBusy, setTestingPlanBusy] = useState<"starter" | "growth" | null>(null);
  const [isPortalLoading, setIsPortalLoading] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const plans: PlanDefinition[] = [
    {
      id: "starter",
      name: t("free"),
      price: formatPlanPrice(locale, "starter"),
      description: t("freeBody"),
      // The Application Tracker used to be listed here. It is Pro-gated in the
      // API (`_require_application_tracker`), so every free tenant who believed
      // this card hit a 403 the moment they tried to use it.
      features: [
        t("features.manualSearch"),
        t("features.cvAnalysis"),
        t("features.inbox")
      ]
    },
    {
      id: "growth",
      name: t("pro"),
      price: formatPlanPrice(locale, "growth"),
      description: t("proBody"),
      highlighted: true,
      // Led by what actually differs. "The same product with fewer
      // restrictions" is a weak thing to charge for; the listing volume and the
      // tracker are the two things a free tenant genuinely cannot have.
      features: [
        t("features.fullListings"),
        t("features.pipeline"),
        t("features.monitoring"),
        t("features.coverage"),
        t("features.noAds"),
        t("features.prioritySupport")
      ]
    }
  ];
  const currentPlan =
    tenant?.plan === "scale"
      ? {
          id: "scale" as TenantPlan,
          name: t("enterprise"),
          price: t("custom"),
          description: t("customPlan"),
          features: []
        }
      : plans.find((plan) => plan.id === tenant?.plan) ?? plans[0];
  const statusLabels: Record<string, string> = {
    active: t("status.active"),
    trialing: t("status.trial"),
    suspended: t("status.suspended")
  };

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
          setNotice({ type: "error", message: t("genericError") });
        }
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [t]);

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
        success_url: `${origin}/workspace/settings?checkout=success`,
        cancel_url: `${origin}/workspace/settings?checkout=cancelled`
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
      setNotice({ type: "error", message: t("genericError") });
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
        return_url: `${window.location.origin}/workspace/settings`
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
      setNotice({ type: "error", message: t("genericError") });
      setIsPortalLoading(false);
    }
  }

  async function switchTestingPlan(plan: "starter" | "growth") {
    if (testingPlanBusy || tenant?.plan === plan) {
      return;
    }
    setTestingPlanBusy(plan);
    try {
      const updated = await updateOwnerTestingPlan(plan);
      setTenant(updated);
      notify({
        kind: "success",
        title: t("testingChanged"),
        message: t("testingChangedBody", { plan: plan === "growth" ? t("pro") : t("free") })
      });
    } catch (error) {
      void reportSupportEvent({
        type: "error",
        title: "Owner testing plan switch failed",
        message: errorDetail(error),
        severity: "high",
        userEmail,
        context: { plan, tenantId: tenant?.id }
      });
      notify({
        kind: "error",
        title: t("testingFailed"),
        message: t("genericError")
      });
    } finally {
      setTestingPlanBusy(null);
    }
  }

  return (
    <Card className="p-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h2 className="text-lg font-medium tracking-tight">{t("title")}</h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
            {t("body")}
          </p>
        </div>

        <div className="rounded-lg border border-border bg-background p-4 lg:min-w-72">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Receipt className="h-4 w-4 text-primary" aria-hidden="true" />
            {t("currentSubscription")}
          </div>
          <div className="mt-3 flex items-end justify-between gap-3">
            <div>
              <p className="text-2xl font-semibold">{currentPlan.name}</p>
              <p className="text-xs text-muted-foreground">
                {tenant ? planStatusLabel(tenant, statusLabels, t("status.active")) : t("loading")}
              </p>
            </div>
            <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              {t("perMonth", { price: currentPlan.price })}
            </span>
          </div>
          {tenant?.current_period_end ? (
            <p className="mt-3 text-xs text-muted-foreground">
              {t("periodEnds", { date: new Date(tenant.current_period_end).toLocaleDateString() })}
            </p>
          ) : null}
          <button
            type="button"
            onClick={openPortal}
            disabled={!tenant?.stripe_customer_id || isPortalLoading}
            className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
          >
            <CreditCard className="h-4 w-4" aria-hidden="true" />
            {isPortalLoading ? t("opening") : t("manageBilling")}
          </button>
        </div>
      </div>

      {notice ? (
        <div
          className={`mt-4 flex gap-2 rounded-lg border p-3 text-sm ${
            notice.type === "error"
          ? "border-danger/30 bg-danger/10 text-danger"
          : "border-accent/30 bg-accent/10 text-accent"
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

      {userEmail?.toLowerCase() === "ibrsaou@gmail.com" ? (
        <div className="mt-5 rounded-lg border border-accent/35 bg-accent/10 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent text-navy">
                <FlaskConical className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold">{t("ownerControls")}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {t("ownerControlsBody")}
                </p>
              </div>
            </div>
            <div className="inline-flex shrink-0 rounded-lg border border-border bg-card p-1">
              {(["starter", "growth"] as const).map((plan) => {
                const active = tenant?.plan === plan;
                return (
                  <button
                    key={plan}
                    type="button"
                    onClick={() => switchTestingPlan(plan)}
                    disabled={testingPlanBusy !== null || active}
                    className={`inline-flex h-9 min-w-20 items-center justify-center gap-2 rounded-md px-3 text-sm font-semibold transition disabled:cursor-default ${
                      active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                  >
                    {testingPlanBusy === plan ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                    {plan === "growth" ? t("pro") : t("free")}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}

      <div className="mt-5 grid gap-3 lg:grid-cols-2">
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
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/10 px-2.5 py-1 text-xs font-semibold text-accent">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {t("current")}
                  </span>
                ) : null}
              </div>

              <div className="mt-4 flex items-end gap-1">
                <span className="text-3xl font-semibold">{plan.price}</span>
                {/*
                  `perMonth` is "{price}/month" and needs its argument. Called
                  bare it rendered the placeholder literally — "€14.98
                  {price}/month" — on the billing card, which is the worst place
                  to look unfinished. The price already has its own span here at
                  a larger size, so only the suffix belongs in this one.
                */}
                <span className="pb-1 text-sm text-muted-foreground">{t("perMonthSuffix")}</span>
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
                {busyPlan === plan.id ? t("opening") : isCurrent ? t("currentPlan") : t("choosePlan")}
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
        {t("stripeFootnote")}
      </p>
    </Card>
  );
}

/**
 * Every tenant is created with status `trialing` in `repository.py`, whatever
 * plan they are on. A free tenant never converts away from it, so the billing
 * card read "Free / Trial" permanently — implying the free plan is a
 * time-limited sample that will expire, which it is not.
 *
 * Corrected at the display layer rather than in the tenant record, because the
 * stored status is what Stripe reconciliation reads and is not ours to
 * reinterpret. A paid plan still shows a genuine trial.
 */
function planStatusLabel(
  tenant: { plan?: string; status: string },
  labels: Record<string, string>,
  activeLabel: string
) {
  if (tenant.plan === "starter" && tenant.status === "trialing") {
    return activeLabel;
  }
  return labels[tenant.status] ?? tenant.status;
}
