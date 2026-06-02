"use client";

import { useClerk, useUser } from "@clerk/nextjs";
import { AlertTriangle, Database, LockKeyhole, ShieldCheck, UserRound } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { LoadingOverlay } from "@/components/loading-overlay";
import {
  deleteAccountData,
  getProfile,
  getTenant,
  type TenantRecord,
  type UserProfile
} from "@/lib/client-api";
import { customerSafeErrorMessage, errorDetail, reportSupportEvent } from "@/lib/support";

export function AccountSettingsPanel() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [tenant, setTenant] = useState<TenantRecord | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    getProfile()
      .then(async (user) => {
        if (!mounted) {
          return;
        }
        setProfile(user);
        try {
          const workspace = await getTenant(user.tenant_id);
          if (mounted) {
            setTenant(workspace);
          }
        } catch {
          if (mounted) {
            setTenant(null);
          }
        }
      })
      .catch((error) => {
        void reportSupportEvent({
          type: "error",
          title: "Settings profile load failed",
          message: errorDetail(error),
          severity: "medium"
        });
        if (mounted) {
          setStatus(customerSafeErrorMessage);
        }
      });

    return () => {
      mounted = false;
    };
  }, []);

  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-soft">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Account</p>
          <h2 className="mt-1 text-lg font-semibold">Account and workspace settings</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage identity, access, data controls, and account removal from one place.
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <SettingCard
          icon={UserRound}
          title="Profile"
          body={profile ? `${profile.name} / ${profile.email}` : "Loading account profile..."}
        />
        <SettingCard
          icon={Database}
          title="Workspace"
          body={tenant ? `${tenant.name} / ${tenant.plan}` : "Workspace details sync from your subscription."}
        />
        <SettingCard
          icon={ShieldCheck}
          title="Access"
          body={profile ? `${profile.role} role with ${profile.permissions.length} permission(s)` : "Role-based access is enabled."}
        />
        <SettingCard
          icon={LockKeyhole}
          title="Security"
          body={process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ? "OAuth sessions are managed by Clerk." : "Local demo sessions are active."}
        />
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-[1fr_1fr]">
        <div className="rounded-lg border border-border bg-background/70 p-4">
          <h3 className="text-sm font-semibold">Data controls</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            Your selected CV powers scraping recommendations and listing compatibility. CV deletion and default selection live in CV Studio.
          </p>
          <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold text-muted-foreground">
            <span className="rounded-full bg-muted px-2.5 py-1">CV library</span>
            <span className="rounded-full bg-muted px-2.5 py-1">Application pipeline</span>
            <span className="rounded-full bg-muted px-2.5 py-1">Saved sources</span>
            <span className="rounded-full bg-muted px-2.5 py-1">Analytics</span>
          </div>
        </div>
        <DeleteAccountPanel />
      </div>

      {status ? (
        <p className="mt-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-700 dark:text-rose-300">
          {status}
        </p>
      ) : null}
    </section>
  );
}

function SettingCard({
  icon: Icon,
  title,
  body
}: {
  icon: LucideIcon;
  title: string;
  body: string;
}) {
  return (
    <div className="rounded-lg border border-border bg-background/70 p-4">
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </div>
      <p className="mt-3 text-sm font-semibold">{title}</p>
      <p className="mt-1 text-xs leading-5 text-muted-foreground">{body}</p>
    </div>
  );
}

function DeleteAccountPanel() {
  if (process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    return <ClerkDeleteAccountPanel />;
  }
  return <LocalDeleteAccountPanel />;
}

function ClerkDeleteAccountPanel() {
  const { signOut } = useClerk();
  const { user } = useUser();

  async function afterDataDeleted() {
    const identity = user as unknown as { delete?: () => Promise<void> };
    if (identity.delete) {
      try {
        await identity.delete.call(user);
      } catch (error) {
        void reportSupportEvent({
          type: "error",
          title: "Clerk identity deletion failed",
          message: errorDetail(error),
          severity: "medium"
        });
      }
    }
    await signOut({ redirectUrl: "/" });
  }

  return <DeleteAccountControl afterDataDeleted={afterDataDeleted} />;
}

function LocalDeleteAccountPanel() {
  async function afterDataDeleted() {
    window.location.assign("/");
  }

  return <DeleteAccountControl afterDataDeleted={afterDataDeleted} />;
}

function DeleteAccountControl({ afterDataDeleted }: { afterDataDeleted: () => Promise<void> }) {
  const [confirmation, setConfirmation] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const canDelete = confirmation.trim().toUpperCase() === "DELETE";

  async function deleteAccount() {
    if (!canDelete) {
      setStatus("Type DELETE to confirm account deletion.");
      return;
    }

    setIsDeleting(true);
    setStatus(null);
    try {
      await deleteAccountData();
      window.localStorage.removeItem("jobscraper.session");
      await afterDataDeleted();
    } catch (error) {
      void reportSupportEvent({
        type: "error",
        title: "Account deletion failed",
        message: errorDetail(error),
        severity: "high"
      });
      setStatus(customerSafeErrorMessage);
      setIsDeleting(false);
    }
  }

  return (
    <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-4">
      {isDeleting ? <LoadingOverlay message="Deleting your account" /> : null}
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-500/15 text-rose-600 dark:text-rose-300">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
        </div>
        <div>
          <h3 className="text-sm font-semibold">Delete my account</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            Permanently removes your JobScraper workspace data, CV records, listings, applications, saved sources, and saved searches.
          </p>
        </div>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto]">
        <input
          value={confirmation}
          onChange={(event) => setConfirmation(event.target.value)}
          placeholder="Type DELETE"
          className="h-11 rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-rose-500 focus:ring-4 focus:ring-rose-500/10"
        />
        <button
          type="button"
          onClick={deleteAccount}
          disabled={!canDelete || isDeleting}
          className="h-11 rounded-lg bg-rose-600 px-4 text-sm font-semibold text-white transition disabled:opacity-60"
        >
          Delete account
        </button>
      </div>
      {status ? <p className="mt-3 text-sm text-rose-700 dark:text-rose-300">{status}</p> : null}
    </div>
  );
}
