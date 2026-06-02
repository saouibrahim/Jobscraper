"use client";

import { useCallback, useEffect, useState } from "react";

import { AnalyticsPanel } from "@/components/analytics-panel";
import { AppFrame } from "@/components/app-frame";
import { ApplicationKanban } from "@/components/application-kanban";
import { DashboardShell } from "@/components/dashboard-shell";
import { ListingsTable } from "@/components/listings-table";
import { ScrapingExplainer } from "@/components/scraping-explainer";
import { SourceCreateForm } from "@/components/source-create-form";
import { SourceManagement } from "@/components/source-management";
import { SourceRecommendations } from "@/components/source-recommendations";
import { getDashboardClientData } from "@/lib/client-api";
import type { DashboardResult } from "@/lib/api";

export function DashboardView({ initialDashboard }: { initialDashboard: DashboardResult }) {
  const { dashboard } = useLiveDashboardData(initialDashboard);
  return <DashboardShell dashboard={dashboard} />;
}

export function ListingsView({ initialDashboard }: { initialDashboard: DashboardResult }) {
  const { dashboard, isRefreshing, refresh } = useLiveDashboardData(initialDashboard);

  return (
    <AppFrame title="Listings" eyebrow="Job inbox">
      <DataNotice dashboard={dashboard} isRefreshing={isRefreshing} />
      <ListingsTable listings={dashboard.data.listings} onChanged={refresh} />
    </AppFrame>
  );
}

export function SourcesView({ initialDashboard }: { initialDashboard: DashboardResult }) {
  const { dashboard, isRefreshing, refresh } = useLiveDashboardData(initialDashboard);

  return (
    <AppFrame title="Sources" eyebrow="Scraping operations">
      <DataNotice dashboard={dashboard} isRefreshing={isRefreshing} />
      <ScrapingExplainer />
      <SourceRecommendations onComplete={refresh} />
      <SourceCreateForm onComplete={refresh} />
      <SourceManagement sources={dashboard.data.sources} />
    </AppFrame>
  );
}

export function ApplicationsView({ initialDashboard }: { initialDashboard: DashboardResult }) {
  const { dashboard, isRefreshing, refresh } = useLiveDashboardData(initialDashboard);

  return (
    <AppFrame title="Applications" eyebrow="CRM pipeline">
      <DataNotice dashboard={dashboard} isRefreshing={isRefreshing} />
      <ApplicationKanban applications={dashboard.data.applications} onChanged={refresh} />
    </AppFrame>
  );
}

export function AnalyticsView({ initialDashboard }: { initialDashboard: DashboardResult }) {
  const { dashboard, isRefreshing } = useLiveDashboardData(initialDashboard);

  return (
    <AppFrame title="Analytics" eyebrow="Sourcing performance">
      <DataNotice dashboard={dashboard} isRefreshing={isRefreshing} />
      <div className="max-w-3xl">
        <AnalyticsPanel analytics={dashboard.data.analytics} />
      </div>
    </AppFrame>
  );
}

function useLiveDashboardData(initialDashboard: DashboardResult) {
  const [dashboard, setDashboard] = useState(initialDashboard);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const refresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      setDashboard(await getDashboardClientData());
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void refresh();
    });
  }, [refresh]);

  return { dashboard, isRefreshing, refresh };
}

function DataNotice({ dashboard, isRefreshing }: { dashboard: DashboardResult; isRefreshing: boolean }) {
  if (isRefreshing) {
    return <p className="mb-4 rounded-lg border border-border bg-card px-3 py-2 text-sm text-muted-foreground">Refreshing live workspace data...</p>;
  }

  if (dashboard.mode === "api") {
    return null;
  }

  return (
    <p className="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-700 dark:text-amber-300">
      The app is showing fallback data because the API could not be reached.{dashboard.error ? ` ${dashboard.error}` : ""}
    </p>
  );
}
