"use client";

import {
  Activity,
  BadgeEuro,
  BrainCircuit,
  CircleAlert,
  CreditCard,
  Mail,
  Megaphone,
  Users
} from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

import { WorkspaceLoading } from "@/components/workspace-loading";
import {
  getAdminOperationsOverview,
  type AdminOperationsOverview
} from "@/lib/client-api";

export function AdminOperationsDashboard() {
  const t = useTranslations("AdminOperations");
  const [data, setData] = useState<AdminOperationsOverview | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getAdminOperationsOverview()
      .then((response) => {
        if (!cancelled) {
          setData(response);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError(t("loadError"));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [t]);

  if (error) {
    return (
      <div className="rounded-lg border border-danger/30 bg-danger/10 p-4 text-sm text-danger">
        {error}
      </div>
    );
  }
  if (!data) {
    return <WorkspaceLoading message={t("loading")} />;
  }

  const metrics = [
    { label: t("users"), value: data.users, icon: Users },
    { label: t("freeUsers"), value: data.free_users, icon: Users },
    { label: t("proUsers"), value: data.pro_users, icon: CreditCard },
    { label: t("scrapes"), value: data.scrape_runs, icon: Activity },
    { label: t("failedScrapes"), value: data.failed_scrapes, icon: CircleAlert },
    { label: t("scrapesPerUser"), value: data.scrapes_per_user, icon: Activity },
    { label: t("aiRequests"), value: data.ai_requests_30d, icon: BrainCircuit },
    {
      label: t("aiCost"),
      value: new Intl.NumberFormat(undefined, {
        style: "currency",
        currency: "EUR"
      }).format(data.estimated_ai_cost_eur_30d),
      icon: BadgeEuro
    },
    { label: t("adCompletions"), value: data.ad_completions_30d, icon: Megaphone },
    { label: t("upgradeClicks"), value: data.upgrade_clicks_30d, icon: CreditCard },
    { label: t("subscriptions"), value: data.subscriptions_30d, icon: CreditCard },
    { label: t("cancellations"), value: data.cancellations_30d, icon: CircleAlert }
  ];

  return (
    <div className="grid gap-5">
      <section className="rounded-lg border border-border bg-card p-5 shadow-soft">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
          {t("eyebrow")}
        </p>
        <h2 className="mt-2 text-xl font-semibold">{t("title")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("body")}</p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {metrics.map((metric) => {
            const Icon = metric.icon;
            return (
              <article
                key={metric.label}
                className="rounded-lg border border-border bg-background p-4"
              >
                <div className="flex items-center gap-2 text-xs font-semibold uppercase text-muted-foreground">
                  <Icon className="h-4 w-4 text-primary" aria-hidden="true" />
                  {metric.label}
                </div>
                <p className="mt-3 text-2xl font-semibold">{metric.value}</p>
              </article>
            );
          })}
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <article className="rounded-lg border border-border bg-card p-5 shadow-soft">
          <div className="flex items-center gap-2 font-semibold">
            <Activity className="h-4 w-4 text-primary" aria-hidden="true" />
            {t("events")}
          </div>
          <MetricRows values={data.events_30d} emptyLabel={t("noEvents")} />
        </article>
        <article className="rounded-lg border border-border bg-card p-5 shadow-soft">
          <div className="flex items-center gap-2 font-semibold">
            <Mail className="h-4 w-4 text-primary" aria-hidden="true" />
            {t("email")}
          </div>
          <MetricRows values={data.email_status} emptyLabel={t("noEmail")} />
        </article>
      </section>
    </div>
  );
}

function MetricRows({
  values,
  emptyLabel
}: {
  values: Record<string, number>;
  emptyLabel: string;
}) {
  const rows = Object.entries(values).sort((a, b) => b[1] - a[1]);
  if (!rows.length) {
    return <p className="mt-4 text-sm text-muted-foreground">{emptyLabel}</p>;
  }
  return (
    <div className="mt-4 divide-y divide-border">
      {rows.map(([label, value]) => (
        <div key={label} className="flex items-center justify-between gap-4 py-3 text-sm">
          <span className="text-muted-foreground">{label.replaceAll("_", " ")}</span>
          <strong>{value}</strong>
        </div>
      ))}
    </div>
  );
}
