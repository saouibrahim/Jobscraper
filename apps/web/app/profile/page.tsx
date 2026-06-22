import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { AppFrame } from "@/components/app-frame";
import { ProfileClient } from "@/components/profile-client";

export default async function ProfilePage() {
  const t = await getTranslations("ProfilePage");
  return (
    <AppFrame title="Profile" eyebrow={t("eyebrow")}>
      <div className="mb-4 flex flex-wrap gap-2">
        <Link className="rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground" href="/app/job-preferences">
          {t("editPreferences")}
        </Link>
      </div>
      <ProfileClient />
    </AppFrame>
  );
}
