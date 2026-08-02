import { AccountSettingsPanel } from "@/components/account-settings";
import { AppearanceSettings } from "@/components/appearance-settings";
import { AppFrame } from "@/components/app-frame";
import { BillingSettingsPanel } from "@/components/billing-settings";
import { GuidanceSettings } from "@/components/guidance-settings";
import { PrivacySettings } from "@/components/privacy-settings";
import { getTranslations } from "next-intl/server";
import { Card as UiCard } from "@/components/ui/card";

export default async function SettingsPage() {
  const t = await getTranslations("SettingsPage");
  return (
    <AppFrame page="settings">
      <div className="grid gap-5">
        <AppearanceSettings />
        <GuidanceSettings />
        <PrivacySettings />
        <AccountSettingsPanel />
        <BillingSettingsPanel />
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          <Card
            title={t("emailTitle")}
            body={t("emailBody")}
          />
          <Card
            title={t("remindersTitle")}
            body={t("remindersBody")}
          />
          <Card
            title={t("supportTitle")}
            body={t("supportBody")}
          />
        </div>
      </div>
    </AppFrame>
  );
}

function Card({ title, body }: { title: string; body: string }) {
  return (
    <UiCard className="p-6">
      <h2 className="text-lg font-medium tracking-tight">{title}</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
    </UiCard>
  );
}
