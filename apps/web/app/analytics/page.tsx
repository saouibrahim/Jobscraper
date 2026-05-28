import { AppFrame } from "@/components/app-frame";
import { AnalyticsPanel } from "@/components/analytics-panel";
import { getDashboardData } from "@/lib/api";

export default async function AnalyticsPage() {
  const dashboard = await getDashboardData();

  return (
    <AppFrame title="Analytics" eyebrow="Sourcing performance">
      <div className="max-w-3xl">
        <AnalyticsPanel analytics={dashboard.data.analytics} />
      </div>
    </AppFrame>
  );
}
