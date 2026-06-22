"use client";

import { useClerk, useUser } from "@clerk/nextjs";
import { AlertTriangle, Database, LockKeyhole, ShieldCheck, UserRound } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

import { LoadingOverlay } from "@/components/loading-overlay";
import {
  deleteAccountData,
  getProfile,
  getTenant,
  type TenantRecord,
  type UserProfile
} from "@/lib/client-api";
import { errorDetail, reportSupportEvent } from "@/lib/support";

export function AccountSettingsPanel() {
  const t = useTranslations("AccountSettings");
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
          setStatus(t("genericError"));
        }
      });

    return () => {
      mounted = false;
    };
  }, [t]);

  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-soft">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{t("eyebrow")}</p>
          <h2 className="mt-1 text-lg font-semibold">{t("title")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("body")}
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <SettingCard
          icon={UserRound}
          title={t("profile")}
          body={profile ? `${profile.name} / ${profile.email}` : t("profileLoading")}
        />
        <SettingCard
          icon={Database}
          title={t("workspace")}
          body={tenant ? `${tenant.name} / ${planLabel(tenant.plan, t)}` : t("workspaceFallback")}
        />
        <SettingCard
          icon={ShieldCheck}
          title={t("access")}
          body={profile ? t("accessValue", { role: profile.role }) : t("accessFallback")}
        />
        <SettingCard
          icon={LockKeyhole}
          title={t("security")}
          body={t("securityBody")}
        />
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-[1fr_1fr]">
        <div className="rounded-lg border border-border bg-background/70 p-4">
          <h3 className="text-sm font-semibold">{t("dataControls")}</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("dataBody")}
          </p>
          <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold text-muted-foreground">
            <span className="rounded-full bg-muted px-2.5 py-1">{t("cvLibrary")}</span>
            <span className="rounded-full bg-muted px-2.5 py-1">{t("pipeline")}</span>
            <span className="rounded-full bg-muted px-2.5 py-1">{t("preferences")}</span>
            <span className="rounded-full bg-muted px-2.5 py-1">{t("analytics")}</span>
          </div>
        </div>
        <DeleteAccountPanel />
      </div>

      {status ? (
          <p className="mt-4 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
          {status}
        </p>
      ) : null}
    </section>
  );
}

function planLabel(
  plan: string,
  t: ReturnType<typeof useTranslations<"AccountSettings">>
) {
  const labels: Record<string, string> = {
    starter: t("planFree"),
    growth: t("planPro"),
    scale: t("planEnterprise")
  };
  return labels[plan] ?? plan;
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
  const t = useTranslations("AccountSettings");
  const [confirmation, setConfirmation] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const canDelete = confirmation.trim().toUpperCase() === "DELETE";

  async function deleteAccount() {
    if (!canDelete) {
      setStatus(t("typeDeleteError"));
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
      setStatus(t("genericError"));
      setIsDeleting(false);
    }
  }

  return (
      <div className="rounded-lg border border-danger/30 bg-danger/10 p-4">
      {isDeleting ? <LoadingOverlay message={t("deleting")} /> : null}
      <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-danger/15 text-danger">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
        </div>
        <div>
          <h3 className="text-sm font-semibold">{t("deleteTitle")}</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("deleteBody")}
          </p>
        </div>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto]">
        <input
          value={confirmation}
          onChange={(event) => setConfirmation(event.target.value)}
          placeholder={t("typeDelete")}
            className="h-11 rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-danger focus:ring-4 focus:ring-danger/10"
        />
        <button
          type="button"
          onClick={deleteAccount}
          disabled={!canDelete || isDeleting}
            className="h-11 rounded-lg bg-danger px-4 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
        >
          {t("deleteButton")}
        </button>
      </div>
        {status ? <p className="mt-3 text-sm text-danger">{status}</p> : null}
    </div>
  );
}
