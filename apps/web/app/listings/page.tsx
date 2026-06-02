import { ListingsView } from "@/components/app-views";
import { getDashboardData } from "@/lib/api";

export default async function ListingsPage() {
  const dashboard = await getDashboardData();

  return <ListingsView initialDashboard={dashboard} />;
}
