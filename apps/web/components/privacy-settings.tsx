import { CookieSettingsButton } from "@/components/cookie-settings-button";
import { getTranslations } from "next-intl/server";

export async function PrivacySettings() {
  const t = await getTranslations("SettingsPage");
  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-soft">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{t("privacy")}</p>
      <h2 className="mt-1 text-lg font-semibold">{t("cookiesTitle")}</h2>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        {t("cookiesBody")}
      </p>
      <div className="mt-4">
        <CookieSettingsButton />
      </div>
    </section>
  );
}
