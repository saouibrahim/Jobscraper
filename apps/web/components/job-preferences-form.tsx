"use client";

import Link from "next/link";
import { BriefcaseBusiness, Check, Save, SlidersHorizontal, UserRound } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Input as UiInput, Select } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { useAppFeedback } from "@/components/app-feedback";
import { LoadingOverlay } from "@/components/loading-overlay";
import { LocationMultiSelect } from "@/components/location-multi-select";
import { WorkspaceLoading } from "@/components/workspace-loading";
import {
  getPreferences,
  getProfile,
  updateProfileSetup,
  type JobSearchPreferences,
  type UserProfile
} from "@/lib/client-api";

export function JobPreferencesForm() {
  const locale = useLocale();
  const t = useTranslations("Preferences");
  const router = useRouter();
  const { notify } = useAppFeedback();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [preferences, setPreferences] = useState<JobSearchPreferences | null>(null);
  const [isFirstSave, setIsFirstSave] = useState(false);
  const languageNames = new Intl.DisplayNames([locale], { type: "language" });
  const languageChoices = languageOptions.map(([code, value]) => ({
    value,
    label: languageNames.of(code) ?? value
  }));
  const industryChoices = industryOptions.map(([value, key]) => ({
    value,
    label: t(`industryOptions.${key}`)
  }));
  const remotePreferenceChoices = remotePreferenceOptions.map(([value, key]) => [
    value,
    t(`remoteOptions.${key}`)
  ] as const);
  const seniorityChoices = seniorityOptions.map(([value, key]) => [
    value,
    t(`seniorityOptions.${key}`)
  ] as const);
  const workAuthorizationChoices = workAuthorizationOptions.map(([value, key]) => [
    value,
    t(`workAuthorizationOptions.${key}`)
  ] as const);
  const employmentTypeChoices = employmentTypeOptions.map(([value, key]) => ({
    value,
    label: t(`employmentTypeOptions.${key}`)
  }));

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
        setIsLoading(false);
      })
      .catch((error) => {
        if (!mounted) {
          return;
        }
        notify({
          kind: "error",
          title: t("profileUnavailable"),
          message: friendlyError(error, t)
        });
        setIsLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [notify, t]);

  if (isLoading) {
    return <WorkspaceLoading message={t("loading")} />;
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const validationError = validateForm(form, t);
    if (validationError) {
      notify({
        kind: "error",
        title: t("incorrectInformation"),
        message: validationError
      });
      window.requestAnimationFrame(() => {
        focusInvalidField(event.currentTarget, form);
      });
      return;
    }

    setIsSubmitting(true);
    try {
      await updateProfileSetup({
        profile: {
          phone: optionalString(form.get("phone")),
          current_title: optionalString(form.get("current_title")),
          location: optionalString(form.get("location")),
          years_experience: optionalNumber(form.get("years_experience")),
          linkedin_url: optionalString(form.get("linkedin_url")),
          github_url: optionalString(form.get("github_url")),
          portfolio_url: optionalString(form.get("portfolio_url")),
          work_authorization: optionalString(form.get("work_authorization")),
          languages: selectedValues(form, "languages")
        },
        preferences: {
          target_titles: splitList(String(form.get("target_titles") ?? "")),
          target_locations: selectedValues(form, "target_locations"),
          remote_preference: String(form.get("remote_preference") ?? "remote"),
          seniority: String(form.get("seniority") ?? "mid_senior"),
          employment_types: selectedValues(form, "employment_types"),
          salary_min: optionalNumber(form.get("salary_min")),
          // EUR to agree with the select's own default and the API model.
          salary_currency: String(form.get("salary_currency") ?? "EUR"),
          industries: selectedValues(form, "industries"),
          skills: splitList(String(form.get("skills") ?? "")),
          excluded_keywords: splitList(String(form.get("excluded_keywords") ?? "")),
          visa_sponsorship_required: form.get("visa_sponsorship_required") === "on"
        }
      });
      notify({
        kind: "success",
        title: t("savedTitle"),
        message: isFirstSave
          ? t("savedFirst")
          : t("savedUpdated")
      });
      if (isFirstSave) {
        setIsFirstSave(false);
        router.push("/workspace/listings");
      }
    } catch (error) {
      notify({
        kind: "error",
        title: t("incorrectInformation"),
        message: friendlyError(error, t)
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      {isSubmitting ? <LoadingOverlay message={t("saving")} /> : null}
      <form
        onSubmit={submit}
        className="grid gap-5"
        noValidate
        aria-busy={isSubmitting}
        key={`${profile?.id ?? "loading"}-${preferences?.updated_at ?? "pending"}`}
      >
        <section className="rounded-lg border border-border bg-card p-5 shadow-soft">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{t("fastSetup")}</p>
              <h2 className="mt-1 text-lg font-semibold">{t("title")}</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {t("intro")}
              </p>
            </div>
            <Link className="inline-flex h-11 w-fit items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground" href="/workspace/resumes">
              {t("cvButton")}
            </Link>
          </div>
        </section>

        <div className="overflow-hidden rounded-lg border border-border bg-card shadow-soft">
          <PreferenceSection
            icon={BriefcaseBusiness}
            title={t("steps.target.title")}
            description={t("steps.target.description")}
          >
            <div className="grid gap-5 md:grid-cols-2">
              <Input name="target_titles" label={t("targetTitles")} defaultValue={preferences?.target_titles.join(", ") ?? ""} required />
              <LocationMultiSelect
                name="target_locations"
                defaultValues={preferences?.target_locations ?? []}
              />
              <MultiChoice
                name="employment_types"
                label={t("employmentTypes")}
                values={employmentTypeChoices}
                defaultValues={preferences?.employment_types ?? ["any"]}
              />
            </div>
          </PreferenceSection>

          <PreferenceSection
            icon={SlidersHorizontal}
            title={t("steps.matching.title")}
            description={t("steps.matching.description")}
            bordered
          >
            <div className="grid gap-5 md:grid-cols-2">
              <Input name="skills" label={t("skills")} defaultValue={preferences?.skills.join(", ") ?? ""} required />
              <SingleSelect
                name="remote_preference"
                label={t("remotePreference")}
                defaultValue={preferences?.remote_preference ?? "hybrid_or_remote"}
                options={remotePreferenceChoices}
                required
              />
              <SingleSelect
                name="seniority"
                label={t("seniority")}
                defaultValue={preferences?.seniority ?? "mid_senior"}
                options={seniorityChoices}
                required
              />
              <MultiChoice
                name="industries"
                label={t("industries")}
                values={industryChoices}
                defaultValues={preferences?.industries ?? []}
              />
            </div>
          </PreferenceSection>

          <PreferenceSection
            icon={BriefcaseBusiness}
            title={t("steps.details.title")}
            description={t("steps.details.description")}
            bordered
          >
            <div className="grid gap-5 md:grid-cols-2">
              <Input name="salary_min" label={t("minimumSalary")} defaultValue={preferences?.salary_min?.toString() ?? ""} placeholder={t("optional")} type="number" />
              <CurrencySelect defaultValue={preferences?.salary_currency ?? "EUR"} label={t("salaryCurrency")} locale={locale} />
              <label className="grid gap-2 text-sm font-medium md:col-span-2">
                {t("excludedKeywords")}
                <input
                  name="excluded_keywords"
                  defaultValue={preferences?.excluded_keywords.join(", ") ?? ""}
                  className="h-11 rounded-lg border border-border bg-background px-3 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
                />
              </label>
              <label className="flex min-h-11 items-center gap-2 text-sm">
                <input
                  name="visa_sponsorship_required"
                  type="checkbox"
                  defaultChecked={preferences?.visa_sponsorship_required ?? false}
                  className="h-4 w-4 accent-primary"
                />
                {t("visaSponsorship")}
              </label>
            </div>
          </PreferenceSection>

          <PreferenceSection
            icon={UserRound}
            title={t("optionalProfileTitle")}
            bordered
          >
            <div className="grid gap-5 md:grid-cols-2">
              <Input name="current_title" label={t("currentTitle")} defaultValue={profile?.current_title ?? ""} />
              <Input name="location" label={t("location")} defaultValue={profile?.location ?? ""} />
              <Input name="phone" label={t("phone")} defaultValue={profile?.phone ?? ""} type="tel" />
              <Input name="years_experience" label={t("yearsExperience")} defaultValue={profile?.years_experience?.toString() ?? ""} type="number" />
              <SingleSelect
                name="work_authorization"
                label={t("workAuthorization")}
                defaultValue={profile?.work_authorization ?? ""}
                options={workAuthorizationChoices}
                optional
                optionalLabel={t("notSpecified")}
              />
              <Input name="linkedin_url" label={t("linkedinUrl")} defaultValue={profile?.linkedin_url ?? ""} placeholder="https://linkedin.com/in/..." type="url" />
              <Input name="github_url" label={t("githubUrl")} defaultValue={profile?.github_url ?? ""} placeholder="https://github.com/..." type="url" />
              <Input name="portfolio_url" label={t("portfolioUrl")} defaultValue={profile?.portfolio_url ?? ""} placeholder="https://..." type="url" />
              <MultiChoice
                name="languages"
                label={t("languages")}
                values={languageChoices}
                defaultValues={profile?.languages ?? []}
              />
            </div>
          </PreferenceSection>

          <footer className="flex justify-end border-t border-border bg-muted/30 px-5 py-4 sm:px-6">
            <button
              type="submit"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-soft transition-transform active:scale-[0.96] disabled:cursor-wait disabled:opacity-60 sm:w-auto"
              disabled={isSubmitting}
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              {isSubmitting ? t("saving") : t("save")}
            </button>
          </footer>
        </div>
      </form>
    </>
  );
}

function PreferenceSection({
  icon: Icon,
  title,
  description,
  bordered = false,
  children
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  bordered?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("grid gap-5 p-6", bordered && "border-t border-border")}>
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-accent-border bg-accent text-accent-foreground">
          <Icon className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-lg font-medium tracking-tight">{title}</h2>
          {description ? (
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              {description}
            </p>
          ) : null}
        </div>
      </div>
      {children}
    </section>
  );
}

/** Marks a field as required without relying on colour alone to say so. */
function RequiredMark() {
  const t = useTranslations("Preferences");
  return (
    <span className="text-danger" title={t("requiredField")}>
      {" *"}
      <span className="sr-only">{t("requiredField")}</span>
    </span>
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
    <div className="grid gap-2">
      <Label htmlFor={name}>
        {label}
        {required ? <RequiredMark /> : null}
      </Label>
      <UiInput
        id={name}
        name={name}
        type={type}
        defaultValue={defaultValue}
        placeholder={placeholder}
        required={required}
      />
    </div>
  );
}

function SingleSelect({
  name,
  label,
  defaultValue,
  options,
  required = false,
  optional = false,
  optionalLabel = "Not specified"
}: {
  name: string;
  label: string;
  defaultValue: string;
  options: ReadonlyArray<readonly [string, string]>;
  required?: boolean;
  optional?: boolean;
  optionalLabel?: string;
}) {
  const hasLegacyValue = defaultValue && !options.some(([value]) => value === defaultValue);
  return (
    <div className="grid gap-2">
      <Label htmlFor={name}>
        {label}
        {required ? <RequiredMark /> : null}
      </Label>
      <Select id={name} name={name} defaultValue={defaultValue} required={required}>
        {optional ? <option value="">{optionalLabel}</option> : null}
        {hasLegacyValue ? <option value={defaultValue}>{defaultValue}</option> : null}
        {options.map(([value, text]) => (
          <option key={value} value={value}>{text}</option>
        ))}
      </Select>
    </div>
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
      <legend className="text-[13.5px] font-medium tracking-tight">{label}</legend>
      <div className="max-h-52 overflow-y-auto rounded-xl border border-border p-3">
        <div className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
          {choices.map((choice) => {
            const id = `${name}-${choice.value}`;
            return (
              <div
                key={choice.value}
                className="flex min-h-9 items-center gap-2.5 rounded-lg px-2 transition-colors hover:bg-muted"
              >
                {/* A real checkbox, visually hidden, wearing the Checkbox
                    primitive's styling via peer-checked. Radix's Checkbox only
                    creates its hidden form input from a post-hydration effect,
                    and this form is read with FormData — a native control is
                    the only version whose submission can be verified from the
                    rendered markup. */}
                <input
                  id={id}
                  type="checkbox"
                  name={name}
                  value={choice.value}
                  defaultChecked={normalizedDefaults.has(choice.value.toLowerCase())}
                  className="peer sr-only"
                />
                <label
                  htmlFor={id}
                  aria-hidden="true"
                  className="grid size-[18px] shrink-0 cursor-pointer place-items-center rounded-md border border-border bg-card text-transparent shadow-1 transition-colors peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-ring/60 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background"
                >
                  <Check className="size-3.5" aria-hidden="true" />
                </label>
                <Label htmlFor={id} className="cursor-pointer font-normal">
                  {choice.label}
                </Label>
              </div>
            );
          })}
        </div>
      </div>
    </fieldset>
  );
}

const remotePreferenceOptions = [
  ["remote", "remoteOnly"],
  ["hybrid_or_remote", "hybridOrRemote"],
  ["hybrid", "hybridOnly"],
  ["onsite", "onsiteOnly"],
  ["any", "noPreference"]
] as const;

const seniorityOptions = [
  ["student", "student"],
  ["entry", "entry"],
  ["junior", "junior"],
  ["mid_senior", "mid"],
  ["senior", "senior"],
  ["lead", "lead"],
  ["manager", "manager"],
  ["director", "director"],
  ["executive", "executive"],
  ["any", "any"]
] as const;

const workAuthorizationOptions = [
  ["citizen_or_permanent_resident", "citizen"],
  ["unrestricted", "unrestricted"],
  ["existing_work_visa", "existingVisa"],
  ["student_or_graduate_visa", "studentVisa"],
  ["requires_sponsorship", "sponsorship"],
  ["other", "other"]
] as const;

const employmentTypeOptions = [
  ["any", "any"],
  ["permanent", "permanent"],
  ["fixed_term", "fixedTerm"],
  ["full_time", "fullTime"],
  ["part_time", "partTime"],
  ["internship", "internship"],
  ["apprenticeship", "apprenticeship"],
  ["temporary", "temporary"],
  ["contract", "contract"],
  ["freelance", "freelance"],
  ["volunteer", "volunteer"]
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
  ["Cybersecurity", "cybersecurity"],
  ["Information technology", "informationTechnology"],
  ["Software / SaaS", "software"],
  ["Artificial intelligence", "artificialIntelligence"],
  ["Data / analytics", "data"],
  ["Fintech", "fintech"],
  ["Banking", "banking"],
  ["Insurance", "insurance"],
  ["Healthcare", "healthcare"],
  ["Biotechnology", "biotechnology"],
  ["Telecommunications", "telecommunications"],
  ["Cloud infrastructure", "cloud"],
  ["Developer tools", "developerTools"],
  ["E-commerce", "ecommerce"],
  ["Gaming", "gaming"],
  ["Education technology", "educationTechnology"],
  ["Climate technology", "climateTechnology"],
  ["Energy", "energy"],
  ["Manufacturing", "manufacturing"],
  ["Consulting", "consulting"],
  ["Government / public sector", "publicSector"],
  ["Defense", "defense"],
  ["Media", "media"],
  ["Retail", "retail"],
  ["Logistics", "logistics"]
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
    <div className="grid gap-2">
      <Label htmlFor="salary_currency">
        {label}
        <RequiredMark />
      </Label>
      <Select
        id="salary_currency"
        name="salary_currency"
        defaultValue={normalizedValue}
        required
      >
        {!hasLegacyValue ? <option value={normalizedValue}>{normalizedValue}</option> : null}
        {currencies.map(([code, name]) => (
          <option key={code} value={code}>
            {code} - {currencyNames.of(code) ?? name}
          </option>
        ))}
      </Select>
    </div>
  );
}

function validateForm(
  form: FormData,
  t: ReturnType<typeof useTranslations<"Preferences">>
) {
  const targetTitles = splitList(String(form.get("target_titles") ?? ""));
  const targetLocations = selectedValues(form, "target_locations");
  const skills = splitList(String(form.get("skills") ?? ""));
  if (targetTitles.length === 0) {
    return t("validation.targetTitle");
  }
  if (targetLocations.length === 0) {
    return t("validation.targetLocation");
  }
  if (skills.length === 0) {
    return t("validation.skill");
  }

  for (const field of ["linkedin_url", "github_url", "portfolio_url"]) {
    const value = optionalString(form.get(field));
    if (value && !isValidUrl(value)) {
      return t("validation.fullUrl", { field: labelFor(field, t) });
    }
  }
  return null;
}

function focusInvalidField(
  formElement: HTMLFormElement,
  form: FormData
) {
  let selector = "";
  if (splitList(String(form.get("target_titles") ?? "")).length === 0) {
    selector = "[name='target_titles']";
  } else if (selectedValues(form, "target_locations").length === 0) {
    selector = "#target_locations_group input:not([type='hidden'])";
  } else if (splitList(String(form.get("skills") ?? "")).length === 0) {
    selector = "[name='skills']";
  }
  const field = selector ? formElement.querySelector<HTMLElement>(selector) : null;
  field?.focus();
}

function labelFor(
  field: string,
  t: ReturnType<typeof useTranslations<"Preferences">>
) {
  const labels: Record<string, string> = {
    linkedin_url: t("linkedinUrl"),
    github_url: t("githubUrl"),
    portfolio_url: t("portfolioUrl")
  };
  return labels[field] ?? field;
}

function friendlyError(
  error: unknown,
  t: ReturnType<typeof useTranslations<"Preferences">>
) {
  if (!(error instanceof Error)) {
    return t("validation.checkFields");
  }
  try {
    const parsed = JSON.parse(error.message) as { detail?: Array<{ msg?: string; loc?: string[] }> };
    const first = parsed.detail?.[0];
    if (first?.loc?.includes("github_url")) {
      return t("validation.githubExample");
    }
    if (first?.msg) {
      return first.msg;
    }
  } catch {
    // Keep the generic copy below.
  }
  return t("validation.checkInformation");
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
