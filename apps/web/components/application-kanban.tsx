"use client";

import { useMemo, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, CircleDot, Clock3, Handshake, SendHorizontal, Trash2, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { useTranslations } from "next-intl";

import { useAppFeedback } from "@/components/app-feedback";
import { deleteApplication, updateApplication } from "@/lib/client-api";
import type { ApplicationCard, ApplicationStage } from "@/lib/api";

type ApplicationKanbanProps = {
  applications: ApplicationCard[];
  onChanged?: () => void;
};

export function ApplicationKanban({ applications, onChanged }: ApplicationKanbanProps) {
  const t = useTranslations("Applications");
  const { notify } = useAppFeedback();
  const stages: Array<{
    id: ApplicationStage;
    label: string;
    icon: LucideIcon;
    accent: string;
    surface: string;
  }> = [
    { id: "saved", label: t("saved"), icon: CircleDot, accent: "text-primary", surface: "bg-primary/10" },
    { id: "applied", label: t("applied"), icon: SendHorizontal, accent: "text-accent", surface: "bg-accent/10" },
    { id: "interview", label: t("interview"), icon: Clock3, accent: "text-deep-blue", surface: "bg-primary/10" },
    { id: "offer", label: t("offer"), icon: Handshake, accent: "text-accent", surface: "bg-accent/10" }
  ];
  const [selectedStage, setSelectedStage] = useState<ApplicationStage | "all">("all");
  const [stageOverrides, setStageOverrides] = useState<Record<string, ApplicationStage>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ApplicationCard | null>(null);
  const firstStage = stages[0]?.id;
  const lastStage = stages[stages.length - 1]?.id;

  const cards = useMemo(
    () =>
      applications.map((application) => ({
        ...application,
        stage: stageOverrides[application.id] ?? application.stage,
        nextStep: nextStep(stageOverrides[application.id] ?? application.stage, t)
      })),
    [applications, stageOverrides, t]
  );
  const visibleCards = selectedStage === "all"
    ? cards
    : cards.filter((application) => application.stage === selectedStage);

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

  async function confirmDelete() {
    if (!deleteTarget) {
      return;
    }

    setBusyId(deleteTarget.id);
    setNotice(null);
    try {
      await deleteApplication(deleteTarget.id);
      setDeleteTarget(null);
      notify({
        kind: "success",
        title: t("deletedTitle"),
        message: t("deletedMessage", { role: deleteTarget.role })
      });
      onChanged?.();
    } catch (error) {
      notify({
        kind: "error",
        title: t("deleteFailed"),
        message: error instanceof Error ? error.message : t("deleteFailedBody")
      });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="space-y-4">
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{t("eyebrow")}</p>
          <h2 className="mt-1 text-lg font-semibold tracking-normal">{t("title")}</h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">{t("intro")}</p>
        </div>
        <p className="text-sm text-muted-foreground">{t("activeOpportunities", { count: cards.length })}</p>
      </div>

      {notice ? <p className="mb-3 rounded-lg border border-border bg-card px-3 py-2 text-sm text-muted-foreground">{notice}</p> : null}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stages.map((stage) => {
          const StageIcon = stage.icon;
          const count = cards.filter((application) => application.stage === stage.id).length;

          return (
            <button
              key={stage.id}
              type="button"
              onClick={() => setSelectedStage(stage.id)}
              className={`flex min-h-24 items-center justify-between gap-3 rounded-lg border p-4 text-left shadow-soft transition-colors ${
                selectedStage === stage.id
                  ? "border-primary bg-primary/10"
                  : "border-border bg-card hover:bg-muted/50"
              }`}
            >
              <div className="flex items-center gap-3">
                <span className={`flex h-10 w-10 items-center justify-center rounded-lg ${stage.surface}`}>
                  <StageIcon className={`h-5 w-5 ${stage.accent}`} aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold">{stage.label}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{stageHint(stage.id, t)}</p>
                </div>
              </div>
              <span className="text-2xl font-semibold tabular-nums">{count}</span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-2">
        <StageFilterButton active={selectedStage === "all"} onClick={() => setSelectedStage("all")}>
          {t("allStages")}
        </StageFilterButton>
        {stages.map((stage) => (
          <StageFilterButton
            key={stage.id}
            active={selectedStage === stage.id}
            onClick={() => setSelectedStage(stage.id)}
          >
            {stage.label}
          </StageFilterButton>
        ))}
      </div>

      <div className="rounded-lg border border-border bg-card shadow-soft">
        <div className="grid grid-cols-[1fr_auto] gap-3 border-b border-border px-4 py-3 sm:grid-cols-[1.4fr_0.7fr_0.8fr_auto]">
          <span className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{t("roleColumn")}</span>
          <span className="hidden text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground sm:block">{t("stageColumn")}</span>
          <span className="hidden text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground sm:block">{t("nextStepColumn")}</span>
          <span className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{t("actionsColumn")}</span>
        </div>

        {visibleCards.length ? (
          <div className="divide-y divide-border">
            {visibleCards.map((application) => {
              const stage = stages.find((item) => item.id === application.stage) ?? stages[0];
              if (!stage) {
                return null;
              }
              const StageIcon = stage.icon;
              return (
                <m.article
                  key={application.id}
                  layout
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="grid gap-3 px-4 py-4 sm:grid-cols-[1.4fr_0.7fr_0.8fr_auto] sm:items-center"
                >
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold leading-5">{application.role}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{application.company}</p>
                    <div className="mt-2 flex flex-wrap gap-2 sm:hidden">
                      <StageBadge icon={StageIcon} label={stage.label} accent={stage.accent} surface={stage.surface} />
                      <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">{application.updatedAt}</span>
                    </div>
                  </div>
                  <div className="hidden sm:block">
                    <StageBadge icon={StageIcon} label={stage.label} accent={stage.accent} surface={stage.surface} />
                    <p className="mt-2 text-xs text-muted-foreground">{application.updatedAt}</p>
                  </div>
                  <div className="text-sm text-muted-foreground">
                    <p>{application.nextStep}</p>
                    <p className="mt-1 text-xs">{application.value}</p>
                  </div>
                  <div className="flex items-center gap-2 sm:justify-end">
                    <IconButton
                      label={t("moveBackward", { role: application.role })}
                      onClick={() => moveCard(application, -1)}
                      disabled={busyId === application.id || application.stage === firstStage}
                    >
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    </IconButton>
                    <IconButton
                      label={t("moveForward", { role: application.role })}
                      onClick={() => moveCard(application, 1)}
                      disabled={busyId === application.id || application.stage === lastStage}
                    >
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </IconButton>
                    <IconButton
                      label={t("deleteApplication", { role: application.role })}
                      onClick={() => setDeleteTarget(application)}
                      disabled={busyId === application.id}
                      destructive
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </IconButton>
                  </div>
                </m.article>
              );
            })}
          </div>
        ) : (
          <div className="px-4 py-10 text-center">
            <p className="text-sm font-semibold">{t("emptyTitle")}</p>
            <p className="mt-2 text-sm text-muted-foreground">{t("emptyBody")}</p>
          </div>
        )}
      </div>

      <AnimatePresence>
        {deleteTarget ? (
          <m.div
            className="fixed inset-0 z-50 flex items-center justify-center bg-navy/55 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-application-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <m.div
              className="w-full max-w-md rounded-lg border border-border bg-card p-5 shadow-soft"
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.2 }}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-danger">{t("deleteEyebrow")}</p>
                  <h2 id="delete-application-title" className="mt-2 text-lg font-semibold">{t("deleteTitle")}</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  aria-label={t("cancelDelete")}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                {t("deleteBody", { role: deleteTarget.role, company: deleteTarget.company })}
              </p>
              <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="inline-flex h-11 items-center justify-center rounded-lg border border-border bg-background px-4 text-sm font-semibold transition-colors hover:bg-muted"
                >
                  {t("cancelDelete")}
                </button>
                <button
                  type="button"
                  onClick={confirmDelete}
                  disabled={busyId === deleteTarget.id}
                  className="inline-flex h-11 items-center justify-center rounded-lg bg-danger px-4 text-sm font-semibold text-white transition-transform active:scale-[0.96] disabled:opacity-60"
                >
                  {busyId === deleteTarget.id ? t("deleting") : t("confirmDelete")}
                </button>
              </div>
            </m.div>
          </m.div>
        ) : null}
      </AnimatePresence>
    </section>
  );
}

function StageFilterButton({
  active,
  onClick,
  children
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex h-10 items-center rounded-lg px-3 text-sm font-semibold transition-colors ${
        active
          ? "bg-primary text-primary-foreground"
          : "border border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

function StageBadge({
  icon: Icon,
  label,
  accent,
  surface
}: {
  icon: LucideIcon;
  label: string;
  accent: string;
  surface: string;
}) {
  return (
    <span className={`inline-flex h-8 items-center gap-2 rounded-full px-2.5 text-xs font-semibold ${surface} ${accent}`}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {label}
    </span>
  );
}

function IconButton({
  label,
  onClick,
  disabled,
  destructive = false,
  children
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  destructive?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex h-10 w-10 items-center justify-center rounded-lg border transition-transform active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-40 ${
        destructive
          ? "border-danger/30 text-danger hover:bg-danger/10"
          : "border-border text-muted-foreground hover:bg-muted hover:text-foreground"
      }`}
      aria-label={label}
      title={label}
    >
      {children}
    </button>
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

function stageHint(
  stage: ApplicationStage,
  t: ReturnType<typeof useTranslations<"Applications">>
) {
  const values: Record<ApplicationStage, string> = {
    saved: t("savedHint"),
    applied: t("appliedHint"),
    interview: t("interviewHint"),
    offer: t("offerHint")
  };
  return values[stage];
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
