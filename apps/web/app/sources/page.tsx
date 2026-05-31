import { AppFrame } from "@/components/app-frame";
import { ScrapingExplainer } from "@/components/scraping-explainer";
import { SourceCreateForm } from "@/components/source-create-form";
import { SourceManagement } from "@/components/source-management";
import { SourceRecommendations } from "@/components/source-recommendations";
import { getDashboardData } from "@/lib/api";

export default async function SourcesPage() {
  const dashboard = await getDashboardData();

  return (
    <AppFrame title="Sources" eyebrow="Scraping operations">
      <ScrapingExplainer />
      <SourceRecommendations />
      <SourceCreateForm />
      <SourceManagement sources={dashboard.data.sources} />
    </AppFrame>
  );
}
