import { DashboardView } from "@/components/app-views";
import { getDashboardData } from "@/lib/api";

export default async function AppHomePage() {
  const dashboard = await getDashboardData();

  return <DashboardView initialDashboard={dashboard} />;
}
