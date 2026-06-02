import { AIProviderSettingsPanel } from "@/components/ai-provider-settings";
import { AccountSettingsPanel } from "@/components/account-settings";
import { AppFrame } from "@/components/app-frame";
import { BillingSettingsPanel } from "@/components/billing-settings";
import { DeploymentReadinessPanel } from "@/components/deployment-readiness";

export default function SettingsPage() {
  return (
    <AppFrame title="Settings" eyebrow="Workspace configuration">
      <div className="grid gap-4">
        <AccountSettingsPanel />
        <DeploymentReadinessPanel />
        <BillingSettingsPanel />
        <AIProviderSettingsPanel />
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <Card
            title="Account access"
            body="Clerk handles signup, login, OAuth, session redirects, and API token verification for real users."
          />
          <Card
            title="Data storage"
            body="Supabase stores application state and CV files can use Supabase Storage through its S3-compatible endpoint."
          />
          <Card
            title="Scraping schedule"
            body="Railway Cron calls the scheduled scrape endpoint with your private cron secret so selected sources refresh automatically."
          />
          <Card
            title="Support"
            body="Public contact, policy pages, refund terms, and support email are linked from the customer-facing website."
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
