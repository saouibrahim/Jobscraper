import { AccountSettingsPanel } from "@/components/account-settings";
import { AppearanceSettings } from "@/components/appearance-settings";
import { AppFrame } from "@/components/app-frame";
import { BillingSettingsPanel } from "@/components/billing-settings";
import { GuidanceSettings } from "@/components/guidance-settings";
import { PrivacySettings } from "@/components/privacy-settings";

export default function SettingsPage() {
  return (
    <AppFrame title="Settings" eyebrow="Account preferences">
      <div className="grid gap-4">
        <AppearanceSettings />
        <GuidanceSettings />
        <PrivacySettings />
        <AccountSettingsPanel />
        <BillingSettingsPanel />
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <Card
            title="Email notifications"
            body="New high-match jobs and saved-job reminders can be sent by email when notification delivery is connected."
          />
          <Card
            title="Saved job reminders"
            body="JobScraper can remind you when a saved role has been waiting for more than 24 hours."
          />
          <Card
            title="Support"
            body="Use Contact for billing questions, account help, source issues, or enterprise requests."
          />
        </div>
      </div>
    </AppFrame>
  );
}

function Card({ title, body }: { title: string; body: string }) {
  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-soft">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-2 text-sm text-muted-foreground">{body}</p>
    </section>
  );
}
