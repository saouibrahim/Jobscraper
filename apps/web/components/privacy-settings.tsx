import { CookieSettingsButton } from "@/components/cookie-settings-button";
import { getTranslations } from "next-intl/server";
import { Card } from "@/components/ui/card";

export async function PrivacySettings() {
  const t = await getTranslations("SettingsPage");
  return (
    <Card className="p-6">
      <h2 className="text-lg font-medium tracking-tight">{t("cookiesTitle")}</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t("cookiesBody")}</p>
      <div className="mt-5">
        <CookieSettingsButton />
      </div>
    </Card>
  );
}
