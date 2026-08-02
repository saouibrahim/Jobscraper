"use client";

import { Compass } from "lucide-react";
import { useTranslations } from "next-intl";

import { restartProductTour } from "@/components/product-tour";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export function GuidanceSettings() {
  const t = useTranslations("SettingsPage");
  return (
    <Card className="p-6">
      <h2 className="text-lg font-medium tracking-tight">{t("tourTitle")}</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t("tourBody")}</p>
      <Button type="button" variant="outline" className="mt-5" onClick={restartProductTour}>
        <Compass aria-hidden="true" />
        {t("restartTour")}
      </Button>
    </Card>
  );
}
