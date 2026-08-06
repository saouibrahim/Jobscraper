"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, CircleDot, ClipboardList, Clock3, Handshake, SendHorizontal, Trash2 } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { m } from "motion/react";
import { useTranslations } from "next-intl";

import { useAppFeedback } from "@/components/app-feedback";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";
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
    <section className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          {/* Visually hidden, not deleted: the page already carries "Application
              Tracker" in the topbar, so rendering it again here printed the same
              words twice, one line apart. The heading still exists for assistive
              technology and document outline — the duplication was the problem,
              not the heading. The intro below does real work and stays visible. */}
          <h2 className="sr-only">{t("title")}</h2>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">{t("intro")}</p>
        </div>
        <p className="text-sm text-muted-foreground">{t("activeOpportunities", { count: cards.length })}</p>
      </div>

      {notice ? <Alert variant="info">{notice}</Alert> : null}

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {stages.map((stage) => {
          const StageIcon = stage.icon;
          const count = cards.filter((application) => application.stage === stage.id).length;
          const active = selectedStage === stage.id;

          return (
            <button
              key={stage.id}
              type="button"
              onClick={() => setSelectedStage(stage.id)}
              aria-pressed={active}
              className={cn(
                "flex min-h-24 items-center justify-between gap-3 rounded-2xl border p-5 text-left shadow-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                active
                  ? "border-accent-border bg-accent text-accent-foreground"
                  : "border-border bg-card hover:bg-muted"
              )}
            >
              <span className="flex items-center gap-3">
                <span
                  className={cn(
                    "grid size-10 shrink-0 place-items-center rounded-xl",
                    active ? "bg-card text-accent-foreground" : "border border-accent-border bg-accent text-accent-foreground"
                  )}
                >
                  <StageIcon className="size-5" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium tracking-tight">{stage.label}</span>
                  <span className="mt-1 block text-[12.5px] text-muted-foreground">{stageHint(stage.id, t)}</span>
                </span>
              </span>
              <span className="font-mono text-2xl tabular-nums">{count}</span>
            </button>
          );
        })}
      </div>

      {/* The stage tiles above are the filter. This row used to repeat every one
          of them as a button directly underneath — the same four controls twice,
          which on a phone meant four full-width tiles followed by five more
          buttons that did nothing new. Only "all stages" was ever unique to this
          row, because the tiles have no way to express "none selected", so that
          is all that is left of it. */}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant={selectedStage === "all" ? "primary" : "outline"}
          onClick={() => setSelectedStage("all")}
          aria-pressed={selectedStage === "all"}
        >
          {t("allStages")}
        </Button>
      </div>

      <Card className="overflow-hidden">
        {/* Small uppercase labels are legal as column headings; nothing follows
            them as a headline, so the no-kicker rule does not apply here. */}
        <div className="grid grid-cols-[1fr_auto] gap-3 border-b border-border px-5 py-3 sm:grid-cols-[1.4fr_0.7fr_0.8fr_auto]">
          <span className="text-[11.5px] font-medium uppercase tracking-[0.16em] text-muted-foreground">{t("roleColumn")}</span>
          <span className="hidden text-[11.5px] font-medium uppercase tracking-[0.16em] text-muted-foreground sm:block">{t("stageColumn")}</span>
          <span className="hidden text-[11.5px] font-medium uppercase tracking-[0.16em] text-muted-foreground sm:block">{t("nextStepColumn")}</span>
          <span className="text-[11.5px] font-medium uppercase tracking-[0.16em] text-muted-foreground">{t("actionsColumn")}</span>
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
                  className="grid gap-3 px-5 py-4 sm:grid-cols-[1.4fr_0.7fr_0.8fr_auto] sm:items-center"
                >
                  <div className="min-w-0">
                    <h3 className="text-sm font-medium tracking-tight">{application.role}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{application.company}</p>
                    <div className="mt-2 flex flex-wrap gap-2 sm:hidden">
                      <Badge size="sm" variant="accent">
                        <StageIcon className="size-3.5" aria-hidden="true" />
                        {stage.label}
                      </Badge>
                      <Badge size="sm" variant="neutral">{application.updatedAt}</Badge>
                    </div>
                  </div>
                  <div className="hidden sm:block">
                    <Badge size="sm" variant="accent">
                      <StageIcon className="size-3.5" aria-hidden="true" />
                      {stage.label}
                    </Badge>
                    <p className="mt-2 text-[12.5px] text-muted-foreground">{application.updatedAt}</p>
                  </div>
                  <div className="text-sm text-muted-foreground">
                    <p>{application.nextStep}</p>
                    <p className="mt-1 text-[12.5px]">{application.value}</p>
                  </div>
                  <div className="flex items-center gap-2 sm:justify-end">
                    <Button
                      type="button"
                      size="icon"
                      variant="outline"
                      className="size-9 rounded-xl"
                      aria-label={t("moveBackward", { role: application.role })}
                      title={t("moveBackward", { role: application.role })}
                      onClick={() => moveCard(application, -1)}
                      disabled={busyId === application.id || application.stage === firstStage}
                    >
                      <ArrowLeft aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="outline"
                      className="size-9 rounded-xl"
                      aria-label={t("moveForward", { role: application.role })}
                      title={t("moveForward", { role: application.role })}
                      onClick={() => moveCard(application, 1)}
                      disabled={busyId === application.id || application.stage === lastStage}
                    >
                      <ArrowRight aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="outline"
                      className="size-9 rounded-xl border-danger/30 text-danger hover:bg-danger/10 hover:text-danger"
                      aria-label={t("deleteApplication", { role: application.role })}
                      title={t("deleteApplication", { role: application.role })}
                      onClick={() => setDeleteTarget(application)}
                      disabled={busyId === application.id}
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </div>
                </m.article>
              );
            })}
          </div>
        ) : (
          <EmptyState
            className="border-0 shadow-none"
            icon={ClipboardList}
            title={t("emptyTitle")}
            description={t("emptyBody")}
          />
        )}
      </Card>

      {/* Was a hand-rolled m.div with role="dialog": no focus trap, no Escape,
          no scroll lock. Radix supplies all three for a destructive action. */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteTarget(null);
          }
        }}
      >
        {deleteTarget ? (
          <DialogContent closeLabel={t("cancelDelete")}>
            <DialogTitle>{t("deleteTitle")}</DialogTitle>
            <DialogDescription>
              {t("deleteBody", { role: deleteTarget.role, company: deleteTarget.company })}
            </DialogDescription>
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" onClick={() => setDeleteTarget(null)}>
                {t("cancelDelete")}
              </Button>
              <Button
                type="button"
                variant="danger"
                onClick={confirmDelete}
                disabled={busyId === deleteTarget.id}
              >
                {busyId === deleteTarget.id ? t("deleting") : t("confirmDelete")}
              </Button>
            </div>
          </DialogContent>
        ) : null}
      </Dialog>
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
