import { AdminOperationsDashboard } from "@/components/admin-operations-dashboard";
import { AppFrame } from "@/components/app-frame";

export default function AdminOperationsPage() {
  return (
    <AppFrame page="admin">
      <AdminOperationsDashboard />
    </AppFrame>
  );
}
