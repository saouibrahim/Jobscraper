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

import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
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
      <Alert variant="danger" title={t("loadError")}>
        {error}
      </Alert>
    );
  }
  if (!data) {
    return (
      <div className="grid gap-5" role="status" aria-busy="true" aria-label={t("loading")}>
        <Card className="p-6">
          <Skeleton className="h-5 w-56" />
          <Skeleton className="mt-2 h-3.5 w-80" />
          <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 8 }, (_, index) => (
              <div key={index} className="rounded-xl border border-border p-4">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="mt-3 h-7 w-16" />
              </div>
            ))}
          </div>
        </Card>
      </div>
    );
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
      <Card className="p-6">
        <h2 className="text-lg font-medium tracking-tight">{t("title")}</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{t("body")}</p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {metrics.map((metric) => {
            const Icon = metric.icon;
            return (
              <article key={metric.label} className="rounded-xl border border-border p-4">
                <div className="flex items-center gap-2 text-[12.5px] text-muted-foreground">
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                  {metric.label}
                </div>
                <p className="mt-3 font-mono text-2xl tabular-nums">{metric.value}</p>
              </article>
            );
          })}
        </div>
      </Card>

      <section className="grid gap-5 lg:grid-cols-2">
        <Card className="p-6">
          <h3 className="flex items-center gap-2 font-medium tracking-tight">
            <Activity className="size-4 text-muted-foreground" aria-hidden="true" />
            {t("events")}
          </h3>
          <MetricRows values={data.events_30d} emptyLabel={t("noEvents")} />
        </Card>
        <Card className="p-6">
          <h3 className="flex items-center gap-2 font-medium tracking-tight">
            <Mail className="size-4 text-muted-foreground" aria-hidden="true" />
            {t("email")}
          </h3>
          <MetricRows values={data.email_status} emptyLabel={t("noEmail")} />
        </Card>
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
          <span className="font-mono tabular-nums">{value}</span>
        </div>
      ))}
    </div>
  );
}
