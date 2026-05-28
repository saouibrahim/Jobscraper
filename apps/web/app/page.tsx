import { DashboardShell } from "@/components/dashboard-shell";
import { getDashboardData } from "@/lib/api";

export default async function Home() {
  const dashboard = await getDashboardData();

  return <DashboardShell dashboard={dashboard} />;
}
