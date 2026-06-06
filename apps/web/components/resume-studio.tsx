"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, FileText, LoaderCircle, Sparkles, Trash2, Upload } from "lucide-react";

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
import { customerSafeErrorMessage, errorDetail, reportSupportEvent } from "@/lib/support";

export function ResumeStudio() {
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
        setStatus(customerSafeErrorMessage);
      });
  }, []);

  async function onFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    if (!isSupportedCvFile(file)) {
      setSelectedFile(null);
      setStatusKind("error");
      setStatus("Please upload a PDF or DOCX resume. Text files and legacy Word files are not accepted.");
      event.currentTarget.value = "";
      return;
    }
    setSelectedFile(file);
    setStatusKind("info");
    setStatus(`${file.name} selected. We will scan it safely before analysis.`);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setStatus(null);
    setStatusKind("info");
    try {
      const label = String(new FormData(event.currentTarget).get("label") ?? "Primary CV");
      if (resumes.length >= 3) {
        setStatusKind("error");
        setStatus("You can save up to 3 CVs. Delete one before uploading another.");
        setIsSubmitting(false);
        return;
      }
      if (!selectedFile) {
        setStatusKind("error");
        setStatus("Upload a PDF or DOCX resume before analyzing.");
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
          ? "CV analyzed and saved. You can review preferences or choose sources next."
          : "CV analyzed and saved. Complete the required preferences before choosing sources."
      );
      notify({
        kind: "success",
        title: "CV analyzed and saved",
        message: `${response.resume.label} is ready for job matching.`
      });
    } catch (error) {
      void reportSupportEvent({
        type: "error",
        title: "CV analysis failed",
        message: errorDetail(error),
        severity: "high",
        context: {
          fileName: selectedFile?.name,
          fileType: selectedFile?.type,
          fileSize: selectedFile?.size
        }
      });
      setStatusKind("error");
      setStatus(resumeUploadErrorMessage(error));
      notify({
        kind: "error",
        title: "CV analysis failed",
        message: resumeUploadErrorMessage(error)
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  function selectResume(resume: ResumeRecord) {
    setSelectedResumeId(resume.id);
    setAnalysis(resume.analysis ?? null);
    setStatusKind("info");
    setStatus(resume.analysis ? `Showing saved analysis for ${resume.label}.` : `${resume.label} is saved but has no analysis yet.`);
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
      setStatus(`${updated.label} will now be used for scraping recommendations and listing compatibility.`);
      notify({
        kind: "success",
        title: "Default CV updated",
        message: `${updated.label} will be used for job matching.`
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
      setStatus(customerSafeErrorMessage);
      notify({
        kind: "error",
        title: "CV selection not saved",
        message: customerSafeErrorMessage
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
      setStatus("Saved CV deleted.");
      notify({
        kind: "success",
        title: "CV deleted",
        message: `${resume.label} and its saved analysis were removed.`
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
      setStatus(customerSafeErrorMessage);
      notify({
        kind: "error",
        title: "CV not deleted",
        message: customerSafeErrorMessage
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
      <div className="grid gap-5 xl:grid-cols-[1fr_0.85fr]">
      <form onSubmit={submit} className="rounded-lg border border-border bg-card p-5 shadow-soft">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">CV Upload</p>
            <h2 className="mt-1 text-lg font-semibold">Analyze your CV</h2>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Upload className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>

        <div className="mt-5 grid gap-4">
          <label className="grid gap-2 text-sm font-medium">
            CV label
            <input
              name="label"
              defaultValue="Primary CV"
              className="h-11 rounded-lg border border-border bg-background px-3 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
            />
          </label>
          <label className="grid gap-2 text-sm font-medium">
            Upload CV
            <input
              type="file"
              accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={onFileChange}
              className="rounded-lg border border-border bg-background p-3 text-sm"
            />
            <span className="text-xs text-muted-foreground">Supported formats: PDF and DOCX resumes up to 8 MB.</span>
          </label>
        </div>

        <button
          className="mt-5 inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60"
          disabled={isSubmitting || resumes.length >= 3}
        >
          {isSubmitting ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Sparkles className="h-4 w-4" aria-hidden="true" />}
          {isSubmitting ? "Analyzing..." : "Analyze CV"}
        </button>
        {resumes.length >= 3 ? (
          <p className="mt-3 rounded-lg border border-primary/30 bg-primary/10 p-3 text-sm text-primary">
            CV limit reached. Delete one saved CV before uploading another.
          </p>
        ) : null}
        {status ? <StatusMessage kind={statusKind} message={status} /> : null}
      </form>

      <section className="rounded-lg border border-border bg-card p-5 shadow-soft">
        <div className="flex items-center gap-2">
          <FileText className="h-5 w-5 text-primary" aria-hidden="true" />
          <h2 className="text-lg font-semibold">Analysis</h2>
        </div>

        {isSubmitting ? (
          <AnalysisLoading />
        ) : analysis ? (
          <div className="mt-4 grid gap-4">
            {selectedResume ? (
              <div className="rounded-lg border border-border bg-background/70 p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold">{selectedResume.label}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {selectedResume.is_default ? "Used for scraping and listing compatibility" : "Saved CV analysis"}
                    </p>
                  </div>
                  {!selectedResume.is_default ? (
                    <button
                      type="button"
                      onClick={() => setResumeForScraping(selectedResume)}
                      disabled={isMutatingResume}
                      className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-60"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Use for scraping
                    </button>
                  ) : null}
                </div>
              </div>
            ) : null}
            <ScoreSummary analysis={analysis} />
            <Block title="Summary" text={analysis.summary} />
            <Scorecard values={analysis.scorecard} />
            <Suggestions values={analysis.suggestions} />
            <Pills title="Skills" values={analysis.skills} />
            <Pills title="Target titles" values={analysis.target_titles} />
            <Pills title="Strengths" values={analysis.strengths} />
            <Pills title="Gaps" values={analysis.gaps} />
            <Pills title="Recommended searches" values={analysis.recommended_searches} />
            <div className="grid gap-2 sm:grid-cols-2">
              <Link
                href="/app/job-preferences"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground"
              >
                {preferencesReady ? "Review preferences" : "Complete preferences"}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={() => preferencesReady ? router.push("/app/sources") : router.push("/app/job-preferences")}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-border bg-background px-4 text-sm font-semibold transition hover:bg-muted"
              >
                {preferencesReady ? "Choose sources" : "Finish required fields"}
              </button>
            </div>
          </div>
        ) : (
          <p className="mt-4 text-sm text-muted-foreground">
            {selectedResume ? "This saved CV does not have an analysis yet. Upload the PDF or DOCX again to analyze it." : "Upload a PDF or DOCX resume to generate an analysis."}
          </p>
        )}
      </section>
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
  const selectedResume = resumes.find((resume) => resume.id === selectedResumeId) ?? null;

  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-soft">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Saved CVs</p>
          <h2 className="mt-1 text-lg font-semibold">Choose the CV used for matching</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Save up to 3 CVs. The default CV is used for source recommendations and listing compatibility.
          </p>
        </div>
        {selectedResume ? (
          <span className="w-fit rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">
            Selected: {selectedResume.label}
          </span>
        ) : null}
      </div>
      <div className="mt-4 grid gap-3 lg:grid-cols-3">
        {resumes.map((resume) => {
          const isSelected = resume.id === selectedResumeId;
          return (
            <article
              key={resume.id}
              className={`rounded-lg border p-3 text-sm transition ${
                isSelected ? "border-primary bg-primary/10" : "border-border bg-background/70"
              }`}
            >
              <button type="button" onClick={() => onSelect(resume)} className="w-full text-left">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{resume.label}</p>
                    <p className="mt-1 truncate text-xs text-muted-foreground">{resume.file_name}</p>
                  </div>
                  {resume.is_default ? (
                    <span className="shrink-0 rounded-full bg-primary/15 px-2 py-1 text-[11px] font-semibold text-primary">
                      Default
                    </span>
                  ) : null}
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  {resume.analysis ? `Saved score: ${resume.analysis.overall_score}/100` : "No analysis saved yet"}
                </p>
              </button>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onUseForScraping(resume)}
                  disabled={resume.is_default || isMutatingResume}
                  className="inline-flex h-9 items-center gap-2 rounded-lg border border-border px-3 text-xs font-semibold text-foreground transition hover:bg-muted disabled:opacity-55"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Use for scraping
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(resume)}
                  disabled={isMutatingResume}
                              className="inline-flex h-9 items-center gap-2 rounded-lg border border-danger/30 px-3 text-xs font-semibold text-danger transition hover:bg-danger/10 disabled:opacity-55"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Delete
                </button>
              </div>
            </article>
          );
        })}
        {resumes.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border bg-background/70 p-4 text-sm text-muted-foreground lg:col-span-3">
            No saved CVs yet. Upload a PDF or DOCX resume below to start.
          </p>
        ) : null}
      </div>
    </section>
  );
}

function AnalysisLoading() {
  return (
    <div className="mt-4 rounded-lg border border-border bg-background/70 p-5 text-center">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
        <LoaderCircle className="h-8 w-8 animate-spin" aria-hidden="true" />
      </div>
      <p className="mt-4 text-sm font-semibold">Analyzing your CV</p>
      <p className="mt-2 text-sm text-muted-foreground">
        Extracting skills, checking ATS readiness, scoring the CV, and preparing recommendations.
      </p>
      <div className="mt-5 grid gap-2 text-left text-xs text-muted-foreground">
        {["Reading document text", "Finding role keywords", "Scoring strengths and gaps"].map((item) => (
          <div key={item} className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2">
            <span className="h-2 w-2 animate-pulse rounded-full bg-primary" />
            {item}
          </div>
        ))}
      </div>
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
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 px-4 backdrop-blur-sm">
      <section className="w-full max-w-md rounded-lg border border-border bg-card p-5 shadow-soft">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-danger/10 text-danger">
            <Trash2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-lg font-semibold">Delete saved CV?</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              This removes <span className="font-semibold text-foreground">{resume.label}</span> and its saved analysis from your workspace.
            </p>
          </div>
        </div>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={isDeleting}
            className="h-10 rounded-lg border border-border px-4 text-sm font-semibold transition hover:bg-muted disabled:opacity-60"
          >
            Keep CV
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isDeleting}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-danger px-4 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
          >
            {isDeleting ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Trash2 className="h-4 w-4" aria-hidden="true" />}
            {isDeleting ? "Deleting..." : "Delete CV"}
          </button>
        </div>
      </section>
    </div>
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

function resumeUploadErrorMessage(error: unknown) {
  const detail = errorDetail(error);
  if (
    detail.includes("PDF") ||
    detail.includes("DOCX") ||
    detail.includes("CV") ||
    detail.includes("resume") ||
    detail.includes("macro") ||
    detail.includes("encrypted") ||
    detail.includes("executable") ||
    detail.includes("readable text") ||
    detail.includes("selectable text")
  ) {
    return detail;
  }
  return customerSafeErrorMessage;
}

function StatusMessage({ kind, message }: { kind: "info" | "success" | "error"; message: string }) {
  const className =
    kind === "error"
      ? "border-danger/30 bg-danger/10 text-danger"
      : kind === "success"
        ? "border-accent/30 bg-accent/10 text-accent"
        : "border-border bg-background text-muted-foreground";

  return <p className={`mt-3 rounded-lg border p-3 text-sm ${className}`}>{message}</p>;
}

function Block({ title, text }: { title: string; text: string }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">{title}</p>
      <p className="mt-2 text-sm text-foreground">{text}</p>
    </div>
  );
}

function ScoreSummary({ analysis }: { analysis: ResumeAnalysis }) {
  const score = Math.max(0, Math.min(100, analysis.overall_score ?? 0));
  return (
    <div className="grid gap-3 rounded-lg border border-border bg-background/70 p-4 md:grid-cols-[96px_1fr] md:items-center">
      <div className="flex h-24 w-24 items-center justify-center rounded-full border-8 border-primary/20 bg-primary/10">
        <span className="text-2xl font-bold">{score}</span>
      </div>
      <div>
        <p className="font-semibold">CV score</p>
        <p className="mt-1 text-sm text-muted-foreground">
          This score reflects ATS readiness, measurable impact, structure, and job-search relevance.
        </p>
      </div>
    </div>
  );
}

function Scorecard({ values }: { values: ResumeAnalysis["scorecard"] }) {
  if (!values.length) {
    return null;
  }

  return (
    <div>
      <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Scorecard</p>
      <div className="mt-2 grid gap-2">
        {values.map((item) => (
          <div key={item.dimension} className="rounded-lg border border-border bg-background/70 p-3">
            <div className="flex items-center justify-between gap-3 text-sm">
              <p className="font-semibold">{item.dimension}</p>
              <span className="font-semibold text-primary">{item.score}/100</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary" style={{ width: `${item.score}%` }} />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{item.rationale}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function Suggestions({ values }: { values: ResumeAnalysis["suggestions"] }) {
  if (!values.length) {
    return null;
  }

  return (
    <div>
      <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Priority fixes</p>
      <div className="mt-2 grid gap-2">
        {values.map((item) => (
          <div key={item.title} className="rounded-lg border border-border bg-background/70 p-3 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-semibold">{item.title}</p>
              <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold uppercase text-muted-foreground">
                {item.impact}
              </span>
            </div>
            <p className="mt-2 text-muted-foreground">{item.why}</p>
            {item.example_rewrite ? <p className="mt-2 text-xs text-foreground">{item.example_rewrite}</p> : null}
          </div>
        ))}
      </div>
    </div>
  );
}

function Pills({ title, values }: { title: string; values: string[] }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">{title}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {(values.length ? values : ["None yet"]).map((value) => (
          <span key={value} className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">
            {value}
          </span>
        ))}
      </div>
    </div>
  );
}
