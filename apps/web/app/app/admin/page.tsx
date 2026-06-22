import { getTranslations } from "next-intl/server";

import { AdminOperationsDashboard } from "@/components/admin-operations-dashboard";
import { AppFrame } from "@/components/app-frame";

export default async function AdminOperationsPage() {
  const t = await getTranslations("AdminOperations");
  return (
    <AppFrame title={t("pageTitle")} eyebrow={t("eyebrow")}>
      <AdminOperationsDashboard />
    </AppFrame>
  );
}
