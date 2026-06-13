"use client";

import { useCallback, useEffect, useState } from "react";

import { AnalyticsInsights } from "@/components/analytics-insights";
import { AppFrame } from "@/components/app-frame";
import { ApplicationKanban } from "@/components/application-kanban";
import { ListingsTable } from "@/components/listings-table";
import { ScrapingExplainer } from "@/components/scraping-explainer";
import { SourceCreateForm } from "@/components/source-create-form";
import { SourceManagement } from "@/components/source-management";
import { SourceRecommendations } from "@/components/source-recommendations";
import { WorkspaceLoading } from "@/components/workspace-loading";
import { getDashboardClientData } from "@/lib/client-api";
import { emptyDashboardData, type DashboardResult } from "@/lib/api";

export function DashboardView({ initialDashboard }: { initialDashboard: DashboardResult }) {
  const { dashboard, isInitialLoading, isRefreshing } = useLiveDashboardData(initialDashboard);

  return (
    <AppFrame title="Dashboard" eyebrow="Job search progress">
      {isInitialLoading ? (
        <WorkspaceLoading />
      ) : (
        <>
          <DataNotice dashboard={dashboard} isRefreshing={isRefreshing} />
          <AnalyticsInsights data={dashboard.data} />
        </>
      )}
    </AppFrame>
  );
}

export function ListingsView({ initialDashboard }: { initialDashboard: DashboardResult }) {
  const { dashboard, isInitialLoading, isRefreshing, refresh } = useLiveDashboardData(initialDashboard);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);

  useEffect(() => {
    queueMicrotask(() => {
      const searchParams = new URLSearchParams(window.location.search);
      const runId = searchParams.get("run") ?? window.localStorage.getItem("jobscraper.activeJobSearchRunId");
      setActiveRunId(runId);
    });
  }, []);

  return (
    <AppFrame title="Listings" eyebrow="Job inbox">
      {isInitialLoading ? (
        <WorkspaceLoading />
      ) : (
        <>
          <DataNotice dashboard={dashboard} isRefreshing={isRefreshing} />
          <ListingsTable
            listings={dashboard.data.listings}
            sources={dashboard.data.sources}
            activeRunId={activeRunId}
            onChanged={refresh}
          />
        </>
      )}
    </AppFrame>
  );
}

export function SourcesView({ initialDashboard }: { initialDashboard: DashboardResult }) {
  const { dashboard, isInitialLoading, isRefreshing, refresh } = useLiveDashboardData(initialDashboard);

  return (
    <AppFrame title="Sources" eyebrow="Scraping operations">
      {isInitialLoading ? (
        <WorkspaceLoading />
      ) : (
        <>
          <DataNotice dashboard={dashboard} isRefreshing={isRefreshing} />
          <ScrapingExplainer />
          <SourceRecommendations existingSourceCount={dashboard.data.sources.length} onComplete={refresh} />
          <SourceCreateForm existingSourceCount={dashboard.data.sources.length} onComplete={refresh} />
          <SourceManagement sources={dashboard.data.sources} onComplete={refresh} />
        </>
      )}
    </AppFrame>
  );
}

export function ApplicationsView({ initialDashboard }: { initialDashboard: DashboardResult }) {
  const { dashboard, isInitialLoading, isRefreshing, refresh } = useLiveDashboardData(initialDashboard);

  return (
    <AppFrame title="Applications" eyebrow="CRM pipeline">
      {isInitialLoading ? (
        <WorkspaceLoading />
      ) : (
        <>
          <DataNotice dashboard={dashboard} isRefreshing={isRefreshing} />
          <ApplicationKanban applications={dashboard.data.applications} onChanged={refresh} />
        </>
      )}
    </AppFrame>
  );
}

function useLiveDashboardData(initialDashboard: DashboardResult) {
  const hasAuthoritativeInitialData = initialDashboard.mode === "api";
  const [dashboard, setDashboard] = useState(() => appInitialDashboard(initialDashboard));
  const [hasResolved, setHasResolved] = useState(hasAuthoritativeInitialData);
  const [isRefreshing, setIsRefreshing] = useState(!hasAuthoritativeInitialData);

  const refresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      setDashboard(await getDashboardClientData());
    } finally {
      setIsRefreshing(false);
      setHasResolved(true);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void refresh();
    });
  }, [refresh]);

  return {
    dashboard,
    isInitialLoading: !hasResolved,
    isRefreshing: hasResolved && isRefreshing,
    refresh
  };
}

function appInitialDashboard(initialDashboard: DashboardResult): DashboardResult {
  if (initialDashboard.mode === "api") {
    return initialDashboard;
  }

  return {
    ...initialDashboard,
    data: emptyDashboardData,
    error: undefined
  };
}

function DataNotice({ dashboard, isRefreshing }: { dashboard: DashboardResult; isRefreshing: boolean }) {
  if (isRefreshing) {
    return <LoadingSpinner />;
  }

  if (dashboard.mode === "api") {
    return null;
  }

  return (
    <p className="mb-4 rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-sm text-primary">
      Live workspace data could not be reached yet.{dashboard.error ? ` ${dashboard.error}` : ""}
    </p>
  );
}

function LoadingSpinner() {
  return (
    <div
      className="fixed right-4 top-20 z-50 flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-card/95 shadow-soft backdrop-blur"
      role="status"
      aria-label="Loading workspace data"
      title="Loading"
    >
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-muted border-t-primary" />
      <span className="sr-only">Loading workspace data</span>
    </div>
  );
}
