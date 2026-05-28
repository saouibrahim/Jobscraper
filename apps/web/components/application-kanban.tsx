import { CircleDot, Clock3, Handshake, SendHorizontal } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import type { ApplicationCard, ApplicationStage } from "@/lib/api";

type ApplicationKanbanProps = {
  applications: ApplicationCard[];
};

const stages: Array<{
  id: ApplicationStage;
  label: string;
  icon: LucideIcon;
  accent: string;
}> = [
  { id: "saved", label: "Saved", icon: CircleDot, accent: "text-cyan-600 dark:text-cyan-300" },
  { id: "applied", label: "Applied", icon: SendHorizontal, accent: "text-emerald-600 dark:text-emerald-300" },
  { id: "interview", label: "Interview", icon: Clock3, accent: "text-amber-600 dark:text-amber-300" },
  { id: "offer", label: "Offer", icon: Handshake, accent: "text-rose-600 dark:text-rose-300" }
];

export function ApplicationKanban({ applications }: ApplicationKanbanProps) {
  return (
    <section>
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Applications</p>
          <h2 className="mt-1 text-lg font-semibold tracking-normal">Application kanban</h2>
        </div>
        <p className="text-sm text-muted-foreground">{applications.length} active opportunities</p>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {stages.map((stage) => {
          const StageIcon = stage.icon;
          const stageApplications = applications.filter((application) => application.stage === stage.id);

          return (
            <div key={stage.id} className="min-h-[260px] rounded-lg border border-border bg-card/90 p-3 shadow-soft">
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
                  <article key={application.id} className="rounded-lg border border-border bg-background/70 p-3">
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
                  </article>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
