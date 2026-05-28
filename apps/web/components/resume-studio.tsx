"use client";

import { useEffect, useState } from "react";
import { FileText, Sparkles, Upload } from "lucide-react";

import {
  analyzeResume,
  apiBaseUrl,
  listResumes,
  uploadAndAnalyzeResume,
  type ResumeAnalysis,
  type ResumeRecord
} from "@/lib/client-api";

export function ResumeStudio() {
  const [resumes, setResumes] = useState<ResumeRecord[]>([]);
  const [analysis, setAnalysis] = useState<ResumeAnalysis | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [text, setText] = useState(
    "Python FastAPI React SQL Docker automation analytics CRM. Built dashboards, APIs, and scraping workflows."
  );

  useEffect(() => {
    listResumes()
      .then(setResumes)
      .catch(() => setResumes([]));
  }, []);

  async function onFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    setSelectedFile(file);
    if (isPlainTextFile(file)) {
      setText(await file.text());
      setStatus("Text file loaded. PDF and DOCX files will be extracted by the backend when you analyze.");
    } else {
      setStatus(`${file.name} selected. PDF and DOCX text extraction happens on the backend.`);
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setStatus(null);
    try {
      const label = String(new FormData(event.currentTarget).get("label") ?? "Primary CV");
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
      setStatus(providerMessage(response.analysis));
    } catch (error) {
      setStatus(friendlyError(error));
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
            CV text fallback
            <textarea
              value={text}
              onChange={(event) => setText(event.target.value)}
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
        {status ? <p className="mt-3 text-sm text-muted-foreground">{status}</p> : null}
        <p className="mt-3 text-xs text-muted-foreground">AI service: {apiBaseUrl().replace(":8000", ":8020")}</p>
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
                {analysis.provider === "openai"
                  ? `OpenAI${analysis.model ? ` / ${analysis.model}` : ""}`
                  : `Local fallback. ${analysis.provider_error ?? "OpenAI was not configured or the OpenAI request failed."}`}
              </p>
            </div>
            <Block title="Summary" text={analysis.summary} />
            <Pills title="Skills" values={analysis.skills} />
            <Pills title="Target titles" values={analysis.target_titles} />
            <Pills title="Strengths" values={analysis.strengths} />
            <Pills title="Gaps" values={analysis.gaps} />
            <Pills title="Recommended searches" values={analysis.recommended_searches} />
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
  if (analysis.provider === "openai") {
    return `Analyzed with OpenAI${analysis.model ? ` / ${analysis.model}` : ""}.`;
  }
  return `Analyzed with local fallback. ${
    analysis.provider_error ?? "Check OPENAI_API_KEY and AI service logs if you expected OpenAI."
  }`;
}

function friendlyError(error: unknown) {
  if (!(error instanceof Error)) {
    return "Unable to analyze CV.";
  }
  try {
    const parsed = JSON.parse(error.message) as { detail?: string };
    if (parsed.detail) {
      return parsed.detail;
    }
  } catch {
    // Keep original message below.
  }
  return error.message;
}

function Block({ title, text }: { title: string; text: string }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">{title}</p>
      <p className="mt-2 text-sm text-foreground">{text}</p>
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
