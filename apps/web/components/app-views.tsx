"use client";

import { useCallback, useEffect, useState } from "react";
import { Crown, LockKeyhole } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { AnalyticsInsights } from "@/components/analytics-insights";
import { AppFrame } from "@/components/app-frame";
import { ApplicationKanban } from "@/components/application-kanban";
import { ListingsTable } from "@/components/listings-table";
import { Skeleton } from "@/components/ui/skeleton";
import { hasProAccess, useWorkspaceSession } from "@/components/workspace-session";
import { getDashboardClientData } from "@/lib/client-api";
import { emptyDashboardData, type DashboardResult } from "@/lib/api";

export function DashboardView({ initialDashboard }: { initialDashboard: DashboardResult }) {
  const { dashboard, isRefreshing } = useLiveDashboardData(initialDashboard);

  return (
    <AppFrame page="dashboard">
      <DataNotice dashboard={dashboard} isRefreshing={isRefreshing} />
      <AnalyticsInsights data={dashboard.data} />
    </AppFrame>
  );
}

export function ListingsView({ initialDashboard }: { initialDashboard: DashboardResult }) {
  const { dashboard, isRefreshing, refresh } = useLiveDashboardData(initialDashboard);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);

  useEffect(() => {
    queueMicrotask(() => {
      const searchParams = new URLSearchParams(window.location.search);
      const runId = searchParams.get("run") ?? window.localStorage.getItem("jobscraper.activeJobSearchRunId");
      setActiveRunId(runId);
    });
  }, []);

  return (
    <AppFrame page="listings">
      <DataNotice dashboard={dashboard} isRefreshing={isRefreshing} />
      <ListingsTable
        key={activeRunId ?? "idle"}
        listings={dashboard.data.listings}
        activeRunId={activeRunId}
        onChanged={refresh}
      />
    </AppFrame>
  );
}

export function ApplicationsView({ initialDashboard }: { initialDashboard: DashboardResult }) {
  return (
    <AppFrame page="applications">
      <ApplicationTrackerAccessGate initialDashboard={initialDashboard} />
    </AppFrame>
  );
}

function ApplicationTrackerAccessGate({ initialDashboard }: { initialDashboard: DashboardResult }) {
  const t = useTranslations("Applications");
  // The plan is resolved once per visit by WorkspaceSessionProvider, so a
  // navigation back to this page renders the tracker on the first frame instead
  // of flashing a spinner while /v1/profile and /v1/tenants round-trip again.
  const session = useWorkspaceSession();

  if (session.status === "loading") {
    return (
      <div className="rounded-2xl border border-border bg-card p-8 text-center shadow-1" role="status">
        <Skeleton className="mx-auto h-5 w-48" />
        <Skeleton className="mx-auto mt-3 h-4 w-64" />
        <p className="sr-only">{t("checkingAccess")}</p>
      </div>
    );
  }

  if (!hasProAccess(session)) {
    return <ApplicationTrackerUpgradeCard />;
  }

  return <ApplicationsLiveView initialDashboard={initialDashboard} />;
}

function ApplicationsLiveView({ initialDashboard }: { initialDashboard: DashboardResult }) {
  const { dashboard, isRefreshing, refresh } = useLiveDashboardData(initialDashboard);

  return (
    <>
      <DataNotice dashboard={dashboard} isRefreshing={isRefreshing} />
      <ApplicationKanban applications={dashboard.data.applications} onChanged={refresh} />
    </>
  );
}

function ApplicationTrackerUpgradeCard() {
  const t = useTranslations("Applications");

  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-soft">
      <div className="grid gap-5 lg:grid-cols-[1fr_auto] lg:items-center">
        <div className="flex items-start gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <LockKeyhole className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{t("proOnlyEyebrow")}</p>
            <h2 className="mt-2 text-xl font-semibold tracking-normal">{t("proOnlyTitle")}</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{t("proOnlyBody")}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 lg:justify-end">
          <Link
            href="/app/settings"
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-transform active:scale-[0.96]"
          >
            <Crown className="h-4 w-4" aria-hidden="true" />
            {t("upgradeCta")}
          </Link>
          <Link
            href="/app/listings"
            className="inline-flex h-11 items-center rounded-lg border border-border bg-background px-4 text-sm font-semibold transition-colors hover:bg-muted"
          >
            {t("backToListings")}
          </Link>
        </div>
      </div>
    </section>
  );
}

function useLiveDashboardData(initialDashboard: DashboardResult) {
  const [dashboard, setDashboard] = useState(() => appInitialDashboard(initialDashboard));
  const [isRefreshing, setIsRefreshing] = useState(
    initialDashboard.mode === "loading" || initialDashboard.mode === "error"
  );

  const loadDashboard = useCallback(async (force: boolean) => {
    setIsRefreshing(true);
    try {
      setDashboard(await getDashboardClientData({ force }));
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (initialDashboard.mode === "api" || initialDashboard.mode === "partial") {
      return;
    }
    queueMicrotask(() => {
      void loadDashboard(false);
    });
  }, [initialDashboard.mode, loadDashboard]);

  const refresh = useCallback(() => loadDashboard(true), [loadDashboard]);

  return {
    dashboard,
    isRefreshing,
    refresh
  };
}

function appInitialDashboard(initialDashboard: DashboardResult): DashboardResult {
  if (initialDashboard.mode === "api" || initialDashboard.mode === "partial") {
    return initialDashboard;
  }

  return {
    ...initialDashboard,
    data: emptyDashboardData,
    error: undefined
  };
}

function DataNotice({ dashboard, isRefreshing }: { dashboard: DashboardResult; isRefreshing: boolean }) {
  const t = useTranslations("Loading");
  if (isRefreshing) {
    return <LoadingSpinner />;
  }

  if (dashboard.mode === "api") {
    return null;
  }

  return (
    <p className="mb-4 rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-sm text-primary">
      {t("workspaceUnavailable")}
    </p>
  );
}

function LoadingSpinner() {
  const t = useTranslations("Loading");
  return (
    <div
      className="fixed right-4 top-20 z-50 flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-card/95 shadow-soft backdrop-blur"
      role="status"
      aria-label={t("workspaceData")}
      title={t("loading")}
    >
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-muted border-t-primary" />
      <span className="sr-only">{t("workspaceData")}</span>
    </div>
  );
}
