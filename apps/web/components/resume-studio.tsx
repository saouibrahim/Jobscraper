"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, FileText, LoaderCircle, Sparkles, Trash2, Upload } from "lucide-react";
import { useTranslations } from "next-intl";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, fieldClass } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

import {
  deleteResume,
  getPreferences,
  listResumes,
  updateResume,
  uploadAndAnalyzeResume,
  type JobSearchPreferences,
  type ResumeAnalysis,
  type ResumeRecord
} from "@/lib/client-api";
import { useAppFeedback } from "@/components/app-feedback";
import { errorDetail, reportSupportEvent } from "@/lib/support";

export function ResumeStudio() {
  const t = useTranslations("Resume");
  const router = useRouter();
  const { notify } = useAppFeedback();
  const [resumes, setResumes] = useState<ResumeRecord[]>([]);
  const [analysis, setAnalysis] = useState<ResumeAnalysis | null>(null);
  const [preferences, setPreferences] = useState<JobSearchPreferences | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [statusKind, setStatusKind] = useState<"info" | "success" | "error">("info");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isMutatingResume, setIsMutatingResume] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedResumeId, setSelectedResumeId] = useState<string | null>(null);
  const [resumePendingDelete, setResumePendingDelete] = useState<ResumeRecord | null>(null);

  useEffect(() => {
    Promise.all([listResumes(), getPreferences().catch(() => null)])
      .then(([items, preferenceData]) => {
        setResumes(items);
        setPreferences(preferenceData);
        const selected = chooseInitialResume(items);
        setSelectedResumeId(selected?.id ?? null);
        setAnalysis(selected?.analysis ?? null);
      })
      .catch((error) => {
        void reportSupportEvent({
          type: "error",
          title: "CV list failed",
          message: errorDetail(error),
          severity: "medium"
        });
        setStatusKind("error");
        setStatus(t("genericError"));
      });
  }, [t]);

  async function onFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    if (!isSupportedCvFile(file)) {
      setSelectedFile(null);
      setStatusKind("error");
      setStatus(t("invalidFormat"));
      event.currentTarget.value = "";
      return;
    }
    setSelectedFile(file);
    setStatusKind("info");
    setStatus(t("fileSelected", { file: file.name }));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setStatus(null);
    setStatusKind("info");
    try {
      const label = String(new FormData(event.currentTarget).get("label") ?? t("primaryCv"));
      if (resumes.length >= 3) {
        setStatusKind("error");
        setStatus(t("limitMessage"));
        setIsSubmitting(false);
        return;
      }
      if (!selectedFile) {
        setStatusKind("error");
        setStatus(t("uploadBeforeAnalyze"));
        setIsSubmitting(false);
        return;
      }
      const response = await uploadAndAnalyzeResume({ label, file: selectedFile, is_default: true });
      const updatedPreferences = await getPreferences().catch(() => preferences);
      setAnalysis(response.analysis);
      setPreferences(updatedPreferences);
      setSelectedResumeId(response.resume.id);
      setResumes((current) => [
        response.resume,
        ...current
          .filter((resume) => resume.id !== response.resume.id)
          .map((resume) => ({ ...resume, is_default: false }))
      ]);
      setStatusKind("success");
      setSelectedFile(null);
      setStatus(
        hasRequiredPreferences(updatedPreferences)
          ? t("analyzedReady")
          : t("analyzedNeedsPreferences")
      );
      notify({
        kind: "success",
        title: t("analyzedTitle"),
        message: t("readyForMatching", { label: response.resume.label })
      });
    } catch (error) {
      void reportSupportEvent({
        type: "error",
        title: t("analysisFailed"),
        message: errorDetail(error),
        severity: "high",
        context: {
          fileName: selectedFile?.name,
          fileType: selectedFile?.type,
          fileSize: selectedFile?.size
        }
      });
      setStatusKind("error");
      setStatus(resumeUploadErrorMessage(error, t));
      notify({
        kind: "error",
        title: t("analysisFailed"),
        message: resumeUploadErrorMessage(error, t)
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  function selectResume(resume: ResumeRecord) {
    setSelectedResumeId(resume.id);
    setAnalysis(resume.analysis ?? null);
    setStatusKind("info");
    setStatus(resume.analysis ? t("showingAnalysis", { label: resume.label }) : t("savedWithoutAnalysis", { label: resume.label }));
  }

  async function setResumeForScraping(resume: ResumeRecord) {
    setIsMutatingResume(true);
    setStatus(null);
    setStatusKind("info");
    try {
      const updated = await updateResume(resume.id, { is_default: true });
      setResumes((current) =>
        current.map((item) =>
          item.id === updated.id ? updated : { ...item, is_default: false }
        )
      );
      setSelectedResumeId(updated.id);
      setAnalysis(updated.analysis ?? null);
      setStatusKind("success");
      setStatus(t("defaultUpdatedStatus", { label: updated.label }));
      notify({
        kind: "success",
        title: t("defaultUpdated"),
        message: t("usedForMatching", { label: updated.label })
      });
    } catch (error) {
      void reportSupportEvent({
        type: "error",
        title: "Default CV update failed",
        message: errorDetail(error),
        severity: "medium",
        context: { resumeId: resume.id }
      });
      setStatusKind("error");
      setStatus(t("genericError"));
      notify({
        kind: "error",
        title: t("selectionNotSaved"),
        message: t("genericError")
      });
    } finally {
      setIsMutatingResume(false);
    }
  }

  async function removeResume(resume: ResumeRecord) {
    setIsMutatingResume(true);
    setStatus(null);
    setStatusKind("info");
    try {
      await deleteResume(resume.id);
      const nextResumes = await listResumes();
      const selected = selectedResumeId === resume.id ? chooseInitialResume(nextResumes) : nextResumes.find((item) => item.id === selectedResumeId);
      setResumes(nextResumes);
      setSelectedResumeId(selected?.id ?? null);
      setAnalysis(selected?.analysis ?? null);
      setResumePendingDelete(null);
      setStatusKind("success");
      setStatus(t("deletedStatus"));
      notify({
        kind: "success",
        title: t("deletedTitle"),
        message: t("deletedMessage", { label: resume.label })
      });
    } catch (error) {
      void reportSupportEvent({
        type: "error",
        title: "CV deletion failed",
        message: errorDetail(error),
        severity: "medium",
          context: { resumeId: resume.id }
      });
      setStatusKind("error");
      setStatus(t("genericError"));
      notify({
        kind: "error",
        title: t("notDeleted"),
        message: t("genericError")
      });
      setResumePendingDelete(null);
    } finally {
      setIsMutatingResume(false);
    }
  }

  const selectedResume = resumes.find((resume) => resume.id === selectedResumeId) ?? null;
  const preferencesReady = hasRequiredPreferences(preferences);

  return (
    <div className="grid gap-5">
      {resumePendingDelete ? (
        <ConfirmDeleteResumeDialog
          resume={resumePendingDelete}
          isDeleting={isMutatingResume}
          onCancel={() => setResumePendingDelete(null)}
          onConfirm={() => removeResume(resumePendingDelete)}
        />
      ) : null}
      <SavedCvPanel
        resumes={resumes}
        selectedResumeId={selectedResumeId}
        isMutatingResume={isMutatingResume}
        onSelect={selectResume}
        onUseForScraping={setResumeForScraping}
        onDelete={setResumePendingDelete}
      />
      {/*
        Stacked, not side by side. These two panels have wildly different
        heights — the upload form is a handful of fields, the analysis runs to
        a scorecard, priority fixes, skills, target titles, strengths and gaps.
        As columns, the left one ended a third of the way down and the reader
        was left scrolling past a tall empty gutter to keep reading the right.
        A short block above a long one has no such gap, and it also gives the
        analysis the full width its chip lists and score bars want.
      */}
      <div className="grid gap-5">
      <Card asChild>
        <form onSubmit={submit} className="p-6">
          <div className="flex items-start justify-between gap-4">
            <h2 className="text-lg font-medium tracking-tight">{t("analyzeTitle")}</h2>
            <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-accent-border bg-accent text-accent-foreground">
              <Upload className="size-5" aria-hidden="true" />
            </span>
          </div>

          <div className="mt-5 grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="cv-label">{t("cvLabel")}</Label>
              <Input id="cv-label" name="label" defaultValue={t("primaryCv")} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="cv-file">{t("uploadCv")}</Label>
              <input
                id="cv-file"
                type="file"
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={onFileChange}
                className={cn(fieldClass, "h-auto py-2.5 file:mr-3 file:rounded-full file:border-0 file:bg-accent file:px-3 file:py-1.5 file:text-[13px] file:font-medium file:text-accent-foreground")}
              />
              <span className="text-[12.5px] text-muted-foreground">{t("supportedFormats")}</span>
            </div>
          </div>

          <Button type="submit" className="mt-5" disabled={isSubmitting || resumes.length >= 3}>
            {isSubmitting ? (
              <LoaderCircle className="motion-safe:animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles aria-hidden="true" />
            )}
            {isSubmitting ? t("analyzing") : t("analyzeCv")}
          </Button>
          {resumes.length >= 3 ? (
            <Alert variant="warning" className="mt-4">
              {t("limitReached")}
            </Alert>
          ) : null}
          {status ? <StatusMessage kind={statusKind} message={status} /> : null}
        </form>
      </Card>

      <Card className="p-6">
        <div className="flex items-center gap-2">
          <FileText className="size-5 text-muted-foreground" aria-hidden="true" />
          <h2 className="text-lg font-medium tracking-tight">{t("analysis")}</h2>
        </div>

        {isSubmitting ? (
          <AnalysisLoading />
        ) : analysis ? (
          <div className="mt-5 grid gap-5">
            {selectedResume ? (
              <div className="rounded-xl border border-border p-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-medium tracking-tight">{selectedResume.label}</p>
                    <p className="mt-1 text-[12.5px] text-muted-foreground">
                      {selectedResume.is_default ? t("usedForScraping") : t("savedAnalysis")}
                    </p>
                  </div>
                  {!selectedResume.is_default ? (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setResumeForScraping(selectedResume)}
                      disabled={isMutatingResume}
                    >
                      <CheckCircle2 aria-hidden="true" />
                      {t("useForScraping")}
                    </Button>
                  ) : null}
                </div>
              </div>
            ) : null}
            <ScoreSummary analysis={analysis} />
            <Block title={t("summary")} text={analysis.summary} />
            <Scorecard values={analysis.scorecard} />
            <Suggestions values={analysis.suggestions} />
            <Pills title={t("skills")} values={analysis.skills} />
            <Pills title={t("targetTitles")} values={analysis.target_titles} />
            <Pills title={t("strengths")} values={analysis.strengths} />
            <Pills title={t("gaps")} values={analysis.gaps} />
            <Pills title={t("recommendedSearches")} values={analysis.recommended_searches} />
            <div className="grid gap-2 sm:grid-cols-2">
              <Button asChild>
                <Link href="/workspace/job-preferences">
                  {preferencesReady ? t("reviewPreferences") : t("completePreferences")}
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => preferencesReady ? router.push("/workspace/listings") : router.push("/workspace/job-preferences")}
              >
                {preferencesReady ? t("findJobs") : t("finishRequiredFields")}
              </Button>
            </div>
          </div>
        ) : (
          <p className="mt-5 text-sm text-muted-foreground">
            {selectedResume ? t("savedNoAnalysis") : t("uploadToAnalyze")}
          </p>
        )}
      </Card>
      </div>
    </div>
  );
}

