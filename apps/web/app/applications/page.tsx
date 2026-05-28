import { AppFrame } from "@/components/app-frame";
import { ApplicationKanban } from "@/components/application-kanban";
import { getDashboardData } from "@/lib/api";

export default async function ApplicationsPage() {
  const dashboard = await getDashboardData();

  return (
    <AppFrame title="Applications" eyebrow="CRM pipeline">
      <ApplicationKanban applications={dashboard.data.applications} />
    </AppFrame>
  );
}
