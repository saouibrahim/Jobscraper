"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, CircleDot, Clock3, Handshake, SendHorizontal } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { m } from "motion/react";
import { useTranslations } from "next-intl";

import { updateApplication } from "@/lib/client-api";
import type { ApplicationCard, ApplicationStage } from "@/lib/api";

type ApplicationKanbanProps = {
  applications: ApplicationCard[];
  onChanged?: () => void;
};

export function ApplicationKanban({ applications, onChanged }: ApplicationKanbanProps) {
  const t = useTranslations("Applications");
  const stages: Array<{
    id: ApplicationStage;
    label: string;
    icon: LucideIcon;
    accent: string;
  }> = [
    { id: "saved", label: t("saved"), icon: CircleDot, accent: "text-primary" },
    { id: "applied", label: t("applied"), icon: SendHorizontal, accent: "text-accent" },
    { id: "interview", label: t("interview"), icon: Clock3, accent: "text-deep-blue" },
    { id: "offer", label: t("offer"), icon: Handshake, accent: "text-accent" }
  ];
  const [stageOverrides, setStageOverrides] = useState<Record<string, ApplicationStage>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const cards = useMemo(
    () =>
      applications.map((application) => ({
        ...application,
        stage: stageOverrides[application.id] ?? application.stage,
        nextStep: stageOverrides[application.id] ? nextStep(stageOverrides[application.id], t) : application.nextStep
      })),
    [applications, stageOverrides, t]
  );

  async function moveCard(application: ApplicationCard, direction: -1 | 1) {
    const currentIndex = stages.findIndex((stage) => stage.id === application.stage);
    const nextStage = stages[currentIndex + direction]?.id;
    if (!nextStage) {
      return;
    }

    setBusyId(application.id);
    setNotice(null);
    try {
      await updateApplication(application.id, { stage: toApiStage(nextStage) });
      setStageOverrides((current) => ({ ...current, [application.id]: nextStage }));
      setNotice(t("moved", { role: application.role, stage: stageLabel(nextStage, t) }));
      onChanged?.();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t("moveFailed"));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section>
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{t("eyebrow")}</p>
          <h2 className="mt-1 text-lg font-semibold tracking-normal">{t("title")}</h2>
        </div>
        <p className="text-sm text-muted-foreground">{t("activeOpportunities", { count: cards.length })}</p>
      </div>

      {notice ? <p className="mb-3 rounded-lg border border-border bg-card px-3 py-2 text-sm text-muted-foreground">{notice}</p> : null}

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {stages.map((stage) => {
          const StageIcon = stage.icon;
          const stageApplications = cards.filter((application) => application.stage === stage.id);

          return (
            <m.div
              key={stage.id}
              layout
              className="min-h-[260px] rounded-lg border border-border bg-card/90 p-3 shadow-soft"
            >
              <div className="flex items-center justify-between gap-2 px-1 pb-3">
                <div className="flex items-center gap-2">
                  <StageIcon className={`h-4 w-4 ${stage.accent}`} aria-hidden="true" />
                  <h3 className="text-sm font-semibold">{stage.label}</h3>
                </div>
                <span className="rounded-full bg-muted px-2 py-1 text-xs font-semibold text-muted-foreground">
                  {stageApplications.length}
                </span>
              </div>

              <div className="space-y-3">
                {stageApplications.map((application) => (
                  <m.article
                    key={application.id}
                    layout
                    layoutId={`application-${application.id}`}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    whileHover={{ y: -2 }}
                    className="rounded-lg border border-border bg-background/70 p-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h4 className="text-sm font-semibold leading-5">{application.role}</h4>
                        <p className="mt-1 text-xs text-muted-foreground">{application.company}</p>
                      </div>
                      <span className="shrink-0 rounded-full bg-primary/10 px-2 py-1 text-xs font-semibold text-primary">
                        {application.value}
                      </span>
                    </div>
                    <div className="mt-4 flex items-center justify-between gap-3 text-xs text-muted-foreground">
                      <span>{application.nextStep}</span>
                      <span>{application.updatedAt}</span>
                    </div>
                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => moveCard(application, -1)}
                        disabled={busyId === application.id || stage.id === stages[0].id}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-muted-foreground transition hover:bg-muted disabled:opacity-40"
                        aria-label={t("moveBackward", { role: application.role })}
                      >
                        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveCard(application, 1)}
                        disabled={busyId === application.id || stage.id === stages[stages.length - 1].id}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-muted-foreground transition hover:bg-muted disabled:opacity-40"
                        aria-label={t("moveForward", { role: application.role })}
                      >
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </m.article>
                ))}
              </div>
            </m.div>
          );
        })}
      </div>
    </section>
  );
}

function toApiStage(stage: ApplicationStage): "wishlist" | "applied" | "interview" | "offer" {
  return stage === "saved" ? "wishlist" : stage;
}

function stageLabel(
  stage: ApplicationStage,
  t: ReturnType<typeof useTranslations<"Applications">>
) {
  const labels: Record<ApplicationStage, string> = {
    saved: t("saved"),
    applied: t("applied"),
    interview: t("interview"),
    offer: t("offer")
  };
  return labels[stage];
}

function nextStep(
  stage: ApplicationStage,
  t: ReturnType<typeof useTranslations<"Applications">>
) {
  const values: Record<ApplicationStage, string> = {
    saved: t("tailorResume"),
    applied: t("followUp"),
    interview: t("prepareInterview"),
    offer: t("reviewOffer")
  };
  return values[stage];
}
