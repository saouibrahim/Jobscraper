import { AppFrame } from "@/components/app-frame";
import { SourceCreateForm } from "@/components/source-create-form";
import { SourceManagement } from "@/components/source-management";
import { getDashboardData } from "@/lib/api";

export default async function SourcesPage() {
  const dashboard = await getDashboardData();

  return (
    <AppFrame title="Sources" eyebrow="Scraping operations">
      <SourceCreateForm />
      <SourceManagement sources={dashboard.data.sources} />
    </AppFrame>
  );
}
