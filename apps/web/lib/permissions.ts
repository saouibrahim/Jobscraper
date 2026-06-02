import type { TenantRecord, UserProfile } from "@/lib/client-api";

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

export function sourceManagementRequirement() {
  return "Adding job sources is available to platform admins and Pro/Team workspaces.";
}
