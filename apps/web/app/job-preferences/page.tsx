import { AppFrame } from "@/components/app-frame";
import { JobPreferencesForm } from "@/components/job-preferences-form";

export default function JobPreferencesPage() {
  return (
    <AppFrame title="Job Preferences" eyebrow="Personalization">
      <JobPreferencesForm />
    </AppFrame>
  );
}
