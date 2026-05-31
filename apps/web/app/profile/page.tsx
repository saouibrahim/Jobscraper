import Link from "next/link";

import { AppFrame } from "@/components/app-frame";
import { ProfileClient } from "@/components/profile-client";

export default function ProfilePage() {
  return (
    <AppFrame title="Profile" eyebrow="Candidate data">
      <div className="mb-4 flex flex-wrap gap-2">
        <Link className="rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground" href="/app/job-preferences">
          Edit job preferences
        </Link>
        <Link className="rounded-lg border border-border bg-card px-3 py-2 text-sm font-semibold" href="/app/resumes">
          Manage CVs
        </Link>
      </div>
      <ProfileClient />
    </AppFrame>
  );
}
