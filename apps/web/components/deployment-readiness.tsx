"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, CircleAlert, ServerCog } from "lucide-react";
import { useTranslations } from "next-intl";

import { getDeploymentReadiness, getProfile, type DeploymentReadiness, type UserProfile } from "@/lib/client-api";

export function DeploymentReadinessPanel() {
  const t = useTranslations("Deployment");
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [readiness, setReadiness] = useState<DeploymentReadiness | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const profileResponse = await getProfile();
        if (cancelled) {
          return;
        }
        setProfile(profileResponse);
        if (profileResponse.permissions.includes("platform:admin")) {
          setReadiness(await getDeploymentReadiness());
        }
      } catch (unknownError) {
        if (!cancelled) {
          setError(unknownError instanceof Error ? unknownError.message : t("loadError"));
        }
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [t]);

  if (!profile?.permissions.includes("platform:admin")) {
    return null;
  }

  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-soft">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{t("eyebrow")}</p>
          <h2 className="mt-1 text-lg font-semibold tracking-normal">{t("title")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{t("body")}</p>
        </div>
        {readiness ? (
          <span
            className={`inline-flex w-fit items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${
              readiness.ready
        ? "bg-accent/10 text-accent"
        : "bg-primary/10 text-primary"
            }`}
          >
            <ServerCog className="h-3.5 w-3.5" aria-hidden="true" />
            {readiness.ready ? t("ready") : t("needsSetup")}
          </span>
        ) : null}
      </div>

      {error ? <p className="mt-4 rounded-lg border border-danger/30 bg-danger/10 p-3 text-sm text-danger">{error}</p> : null}

      <div className="mt-5 grid gap-3 md:grid-cols-2">
        {(readiness?.checks ?? []).map((check) => {
          const Icon = check.ready ? CheckCircle2 : CircleAlert;
          return (
            <article key={check.key} className="rounded-lg border border-border bg-background p-4">
              <div className="flex items-center gap-2 text-sm font-semibold">
            <Icon className={`h-4 w-4 ${check.ready ? "text-accent" : "text-primary"}`} aria-hidden="true" />
                {check.label}
              </div>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{check.detail}</p>
            </article>
          );
        })}
      </div>
    </section>
  );
}
