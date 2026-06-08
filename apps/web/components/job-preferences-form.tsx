"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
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
  const locale = useLocale();
  const t = useTranslations("Preferences");
  const router = useRouter();
  const { notify } = useAppFeedback();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [preferences, setPreferences] = useState<JobSearchPreferences | null>(null);
  const [isFirstSave, setIsFirstSave] = useState(false);
  const languageNames = new Intl.DisplayNames([locale], { type: "language" });
  const languageChoices = languageOptions.map(([code, value]) => ({
    value,
    label: languageNames.of(code) ?? value
  }));
  const industryChoices = industryOptions.map((value) => ({ value, label: value }));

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
        languages: selectedValues(form, "languages")
      });
      await updatePreferences({
        target_titles: splitList(String(form.get("target_titles") ?? "")),
        target_locations: splitLocations(String(form.get("target_locations") ?? "")),
        remote_preference: String(form.get("remote_preference") ?? "remote"),
        seniority: String(form.get("seniority") ?? "mid_senior"),
        salary_min: optionalNumber(form.get("salary_min")),
        salary_currency: String(form.get("salary_currency") ?? "USD"),
        industries: selectedValues(form, "industries"),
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
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{t("fastSetup")}</p>
              <h2 className="mt-1 text-lg font-semibold">{t("title")}</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {t("intro")}
              </p>
            </div>
            <Link className="inline-flex h-11 w-fit items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground" href="/app/resumes">
              {t("cvButton")}
            </Link>
          </div>
        </section>
        <section className="grid gap-4 rounded-lg border border-border bg-card p-5 shadow-soft md:grid-cols-2">
          <Input name="current_title" label={t("currentTitle")} defaultValue={profile?.current_title ?? ""} />
          <Input name="location" label={t("location")} defaultValue={profile?.location ?? ""} />
          <Input name="phone" label={t("phone")} defaultValue={profile?.phone ?? ""} />
          <Input name="years_experience" label={t("yearsExperience")} defaultValue={profile?.years_experience?.toString() ?? ""} type="number" />
          <SingleSelect
            name="work_authorization"
            label={t("workAuthorization")}
            defaultValue={profile?.work_authorization ?? ""}
            options={workAuthorizationOptions}
            optional
          />
          <Input name="linkedin_url" label={t("linkedinUrl")} defaultValue={profile?.linkedin_url ?? ""} placeholder="https://linkedin.com/in/..." />
          <Input name="github_url" label={t("githubUrl")} defaultValue={profile?.github_url ?? ""} placeholder="https://github.com/..." />
          <Input name="portfolio_url" label={t("portfolioUrl")} defaultValue={profile?.portfolio_url ?? ""} placeholder="https://..." />
          <MultiChoice
            name="languages"
            label={t("languages")}
            values={languageChoices}
            defaultValues={profile?.languages ?? []}
          />
        </section>

        <section className="grid gap-4 rounded-lg border border-border bg-card p-5 shadow-soft md:grid-cols-2">
          <Input name="target_titles" label={t("targetTitles")} defaultValue={preferences?.target_titles.join(", ") ?? ""} required />
          <Input
            name="target_locations"
            label={t("targetLocations")}
            defaultValue={preferences?.target_locations.join("; ") ?? ""}
            placeholder="Austin, Texas, United States; Paris, France"
            required
          />
          <SingleSelect
            name="remote_preference"
            label={t("remotePreference")}
            defaultValue={preferences?.remote_preference ?? "hybrid_or_remote"}
            options={remotePreferenceOptions}
            required
          />
          <SingleSelect
            name="seniority"
            label={t("seniority")}
            defaultValue={preferences?.seniority ?? "mid_senior"}
            options={seniorityOptions}
            required
          />
          <Input name="salary_min" label={t("minimumSalary")} defaultValue={preferences?.salary_min?.toString() ?? ""} placeholder={t("optional")} type="number" />
          <CurrencySelect defaultValue={preferences?.salary_currency ?? "EUR"} label={t("salaryCurrency")} locale={locale} />
          <MultiChoice
            name="industries"
            label={t("industries")}
            values={industryChoices}
            defaultValues={preferences?.industries ?? []}
          />
          <Input name="skills" label={t("skills")} defaultValue={preferences?.skills.join(", ") ?? ""} required />
          <label className="md:col-span-2 grid gap-2 text-sm font-medium">
            {t("excludedKeywords")}
            <input
              name="excluded_keywords"
              defaultValue={preferences?.excluded_keywords.join(", ") ?? ""}
              className="h-11 rounded-lg border border-border bg-background px-3 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
            />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              name="visa_sponsorship_required"
              type="checkbox"
              defaultChecked={preferences?.visa_sponsorship_required ?? false}
              className="h-4 w-4 accent-primary"
            />
            {t("visaSponsorship")}
          </label>
        </section>

        <div className="flex flex-wrap items-center gap-3">
          <button className="h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60" disabled={isSubmitting}>
            {isSubmitting ? t("saving") : t("save")}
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

function SingleSelect({
  name,
  label,
  defaultValue,
  options,
  required = false,
  optional = false
}: {
  name: string;
  label: string;
  defaultValue: string;
  options: ReadonlyArray<readonly [string, string]>;
  required?: boolean;
  optional?: boolean;
}) {
  const hasLegacyValue = defaultValue && !options.some(([value]) => value === defaultValue);
  return (
    <label className="grid gap-2 text-sm font-medium">
      <span>
        {label}
        {required ? <span className="text-danger"> *</span> : null}
      </span>
      <select
        name={name}
        defaultValue={defaultValue}
        required={required}
        className="h-11 rounded-lg border border-border bg-background px-3 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
      >
        {optional ? <option value="">Not specified</option> : null}
        {hasLegacyValue ? <option value={defaultValue}>{defaultValue}</option> : null}
        {options.map(([value, text]) => (
          <option key={value} value={value}>{text}</option>
        ))}
      </select>
    </label>
  );
}

function MultiChoice({
  name,
  label,
  values,
  defaultValues
}: {
  name: string;
  label: string;
  values: ReadonlyArray<{ value: string; label: string }>;
  defaultValues: string[];
}) {
  const normalizedDefaults = new Set(defaultValues.map((value) => value.toLowerCase()));
  const legacyValues = defaultValues.filter(
    (value) => !values.some((option) => option.value.toLowerCase() === value.toLowerCase())
  );
  const choices = [
    ...legacyValues.map((value) => ({ value, label: value })),
    ...values
  ];
  return (
    <fieldset className="grid gap-2 md:col-span-2">
      <legend className="text-sm font-medium">{label}</legend>
      <div className="max-h-52 overflow-y-auto rounded-lg border border-border bg-background p-3">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {choices.map((choice) => (
            <label key={choice.value} className="flex min-h-9 cursor-pointer items-center gap-2 rounded-lg px-2 text-sm transition hover:bg-muted">
              <input
                type="checkbox"
                name={name}
                value={choice.value}
                defaultChecked={normalizedDefaults.has(choice.value.toLowerCase())}
                className="h-4 w-4 accent-primary"
              />
              <span>{choice.label}</span>
            </label>
          ))}
        </div>
      </div>
    </fieldset>
  );
}

const remotePreferenceOptions = [
  ["remote", "Remote only"],
  ["hybrid_or_remote", "Hybrid or remote"],
  ["hybrid", "Hybrid only"],
  ["onsite", "On-site only"],
  ["any", "No preference"]
] as const;

const seniorityOptions = [
  ["internship", "Internship"],
  ["entry", "Entry level"],
  ["junior", "Junior"],
  ["mid_senior", "Mid-level"],
  ["senior", "Senior"],
  ["lead", "Lead / principal"],
  ["manager", "Manager"],
  ["director", "Director"],
  ["executive", "Executive"],
  ["any", "Any seniority"]
] as const;

const workAuthorizationOptions = [
  ["citizen_or_permanent_resident", "Citizen or permanent resident"],
  ["unrestricted", "Authorized without sponsorship"],
  ["existing_work_visa", "Existing work visa"],
  ["student_or_graduate_visa", "Student or graduate visa"],
  ["requires_sponsorship", "Requires employer sponsorship"],
  ["other", "Other status"]
] as const;

const languageOptions = [
  ["en", "English"], ["fr", "French"], ["es", "Spanish"], ["de", "German"],
  ["it", "Italian"], ["pt", "Portuguese"], ["nl", "Dutch"], ["ar", "Arabic"],
  ["he", "Hebrew"], ["fa", "Persian (Farsi)"], ["tr", "Turkish"], ["hi", "Hindi"],
  ["ur", "Urdu"], ["bn", "Bengali"], ["pa", "Punjabi"], ["gu", "Gujarati"],
  ["mr", "Marathi"], ["ta", "Tamil"], ["te", "Telugu"], ["si", "Sinhala"],
  ["zh", "Mandarin Chinese"], ["yue", "Cantonese"], ["ja", "Japanese"], ["ko", "Korean"],
  ["id", "Indonesian"], ["ms", "Malay"], ["th", "Thai"], ["vi", "Vietnamese"],
  ["fil", "Filipino (Tagalog)"], ["ru", "Russian"], ["pl", "Polish"], ["cs", "Czech"],
  ["el", "Greek"], ["sv", "Swedish"], ["da", "Danish"], ["no", "Norwegian"],
  ["fi", "Finnish"], ["sw", "Swahili"]
] as const;

const industryOptions = [
  "Cybersecurity", "Information technology", "Software / SaaS", "Artificial intelligence",
  "Data / analytics", "Fintech", "Banking", "Insurance", "Healthcare", "Biotechnology",
  "Telecommunications", "Cloud infrastructure", "Developer tools", "E-commerce",
  "Gaming", "Education technology", "Climate technology", "Energy", "Manufacturing",
  "Consulting", "Government / public sector", "Defense", "Media", "Retail", "Logistics"
] as const;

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

function CurrencySelect({
  defaultValue,
  label,
  locale
}: {
  defaultValue: string;
  label: string;
  locale: string;
}) {
  const normalizedValue = defaultValue.toUpperCase();
  const hasLegacyValue = currencies.some(([code]) => code === normalizedValue);
  const currencyNames = new Intl.DisplayNames([locale], { type: "currency" });

  return (
    <label className="grid gap-2 text-sm font-medium">
      <span>
        {label}<span className="text-danger"> *</span>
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
            {code} - {currencyNames.of(code) ?? name}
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

function selectedValues(form: FormData, field: string) {
  return form
    .getAll(field)
    .map((value) => String(value).trim())
    .filter(Boolean);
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
