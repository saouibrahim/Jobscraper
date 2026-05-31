import { AIProviderSettingsPanel } from "@/components/ai-provider-settings";
import { AppFrame } from "@/components/app-frame";
import { DeploymentReadinessPanel } from "@/components/deployment-readiness";

export default function SettingsPage() {
  return (
    <AppFrame title="Settings" eyebrow="Workspace configuration">
      <div className="grid gap-4">
        <DeploymentReadinessPanel />
        <AIProviderSettingsPanel />
        <div className="grid gap-4 md:grid-cols-3">
          <Card title="Authentication" body="Clerk OAuth is wired. Add production keys, JWKS URL, and turn on API auth enforcement before launch." />
          <Card title="Billing" body="Stripe checkout is still the next paid-service integration for subscriptions and plan limits." />
          <Card title="Persistence" body="API state can now persist to a configured PostgreSQL state store while the normalized schema matures." />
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
