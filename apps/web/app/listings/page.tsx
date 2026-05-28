import { AppFrame } from "@/components/app-frame";
import { ListingsTable } from "@/components/listings-table";
import { getDashboardData } from "@/lib/api";

export default async function ListingsPage() {
  const dashboard = await getDashboardData();

  return (
    <AppFrame title="Listings" eyebrow="Job inbox">
      <ListingsTable listings={dashboard.data.listings} />
    </AppFrame>
  );
}
