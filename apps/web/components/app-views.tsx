"use client";

import { useCallback, useEffect, useState } from "react";
import { Crown, LockKeyhole } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { AnalyticsInsights } from "@/components/analytics-insights";
import { AppFrame } from "@/components/app-frame";
import { ApplicationKanban } from "@/components/application-kanban";
import { ListingsTable } from "@/components/listings-table";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { hasProAccess, useWorkspaceSession } from "@/components/workspace-session";
import { WorkspaceViewSkeleton } from "@/components/workspace-skeletons";
import { getDashboardClientData } from "@/lib/client-api";
import { emptyDashboardData, type DashboardResult } from "@/lib/api";

export function DashboardView({ initialDashboard }: { initialDashboard: DashboardResult }) {
  const t = useTranslations("Loading");
  const { dashboard, isRefreshing, isInitialLoad, refresh } = useLiveDashboardData(initialDashboard);

  return (
    <AppFrame page="dashboard">
      <DataNotice dashboard={dashboard} isRefreshing={isRefreshing} onRetry={refresh} />
      {isInitialLoad ? (
        <WorkspaceViewSkeleton label={t("workspaceData")} />
      ) : (
        <AnalyticsInsights data={dashboard.data} />
      )}
    </AppFrame>
  );
}

export function ListingsView({ initialDashboard }: { initialDashboard: DashboardResult }) {
  const t = useTranslations("Loading");
  const { dashboard, isRefreshing, isInitialLoad, refresh } = useLiveDashboardData(initialDashboard);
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
      <DataNotice dashboard={dashboard} isRefreshing={isRefreshing} onRetry={refresh} />
      {isInitialLoad ? (
        <WorkspaceViewSkeleton metrics={0} rows={6} label={t("workspaceData")} />
      ) : (
        <ListingsTable
          key={activeRunId ?? "idle"}
          listings={dashboard.data.listings}
          hiddenByPreferences={dashboard.data.listingsHiddenByPreferences}
          // What the tenant actually has stored, before the plan cap. The
          // listings array is already truncated by /v1/jobs, so without this
          // the page cannot tell a free user that the other matches exist.
          totalMatched={dashboard.data.analytics.activeListings}
          // Decides whether the score column may call itself "CV fit". The API
          // scores against preferences when there is no resume, so without this
          // the page claims a CV was read for tenants who never uploaded one.
          hasAnalyzedCv={dashboard.data.setup.hasAnalyzedCv}
          activeRunId={activeRunId}
          onChanged={refresh}
        />
      )}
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
  const t = useTranslations("Loading");
  const { dashboard, isRefreshing, isInitialLoad, refresh } = useLiveDashboardData(initialDashboard);

  return (
    <>
      <DataNotice dashboard={dashboard} isRefreshing={isRefreshing} onRetry={refresh} />
      {isInitialLoad ? (
        <WorkspaceViewSkeleton metrics={0} rows={4} label={t("workspaceData")} />
      ) : (
        <ApplicationKanban applications={dashboard.data.applications} onChanged={refresh} />
      )}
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
            href="/workspace/settings"
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-transform active:scale-[0.96]"
          >
            <Crown className="h-4 w-4" aria-hidden="true" />
            {t("upgradeCta")}
          </Link>
          <Link
            href="/workspace/listings"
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
    // The first load has nothing to show yet, so the view renders a skeleton.
    // A later refresh keeps the current data on screen instead of replacing a
    // populated page with placeholders.
    isInitialLoad: isRefreshing && dashboard.mode !== "api" && dashboard.mode !== "partial",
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

/**
 * `partial` and `error` are different failures and now read differently. The
 * previous version showed one banner whenever `mode !== "api"`, so a single
 * failed sub-request — or an ordinary first load, which starts in `loading` —
 * told the user the entire workspace was unreachable.
 */
function DataNotice({
  dashboard,
  isRefreshing,
  onRetry
}: {
  dashboard: DashboardResult;
  isRefreshing: boolean;
  onRetry: () => void;
}) {
  const t = useTranslations("Loading");

  if (dashboard.mode === "error") {
    return (
      <Alert
        variant="danger"
        className="mb-5"
        title={t("workspaceUnavailable")}
        action={
          <Button size="sm" variant="outline" onClick={onRetry} disabled={isRefreshing}>
            {t("retry")}
          </Button>
        }
      >
        {t("workspaceUnavailableBody")}
      </Alert>
    );
  }

  if (dashboard.mode === "partial") {
    // Name what failed. "Some figures may be incomplete" is true and useless:
    // it cannot be acted on, reported, or diagnosed without opening the network
    // tab. The failing resource names were already computed and thrown away.
    const failed = dashboard.failedResources;
    return (
      <Alert variant="warning" className="mb-5">
        {failed?.length
          ? t("workspacePartialNamed", { resources: failed.join(", ") })
          : t("workspacePartial")}
      </Alert>
    );
  }

  return null;
}