function SavedCvPanel({
  resumes,
  selectedResumeId,
  isMutatingResume,
  onSelect,
  onUseForScraping,
  onDelete
}: {
  resumes: ResumeRecord[];
  selectedResumeId: string | null;
  isMutatingResume: boolean;
  onSelect: (resume: ResumeRecord) => void;
  onUseForScraping: (resume: ResumeRecord) => void;
  onDelete: (resume: ResumeRecord) => void;
}) {
  const t = useTranslations("Resume");
  const selectedResume = resumes.find((resume) => resume.id === selectedResumeId) ?? null;

  return (
    <Card className="p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-lg font-medium tracking-tight">{t("chooseCv")}</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{t("savedCvsBody")}</p>
        </div>
        {selectedResume ? (
          <Badge size="sm" variant="neutral" className="w-fit">
            {t("selected", { label: selectedResume.label })}
          </Badge>
        ) : null}
      </div>
      <div className="mt-5 grid gap-3 lg:grid-cols-3">
        {resumes.map((resume) => {
          const isSelected = resume.id === selectedResumeId;
          return (
            <article
              key={resume.id}
              className={cn(
                "rounded-xl border p-4 text-sm transition-colors",
                isSelected ? "border-accent-border bg-accent" : "border-border"
              )}
            >
              <button
                type="button"
                onClick={() => onSelect(resume)}
                className="w-full rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
              >
                <span className="flex items-start justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block truncate font-medium tracking-tight">{resume.label}</span>
                    <span className="mt-1 block truncate text-[12.5px] text-muted-foreground">{resume.file_name}</span>
                  </span>
                  {resume.is_default ? (
                    <Badge size="sm" variant="success" className="shrink-0">
                      {t("default")}
                    </Badge>
                  ) : null}
                </span>
                <span className="mt-2 block text-[12.5px] text-muted-foreground">
                  {resume.analysis ? t("savedScore", { score: resume.analysis.overall_score }) : t("noAnalysisYet")}
                </span>
              </button>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onUseForScraping(resume)}
                  disabled={resume.is_default || isMutatingResume}
                >
                  <CheckCircle2 aria-hidden="true" />
                  {t("useForScraping")}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="border-danger/30 text-danger hover:bg-danger/10 hover:text-danger"
                  onClick={() => onDelete(resume)}
                  disabled={isMutatingResume}
                >
                  <Trash2 aria-hidden="true" />
                  {t("delete")}
                </Button>
              </div>
            </article>
          );
        })}
        {resumes.length === 0 ? (
          <EmptyState
            className="lg:col-span-3"
            icon={FileText}
            title={t("chooseCv")}
            description={t("noSavedCvs")}
          />
        ) : null}
      </div>
    </Card>
  );
}

