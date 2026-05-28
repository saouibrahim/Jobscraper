import { AIProviderSettingsPanel } from "@/components/ai-provider-settings";
import { AppFrame } from "@/components/app-frame";

export default function SettingsPage() {
  return (
    <AppFrame title="Settings" eyebrow="Workspace configuration">
      <div className="grid gap-4">
        <AIProviderSettingsPanel />
        <div className="grid gap-4 md:grid-cols-3">
          <Card title="Authentication" body="Demo login is active. Clerk/Auth0 is the next production integration." />
          <Card title="Billing" body="Stripe checkout is stubbed and ready for real Stripe keys and webhook handling." />
          <Card title="Storage" body="Resume text is in-memory for MVP. Move files to MinIO/S3 in the persistence phase." />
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
