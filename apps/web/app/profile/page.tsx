import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { AppFrame } from "@/components/app-frame";
import { ProfileClient } from "@/components/profile-client";
import { Button } from "@/components/ui/button";

export default async function ProfilePage() {
  const t = await getTranslations("ProfilePage");
  return (
    <AppFrame
      page="profile"
      actions={
        <Button asChild size="sm" variant="outline" className="max-sm:hidden">
          <Link href="/workspace/job-preferences">{t("editPreferences")}</Link>
        </Button>
      }
    >
      <ProfileClient />
    </AppFrame>
  );
}
