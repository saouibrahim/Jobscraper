import type { TenantRecord, UserProfile } from "@/lib/client-api";

export const STARTER_SOURCE_LIMIT = 4;

export function canManageSources(profile: UserProfile | null, tenant: TenantRecord | null) {
  if (!profile) {
    return false;
  }
  if (profile.permissions.includes("platform:admin")) {
    return true;
  }
  return Boolean(
    tenant &&
      profile.permissions.includes("sources:write") &&
      (tenant.plan === "growth" || tenant.plan === "scale")
  );
}

export function canCreateIncludedStarterSource(
  profile: UserProfile | null,
  existingSourceCount: number
) {
  return Boolean(
    profile?.permissions.includes("sources:write") &&
      existingSourceCount < STARTER_SOURCE_LIMIT
  );
}

export function sourceManagementRequirement() {
  return `Starter includes ${STARTER_SOURCE_LIMIT} sources. Adding more sources is available to platform admins and Pro/Team workspaces.`;
}
