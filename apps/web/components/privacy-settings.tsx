import { CookieSettingsButton } from "@/components/cookie-settings-button";

export function PrivacySettings() {
  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-soft">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Privacy</p>
      <h2 className="mt-1 text-lg font-semibold">Cookie preferences</h2>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        Control optional analytics and advertising storage. Essential account and security storage remains active.
      </p>
      <div className="mt-4">
        <CookieSettingsButton />
      </div>
    </section>
  );
}
