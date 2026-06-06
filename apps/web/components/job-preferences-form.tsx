"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { useAppFeedback } from "@/components/app-feedback";
import {
  getPreferences,
  getProfile,
  updatePreferences,
  updateProfile,
  type JobSearchPreferences,
  type UserProfile
} from "@/lib/client-api";

export function JobPreferencesForm() {
  const router = useRouter();
  const { notify } = useAppFeedback();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [preferences, setPreferences] = useState<JobSearchPreferences | null>(null);
  const [isFirstSave, setIsFirstSave] = useState(false);

  useEffect(() => {
    let mounted = true;
    Promise.all([getProfile(), getPreferences()])
      .then(([profileData, preferenceData]) => {
        if (!mounted) {
          return;
        }
        setProfile(profileData);
        setPreferences(preferenceData);
        setIsFirstSave(!hasRequiredPreferences(preferenceData));
      })
      .catch((error) => {
        if (!mounted) {
          return;
        }
        notify({
          kind: "error",
          title: "Profile unavailable",
          message: friendlyError(error)
        });
      });
    return () => {
      mounted = false;
    };
  }, [notify]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setIsSubmitting(true);
    const validationError = validateForm(form);
    if (validationError) {
      notify({
        kind: "error",
        title: "Incorrect information",
        message: validationError
      });
      setIsSubmitting(false);
      return;
    }

    try {
      await updateProfile({
        phone: optionalString(form.get("phone")),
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
        target_locations: splitLocations(String(form.get("target_locations") ?? "")),
        remote_preference: String(form.get("remote_preference") ?? "remote"),
        seniority: String(form.get("seniority") ?? "mid_senior"),
        salary_min: optionalNumber(form.get("salary_min")),
        salary_currency: String(form.get("salary_currency") ?? "USD"),
        industries: splitList(String(form.get("industries") ?? "")),
        skills: splitList(String(form.get("skills") ?? "")),
        excluded_keywords: splitList(String(form.get("excluded_keywords") ?? "")),
        visa_sponsorship_required: form.get("visa_sponsorship_required") === "on"
      });
      notify({
        kind: "success",
        title: "Preferences saved",
        message: isFirstSave
          ? "Your profile is ready. Choose the public sources you want to search."
          : "Your job search profile was updated."
      });
      if (isFirstSave) {
        setIsFirstSave(false);
        router.push("/app/sources");
      }
    } catch (error) {
      notify({
        kind: "error",
        title: "Incorrect information",
        message: friendlyError(error)
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-5" noValidate key={`${profile?.id ?? "loading"}-${preferences?.updated_at ?? "pending"}`}>
        <section className="rounded-lg border border-border bg-card p-5 shadow-soft">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Fast setup</p>
              <h2 className="mt-1 text-lg font-semibold">Fill this manually or start from your CV</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Target titles, locations, and skills are required before JobScraper can find sources.
              </p>
            </div>
            <Link className="inline-flex h-11 w-fit items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground" href="/app/resumes">
              Go to CV Studio to complete this quickly
            </Link>
          </div>
        </section>
        <section className="grid gap-4 rounded-lg border border-border bg-card p-5 shadow-soft md:grid-cols-2">
          <Input name="current_title" label="Current title" defaultValue={profile?.current_title ?? ""} />
          <Input name="location" label="Location" defaultValue={profile?.location ?? ""} />
          <Input name="phone" label="Phone" defaultValue={profile?.phone ?? ""} />
          <Input name="years_experience" label="Years experience" defaultValue={profile?.years_experience?.toString() ?? ""} type="number" />
          <Input name="work_authorization" label="Work authorization" defaultValue={profile?.work_authorization ?? ""} />
          <Input name="linkedin_url" label="LinkedIn URL" defaultValue={profile?.linkedin_url ?? ""} placeholder="https://linkedin.com/in/..." />
          <Input name="github_url" label="GitHub URL" defaultValue={profile?.github_url ?? ""} placeholder="https://github.com/..." />
          <Input name="portfolio_url" label="Portfolio URL" defaultValue={profile?.portfolio_url ?? ""} placeholder="https://..." />
          <Input name="languages" label="Languages" defaultValue={profile?.languages.join(", ") ?? ""} />
        </section>

        <section className="grid gap-4 rounded-lg border border-border bg-card p-5 shadow-soft md:grid-cols-2">
          <Input name="target_titles" label="Target titles" defaultValue={preferences?.target_titles.join(", ") ?? ""} required />
          <Input
            name="target_locations"
            label="Target locations"
            defaultValue={preferences?.target_locations.join("; ") ?? ""}
            placeholder="Austin, Texas, United States; Paris, France"
            required
          />
          <Input name="remote_preference" label="Remote preference" defaultValue={preferences?.remote_preference ?? "hybrid_or_remote"} required />
          <Input name="seniority" label="Seniority" defaultValue={preferences?.seniority ?? "mid_senior"} required />
          <Input name="salary_min" label="Minimum salary" defaultValue={preferences?.salary_min?.toString() ?? ""} placeholder="Optional" type="number" />
          <CurrencySelect defaultValue={preferences?.salary_currency ?? "EUR"} />
          <Input name="industries" label="Industries" defaultValue={preferences?.industries.join(", ") ?? ""} />
          <Input name="skills" label="Skills" defaultValue={preferences?.skills.join(", ") ?? ""} required />
          <label className="md:col-span-2 grid gap-2 text-sm font-medium">
            Excluded keywords
            <input
              name="excluded_keywords"
              defaultValue={preferences?.excluded_keywords.join(", ") ?? ""}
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
            {isSubmitting ? "Saving..." : "Save"}
          </button>
        </div>
    </form>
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
        {required ? <span className="text-danger"> *</span> : null}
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

const currencies = [
  ["EUR", "Euro"],
  ["USD", "US dollar"],
  ["GBP", "British pound"],
  ["CHF", "Swiss franc"],
  ["CAD", "Canadian dollar"],
  ["AUD", "Australian dollar"],
  ["NZD", "New Zealand dollar"],
  ["JPY", "Japanese yen"],
  ["CNY", "Chinese yuan"],
  ["HKD", "Hong Kong dollar"],
  ["SGD", "Singapore dollar"],
  ["INR", "Indian rupee"],
  ["KRW", "South Korean won"],
  ["AED", "UAE dirham"],
  ["SAR", "Saudi riyal"],
  ["QAR", "Qatari riyal"],
  ["SEK", "Swedish krona"],
  ["NOK", "Norwegian krone"],
  ["DKK", "Danish krone"],
  ["PLN", "Polish zloty"],
  ["CZK", "Czech koruna"],
  ["HUF", "Hungarian forint"],
  ["RON", "Romanian leu"],
  ["BRL", "Brazilian real"],
  ["MXN", "Mexican peso"],
  ["ZAR", "South African rand"],
  ["TWD", "New Taiwan dollar"],
  ["THB", "Thai baht"],
  ["MYR", "Malaysian ringgit"],
  ["IDR", "Indonesian rupiah"],
  ["PHP", "Philippine peso"],
  ["VND", "Vietnamese dong"]
] as const;

function CurrencySelect({ defaultValue }: { defaultValue: string }) {
  const normalizedValue = defaultValue.toUpperCase();
  const hasLegacyValue = currencies.some(([code]) => code === normalizedValue);

  return (
    <label className="grid gap-2 text-sm font-medium">
      <span>
        Salary currency<span className="text-danger"> *</span>
      </span>
      <select
        name="salary_currency"
        defaultValue={normalizedValue}
        required
        className="h-11 rounded-lg border border-border bg-background px-3 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
      >
        {!hasLegacyValue ? <option value={normalizedValue}>{normalizedValue}</option> : null}
        {currencies.map(([code, name]) => (
          <option key={code} value={code}>
            {code} - {name}
          </option>
        ))}
      </select>
    </label>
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

function splitLocations(value: string) {
  return value
    .split(/[;\n]/)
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

function hasRequiredPreferences(preferences: JobSearchPreferences) {
  return Boolean(
    preferences.target_titles.length &&
      preferences.target_locations.length &&
      preferences.skills.length
  );
}