function AnalysisLoading() {
  const t = useTranslations("Resume");
  return (
    <div className="mt-5 grid gap-3" role="status" aria-busy="true" aria-label={t("analyzingTitle")}>
      {/* Shaped like the analysis it replaces, not a spinner: score block,
          summary lines, then the scorecard rows. */}
      <div className="rounded-xl border border-border p-4">
        <div className="flex items-center gap-4">
          <Skeleton className="size-20 rounded-full" />
          <div className="min-w-0 flex-1">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="mt-2 h-3 w-full max-w-xs" />
          </div>
        </div>
      </div>
      <Skeleton className="h-3 w-24" />
      <Skeleton className="h-3 w-full" />
      <Skeleton className="h-3 w-4/5" />
      {[0, 1, 2].map((row) => (
        <div key={row} className="rounded-xl border border-border p-4">
          <div className="flex items-center justify-between gap-3">
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="h-3.5 w-12" />
          </div>
          <Skeleton className="mt-3 h-2 w-full rounded-full" />
        </div>
      ))}
      <p className="sr-only">{t("analyzingBody")}</p>
    </div>
  );
}

function ConfirmDeleteResumeDialog({
  resume,
  isDeleting,
  onCancel,
  onConfirm
}: {
  resume: ResumeRecord;
  isDeleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const t = useTranslations("Resume");
  return (
    // Was a bare div with no role, no aria-modal, no focus trap and no Escape
    // handling — dialog semantics were entirely absent on a destructive action.
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !isDeleting) {
          onCancel();
        }
      }}
    >
      <DialogContent closeLabel={t("keepCv")}>
        <span className="grid size-10 place-items-center rounded-xl bg-danger/10 text-danger">
          <Trash2 className="size-5" aria-hidden="true" />
        </span>
        <DialogTitle className="mt-5">{t("deleteQuestion")}</DialogTitle>
        <DialogDescription>
          {t.rich("deleteBody", {
            label: () => <span className="font-medium text-foreground">{resume.label}</span>
          })}
        </DialogDescription>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={onCancel} disabled={isDeleting}>
            {t("keepCv")}
          </Button>
          <Button type="button" variant="danger" onClick={onConfirm} disabled={isDeleting}>
            {isDeleting ? (
              <LoaderCircle className="motion-safe:animate-spin" aria-hidden="true" />
            ) : (
              <Trash2 aria-hidden="true" />
            )}
            {isDeleting ? t("deleting") : t("deleteCv")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function isSupportedCvFile(file: File) {
  return (
    file.type === "application/pdf" ||
    file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    /\.(pdf|docx)$/i.test(file.name)
  );
}

function chooseInitialResume(resumes: ResumeRecord[]) {
  return resumes.find((resume) => resume.is_default) ?? resumes[0] ?? null;
}

function hasRequiredPreferences(preferences: JobSearchPreferences | null) {
  return Boolean(
    preferences?.target_titles?.length &&
      preferences.target_locations?.length &&
      preferences.skills?.length
  );
}

function resumeUploadErrorMessage(
  error: unknown,
  t: ReturnType<typeof useTranslations<"Resume">>
) {
  const detail = errorDetail(error);
  const normalized = detail.toLowerCase();
  if (normalized.includes("macro") || normalized.includes("executable")) {
    return t("unsafeFile");
  }
  if (normalized.includes("encrypted") || normalized.includes("password")) {
    return t("encryptedFile");
  }
  if (normalized.includes("readable text") || normalized.includes("selectable text")) {
    return t("unreadableFile");
  }
  if (
    normalized.includes("pdf") ||
    normalized.includes("docx") ||
    normalized.includes("cv") ||
    normalized.includes("resume")
  ) {
    return t("invalidFormat");
  }
  return t("genericError");
}

function StatusMessage({ kind, message }: { kind: "info" | "success" | "error"; message: string }) {
  return (
    <Alert variant={kind === "error" ? "danger" : kind === "success" ? "info" : "warning"} className="mt-4">
      {message}
    </Alert>
  );
}

function Block({ title, text }: { title: string; text: string }) {
  return (
    <div>
      <p className="text-[11.5px] font-medium uppercase tracking-[0.14em] text-muted-foreground">{title}</p>
      <p className="mt-3 text-sm leading-relaxed">{text}</p>
    </div>
  );
}

function ScoreSummary({ analysis }: { analysis: ResumeAnalysis }) {
  const t = useTranslations("Resume");
  const score = Math.max(0, Math.min(100, analysis.overall_score ?? 0));
  return (
    <div className="rounded-xl border border-border p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="font-medium tracking-tight">{t("cvScore")}</p>
        <span className="font-mono text-2xl tabular-nums">{score}</span>
      </div>
      <Progress className="mt-3" value={score} label={t("cvScore")} />
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{t("cvScoreBody")}</p>
    </div>
  );
}

function Scorecard({ values }: { values: ResumeAnalysis["scorecard"] }) {
  const t = useTranslations("Resume");
  if (!values.length) {
    return null;
  }

  return (
    <div>
      <p className="text-[11.5px] font-medium uppercase tracking-[0.14em] text-muted-foreground">{t("scorecard")}</p>
      <div className="mt-3 grid gap-2">
        {values.map((item) => (
          <div key={item.dimension} className="rounded-xl border border-border p-4">
            <div className="flex items-center justify-between gap-3 text-sm">
              <p className="font-medium tracking-tight">{item.dimension}</p>
              <span className="font-mono text-[12.5px] tabular-nums text-muted-foreground">{item.score}/100</span>
            </div>
            <Progress className="mt-2" value={item.score} label={item.dimension} />
            <p className="mt-2 text-[12.5px] text-muted-foreground">{item.rationale}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function Suggestions({ values }: { values: ResumeAnalysis["suggestions"] }) {
  const t = useTranslations("Resume");
  if (!values.length) {
    return null;
  }

  return (
    <div>
      <p className="text-[11.5px] font-medium uppercase tracking-[0.14em] text-muted-foreground">{t("priorityFixes")}</p>
      <div className="mt-3 grid gap-2">
        {values.map((item) => (
          <div key={item.title} className="rounded-xl border border-border p-4 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-medium tracking-tight">{item.title}</p>
              <Badge size="sm" variant="neutral">{item.impact}</Badge>
            </div>
            <p className="mt-2 leading-relaxed text-muted-foreground">{item.why}</p>
            {item.example_rewrite ? (
              <p className="mt-2 text-[12.5px] leading-relaxed">{item.example_rewrite}</p>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}

function Pills({ title, values }: { title: string; values: string[] }) {
  const t = useTranslations("Resume");
  return (
    <div>
      <p className="text-[11.5px] font-medium uppercase tracking-[0.14em] text-muted-foreground">{title}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {(values.length ? values : [t("noneYet")]).map((value) => (
          <Badge key={value} size="sm" variant="neutral">
            {value}
          </Badge>
        ))}
      </div>
    </div>
  );
}
