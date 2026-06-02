import { SourcesView } from "@/components/app-views";
import { getDashboardData } from "@/lib/api";

export default async function SourcesPage() {
  const dashboard = await getDashboardData();

  return <SourcesView initialDashboard={dashboard} />;
}
