import { AnalyticsView } from "@/components/app-views";
import { getDashboardData } from "@/lib/api";

export default async function AnalyticsPage() {
  const dashboard = await getDashboardData();

  return <AnalyticsView initialDashboard={dashboard} />;
}
