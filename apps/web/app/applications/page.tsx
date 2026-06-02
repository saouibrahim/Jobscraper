import { ApplicationsView } from "@/components/app-views";
import { getDashboardData } from "@/lib/api";

export default async function ApplicationsPage() {
  const dashboard = await getDashboardData();

  return <ApplicationsView initialDashboard={dashboard} />;
}
