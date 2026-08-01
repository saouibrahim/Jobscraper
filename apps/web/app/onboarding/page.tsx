import { AppFrame } from "@/components/app-frame";
import { JobPreferencesForm } from "@/components/job-preferences-form";

export default function OnboardingPage() {
  return (
    <AppFrame page="jobPreferences">
      <JobPreferencesForm />
    </AppFrame>
  );
}
