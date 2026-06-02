"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, FileText, Sparkles, Upload } from "lucide-react";

import {
  analyzeResume,
  listResumes,
  uploadAndAnalyzeResume,
  type ResumeAnalysis,
  type ResumeRecord
} from "@/lib/client-api";
import { customerSafeErrorMessage, errorDetail, reportSupportEvent } from "@/lib/support";

export function ResumeStudio() {
  const [resumes, setResumes] = useState<ResumeRecord[]>([]);
  const [analysis, setAnalysis] = useState<ResumeAnalysis | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [statusKind, setStatusKind] = useState<"info" | "success" | "error">("info");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [text, setText] = useState("");

  useEffect(() => {
    listResumes()
      .then(setResumes)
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
    setSelectedFile(file);
    if (isPlainTextFile(file)) {
      setText(await file.text());
      setStatusKind("info");
      setStatus("Text file loaded. PDF and DOCX files will be extracted by the backend when you analyze.");
    } else {
      setStatusKind("info");
      setStatus(`${file.name} selected. PDF and DOCX text extraction happens on the backend.`);
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setStatus(null);
    setStatusKind("info");
    try {
      const label = String(new FormData(event.currentTarget).get("label") ?? "Primary CV");
      if (!selectedFile && !text.trim()) {
        setStatusKind("error");
        setStatus("Upload a PDF/DOCX CV or paste your CV text before analyzing.");
        setIsSubmitting(false);
        return;
      }
      const response = selectedFile
        ? await uploadAndAnalyzeResume({ label, file: selectedFile, is_default: true })
        : await analyzeResume({
            label,
            file_name: "pasted-cv.txt",
            content_type: "text/plain",
            size_bytes: text.length,
            text,
            is_default: true
          });
      setAnalysis(response.analysis);
      setResumes((current) => [response.resume, ...current.filter((resume) => resume.id !== response.resume.id)]);
      setStatusKind("success");
      setStatus(providerMessage(response.analysis));
    } catch (error) {
      void reportSupportEvent({
        type: "error",
        title: "CV analysis failed",
        message: errorDetail(error),
        severity: "high",
        context: {
          fileName: selectedFile?.name,
          fileType: selectedFile?.type,
          fileSize: selectedFile?.size,
          usedPastedText: !selectedFile && Boolean(text.trim())
        }
      });
      setStatusKind("error");
      setStatus(customerSafeErrorMessage);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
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
              accept=".pdf,.docx,.txt,.md"
              onChange={onFileChange}
              className="rounded-lg border border-border bg-background p-3 text-sm"
            />
            <span className="text-xs text-muted-foreground">Supported now: PDF, DOCX, TXT, MD. Legacy `.doc` will be added later if needed.</span>
          </label>
          <label className="grid gap-2 text-sm font-medium">
            Paste CV text
            <textarea
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="Paste your CV text here if you do not want to upload a file."
              rows={12}
              className="rounded-lg border border-border bg-background p-3 text-sm outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
            />
          </label>
        </div>

        <button
          className="mt-5 inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60"
          disabled={isSubmitting}
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          {isSubmitting ? "Analyzing..." : "Analyze CV"}
        </button>
        {status ? <StatusMessage kind={statusKind} message={status} /> : null}
      </form>

      <section className="rounded-lg border border-border bg-card p-5 shadow-soft">
        <div className="flex items-center gap-2">
          <FileText className="h-5 w-5 text-primary" aria-hidden="true" />
          <h2 className="text-lg font-semibold">Analysis</h2>
        </div>

        {analysis ? (
          <div className="mt-4 grid gap-4">
            <div className="rounded-lg border border-border bg-background/70 p-3 text-sm">
              <p className="font-semibold">AI provider</p>
              <p className="mt-1 text-muted-foreground">
                {providerLabel(analysis)}
              </p>
            </div>
            <ScoreSummary analysis={analysis} />
            <Block title="Summary" text={analysis.summary} />
            <Scorecard values={analysis.scorecard} />
            <Suggestions values={analysis.suggestions} />
            <Pills title="Skills" values={analysis.skills} />
            <Pills title="Target titles" values={analysis.target_titles} />
            <Pills title="Strengths" values={analysis.strengths} />
            <Pills title="Gaps" values={analysis.gaps} />
            <Pills title="Recommended searches" values={analysis.recommended_searches} />
            <Link
              href="/app/sources"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground"
            >
              Next: choose job sites
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <p className="mt-4 text-sm text-muted-foreground">Upload or paste your CV text to generate an analysis.</p>
        )}

        <div className="mt-6 border-t border-border pt-4">
          <p className="text-sm font-semibold">Saved CVs</p>
          <div className="mt-3 space-y-2">
            {resumes.map((resume) => (
              <div key={resume.id} className="rounded-lg border border-border bg-background/70 p-3 text-sm">
                <p className="font-semibold">{resume.label}</p>
                <p className="mt-1 text-xs text-muted-foreground">{resume.file_name}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

function isPlainTextFile(file: File) {
  return file.type.startsWith("text/") || /\.(txt|md|csv)$/i.test(file.name);
}

function providerMessage(analysis: ResumeAnalysis) {
  return `Analyzed with ${providerLabel(analysis)}.`;
}

function providerLabel(analysis: ResumeAnalysis) {
  if (analysis.provider === "local") {
    return "Local analyzer";
  }
  return `${analysis.provider}${analysis.model ? ` / ${analysis.model}` : ""}`;
}

function StatusMessage({ kind, message }: { kind: "info" | "success" | "error"; message: string }) {
  const className =
    kind === "error"
      ? "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300"
      : kind === "success"
        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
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
