"use client";

import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BriefcaseBusiness,
  Check,
  SlidersHorizontal,
  UserRound
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { useAppFeedback } from "@/components/app-feedback";
import { LocationMultiSelect } from "@/components/location-multi-select";
import { WorkspaceLoading } from "@/components/workspace-loading";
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
  const formRef = useRef<HTMLFormElement>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [activeStep, setActiveStep] = useState(0);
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
    setIsSubmitting(true);
    const validationError = validateForm(form, t);
    if (validationError) {
      const invalidStep = invalidStepForForm(form);
      setActiveStep(invalidStep);
      notify({
        kind: "error",
        title: t("incorrectInformation"),
        message: validationError
      });
      window.requestAnimationFrame(() => {
        focusInvalidField(event.currentTarget, form, invalidStep);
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
        target_locations: selectedValues(form, "target_locations"),
        remote_preference: String(form.get("remote_preference") ?? "remote"),
        seniority: String(form.get("seniority") ?? "mid_senior"),
        employment_types: selectedValues(form, "employment_types"),
        salary_min: optionalNumber(form.get("salary_min")),
        salary_currency: String(form.get("salary_currency") ?? "USD"),
        industries: selectedValues(form, "industries"),
        skills: splitList(String(form.get("skills") ?? "")),
        excluded_keywords: splitList(String(form.get("excluded_keywords") ?? "")),
        visa_sponsorship_required: form.get("visa_sponsorship_required") === "on"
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
        router.push("/app/listings");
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

  function goNext() {
    if (!formRef.current) {
      return;
    }
    const form = new FormData(formRef.current);
    const stepError = validateStep(activeStep, form, t);
    if (stepError) {
      notify({
        kind: "error",
        title: t("incorrectInformation"),
        message: stepError
      });
      focusInvalidField(formRef.current, form, activeStep);
      return;
    }
    setActiveStep((step) => Math.min(step + 1, preferenceSteps.length - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function goToStep(nextStep: number) {
    if (!formRef.current || nextStep <= activeStep) {
      setActiveStep(nextStep);
      return;
    }
    const form = new FormData(formRef.current);
    for (let step = 0; step < nextStep; step += 1) {
      const stepError = validateStep(step, form, t);
      if (!stepError) {
        continue;
      }
      setActiveStep(step);
      notify({
        kind: "error",
        title: t("incorrectInformation"),
        message: stepError
      });
      window.requestAnimationFrame(() => {
        if (formRef.current) {
          focusInvalidField(formRef.current, form, step);
        }
      });
      return;
    }
    setActiveStep(nextStep);
  }

  const steps = preferenceSteps.map((step) => ({
    ...step,
    title: t(`steps.${step.key}.title`),
    description: t(`steps.${step.key}.description`)
  }));

  return (
    <form
      ref={formRef}
      onSubmit={submit}
      className="grid gap-5"
      noValidate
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
            <Link className="inline-flex h-11 w-fit items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground" href="/app/resumes">
              {t("cvButton")}
            </Link>
          </div>
        </section>
        <div className="grid items-start gap-5 lg:grid-cols-[15rem_minmax(0,1fr)]">
          <nav
            className="grid grid-cols-3 gap-2 rounded-lg border border-border bg-card p-2 shadow-soft lg:sticky lg:top-5 lg:grid-cols-1"
            aria-label={t("stepNavigation")}
          >
            {steps.map((step, index) => {
              const Icon = step.icon;
              const isActive = activeStep === index;
              const isComplete = activeStep > index;
              return (
                <button
                  key={step.key}
                  type="button"
                  onClick={() => goToStep(index)}
                  aria-current={isActive ? "step" : undefined}
                  className={`flex min-h-14 items-center gap-3 rounded-lg px-3 text-start transition-colors ${
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${
                    isActive ? "bg-white/15" : "bg-muted"
                  }`}>
                    {isComplete ? <Check className="h-4 w-4" aria-hidden="true" /> : <Icon className="h-4 w-4" aria-hidden="true" />}
                  </span>
                  <span className="hidden min-w-0 lg:block">
                    <span className="block text-xs font-semibold uppercase">{t("stepLabel", { current: index + 1, total: steps.length })}</span>
                    <span className="mt-0.5 block text-sm font-semibold">{step.title}</span>
                  </span>
                  <span className="min-w-0 text-xs font-semibold sm:text-sm lg:hidden">{step.shortTitle ? t(`steps.${step.key}.shortTitle`) : step.title}</span>
                </button>
              );
            })}
          </nav>

          <section className="overflow-hidden rounded-lg border border-border bg-card shadow-soft">
            <header className="border-b border-border px-5 py-5 sm:px-6">
              <p className="text-xs font-semibold uppercase text-primary">
                {t("stepLabel", { current: activeStep + 1, total: steps.length })}
              </p>
              <h2 className="mt-2 text-xl font-semibold">{steps[activeStep].title}</h2>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
                {steps[activeStep].description}
              </p>
            </header>

            <div className="p-5 sm:p-6">
              <div hidden={activeStep !== 0} className="grid gap-5 md:grid-cols-2">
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

              <div hidden={activeStep !== 1} className="grid gap-5 md:grid-cols-2">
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

              <div hidden={activeStep !== 2} className="grid gap-5">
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

                <details className="rounded-lg border border-border bg-background">
                  <summary className="cursor-pointer px-4 py-4 text-sm font-semibold">
                    {t("optionalProfileTitle")}
                  </summary>
                  <div className="grid gap-5 border-t border-border p-4 md:grid-cols-2">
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
                </details>
              </div>
            </div>

            <footer className="flex items-center justify-between gap-3 border-t border-border bg-muted/30 px-5 py-4 sm:px-6">
              <button
                type="button"
                onClick={() => setActiveStep((step) => Math.max(0, step - 1))}
                className="inline-flex h-11 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40"
                disabled={activeStep === 0}
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                {t("back")}
              </button>
              {activeStep < steps.length - 1 ? (
                <button
                  type="button"
                  onClick={goNext}
                  className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground"
                >
                  {t("continue")}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : (
                <button
                  className="h-11 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-60"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? t("saving") : t("save")}
                </button>
              )}
            </footer>
          </section>
        </div>
    </form>
  );
}

const preferenceSteps = [
  { key: "target", icon: BriefcaseBusiness, shortTitle: true },
  { key: "matching", icon: SlidersHorizontal, shortTitle: true },
  { key: "details", icon: UserRound, shortTitle: true }
] as const;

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
        {optional ? <option value="">{optionalLabel}</option> : null}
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

function validateStep(
  step: number,
  form: FormData,
  t: ReturnType<typeof useTranslations<"Preferences">>
) {
  if (step === 0) {
    if (splitList(String(form.get("target_titles") ?? "")).length === 0) {
      return t("validation.targetTitle");
    }
    if (selectedValues(form, "target_locations").length === 0) {
      return t("validation.targetLocation");
    }
  }
  if (step === 1 && splitList(String(form.get("skills") ?? "")).length === 0) {
    return t("validation.skill");
  }
  return null;
}

function invalidStepForForm(form: FormData) {
  if (
    splitList(String(form.get("target_titles") ?? "")).length === 0 ||
    selectedValues(form, "target_locations").length === 0
  ) {
    return 0;
  }
  if (splitList(String(form.get("skills") ?? "")).length === 0) {
    return 1;
  }
  return 2;
}

function focusInvalidField(
  formElement: HTMLFormElement,
  form: FormData,
  step?: number
) {
  let selector = "";
  if ((step === undefined || step === 0) && splitList(String(form.get("target_titles") ?? "")).length === 0) {
    selector = "[name='target_titles']";
  } else if ((step === undefined || step === 0) && selectedValues(form, "target_locations").length === 0) {
    selector = "#target_locations_group input:not([type='hidden'])";
  } else if ((step === undefined || step === 1) && splitList(String(form.get("skills") ?? "")).length === 0) {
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
