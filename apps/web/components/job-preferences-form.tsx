"use client";

import { AlertCircle, CheckCircle2, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { updatePreferences, updateProfile } from "@/lib/client-api";

type ToastState = {
  type: "success" | "error";
  title: string;
  message: string;
} | null;

export function JobPreferencesForm() {
  const [toast, setToast] = useState<ToastState>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setIsSubmitting(true);
    setToast(null);

    const validationError = validateForm(form);
    if (validationError) {
      setToast({
        type: "error",
        title: "Incorrect information",
        message: validationError
      });
      setIsSubmitting(false);
      return;
    }

    try {
      await updateProfile({
        current_title: optionalString(form.get("current_title")),
        location: optionalString(form.get("location")),
        years_experience: optionalNumber(form.get("years_experience")),
        linkedin_url: optionalString(form.get("linkedin_url")),
        github_url: optionalString(form.get("github_url")),
        portfolio_url: optionalString(form.get("portfolio_url")),
        work_authorization: optionalString(form.get("work_authorization")),
        languages: splitList(String(form.get("languages") ?? ""))
      });
      await updatePreferences({
        target_titles: splitList(String(form.get("target_titles") ?? "")),
        target_locations: splitList(String(form.get("target_locations") ?? "")),
        remote_preference: String(form.get("remote_preference") ?? "remote"),
        seniority: String(form.get("seniority") ?? "mid_senior"),
        salary_min: optionalNumber(form.get("salary_min")),
        salary_currency: String(form.get("salary_currency") ?? "USD"),
        industries: splitList(String(form.get("industries") ?? "")),
        skills: splitList(String(form.get("skills") ?? "")),
        excluded_keywords: splitList(String(form.get("excluded_keywords") ?? "")),
        visa_sponsorship_required: form.get("visa_sponsorship_required") === "on"
      });
      setToast({
        type: "success",
        title: "Preferences saved",
        message: "Your job search profile was updated."
      });
    } catch (error) {
      setToast({
        type: "error",
        title: "Incorrect information",
        message: friendlyError(error)
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <Toast toast={toast} onDismiss={() => setToast(null)} />
      <form onSubmit={submit} className="grid gap-5" noValidate>
        <section className="grid gap-4 rounded-lg border border-border bg-card p-5 shadow-soft md:grid-cols-2">
          <Input name="current_title" label="Current title" defaultValue="Backend developer" />
          <Input name="location" label="Location" defaultValue="Paris, France" />
          <Input name="years_experience" label="Years experience" defaultValue="3" type="number" />
          <Input name="work_authorization" label="Work authorization" defaultValue="EU citizen" />
          <Input name="linkedin_url" label="LinkedIn URL" placeholder="https://linkedin.com/in/..." />
          <Input name="github_url" label="GitHub URL" placeholder="https://github.com/..." />
          <Input name="portfolio_url" label="Portfolio URL" placeholder="https://..." />
          <Input name="languages" label="Languages" defaultValue="English, French" />
        </section>

        <section className="grid gap-4 rounded-lg border border-border bg-card p-5 shadow-soft md:grid-cols-2">
          <Input name="target_titles" label="Target titles" defaultValue="Backend Engineer, Platform Engineer" required />
          <Input name="target_locations" label="Target locations" defaultValue="Remote, Paris, London" required />
          <Input name="remote_preference" label="Remote preference" defaultValue="remote" required />
          <Input name="seniority" label="Seniority" defaultValue="mid_senior" required />
          <Input name="salary_min" label="Minimum salary" placeholder="Optional" type="number" />
          <Input name="salary_currency" label="Currency" defaultValue="EUR" required />
          <Input name="industries" label="Industries" defaultValue="SaaS, AI, Developer tools" />
          <Input name="skills" label="Skills" defaultValue="Python, FastAPI, React, SQL" required />
          <label className="md:col-span-2 grid gap-2 text-sm font-medium">
            Excluded keywords
            <input
              name="excluded_keywords"
              defaultValue="unpaid, commission only"
              className="h-11 rounded-lg border border-border bg-background px-3 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
            />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input name="visa_sponsorship_required" type="checkbox" className="h-4 w-4" />
            Visa sponsorship required
          </label>
        </section>

        <div className="flex flex-wrap items-center gap-3">
          <button className="h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60" disabled={isSubmitting}>
            {isSubmitting ? "Saving..." : "Save job preferences"}
          </button>
          <Link className="h-11 rounded-lg border border-border bg-card px-4 py-3 text-sm font-semibold" href="/app/resumes">
            Go to CV Studio
          </Link>
        </div>
      </form>
    </>
  );
}

function Input({
  name,
  label,
  defaultValue,
  placeholder,
  type = "text",
  required = false
}: {
  name: string;
  label: string;
  defaultValue?: string;
  placeholder?: string;
  type?: string;
  required?: boolean;
}) {
  return (
    <label className="grid gap-2 text-sm font-medium">
      <span>
        {label}
        {required ? <span className="text-rose-600"> *</span> : null}
      </span>
      <input
        name={name}
        type={type}
        defaultValue={defaultValue}
        placeholder={placeholder}
        required={required}
        className="h-11 rounded-lg border border-border bg-background px-3 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
      />
    </label>
  );
}

function Toast({ toast, onDismiss }: { toast: ToastState; onDismiss: () => void }) {
  if (!toast) {
    return null;
  }

  const Icon = toast.type === "error" ? AlertCircle : CheckCircle2;
  const classes =
    toast.type === "error"
      ? "border-rose-500/30 bg-rose-50 text-rose-950 dark:bg-rose-950 dark:text-rose-50"
      : "border-emerald-500/30 bg-emerald-50 text-emerald-950 dark:bg-emerald-950 dark:text-emerald-50";

  return (
    <div className={`fixed right-4 top-4 z-50 flex max-w-sm gap-3 rounded-lg border p-4 shadow-soft ${classes}`}>
      <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-sm font-semibold">{toast.title}</p>
        <p className="mt-1 text-sm opacity-80">{toast.message}</p>
      </div>
      <button type="button" onClick={onDismiss} className="ml-auto h-6 w-6 shrink-0" aria-label="Dismiss">
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

function validateForm(form: FormData) {
  const targetTitles = splitList(String(form.get("target_titles") ?? ""));
  const targetLocations = splitList(String(form.get("target_locations") ?? ""));
  const skills = splitList(String(form.get("skills") ?? ""));
  if (targetTitles.length === 0) {
    return "Add at least one target job title.";
  }
  if (targetLocations.length === 0) {
    return "Add at least one target location.";
  }
  if (skills.length === 0) {
    return "Add at least one skill so matching can work.";
  }

  for (const field of ["linkedin_url", "github_url", "portfolio_url"]) {
    const value = optionalString(form.get(field));
    if (value && !isValidUrl(value)) {
      return `${labelFor(field)} must be a full URL starting with http:// or https://.`;
    }
  }
  return null;
}

function labelFor(field: string) {
  const labels: Record<string, string> = {
    linkedin_url: "LinkedIn URL",
    github_url: "GitHub URL",
    portfolio_url: "Portfolio URL"
  };
  return labels[field] ?? field;
}

function friendlyError(error: unknown) {
  if (!(error instanceof Error)) {
    return "Please check the highlighted fields and try again.";
  }
  try {
    const parsed = JSON.parse(error.message) as { detail?: Array<{ msg?: string; loc?: string[] }> };
    const first = parsed.detail?.[0];
    if (first?.loc?.includes("github_url")) {
      return "GitHub URL must be a full URL, for example https://github.com/yourname.";
    }
    if (first?.msg) {
      return first.msg;
    }
  } catch {
    // Keep the generic copy below.
  }
  return "Please check your information and try again.";
}

function splitList(value: string) {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function optionalString(value: FormDataEntryValue | null) {
  const text = String(value ?? "").trim();
  return text || null;
}

function optionalNumber(value: FormDataEntryValue | null) {
  const text = String(value ?? "").trim();
  return text ? Number(text) : null;
}

function isValidUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}
