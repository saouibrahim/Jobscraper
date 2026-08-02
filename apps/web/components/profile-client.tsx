"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";

import {
  getPreferences,
  getProfile,
  type JobSearchPreferences,
  type UserProfile
} from "@/lib/client-api";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { localizedMarketLocationLabel } from "@/lib/job-markets";

export function ProfileClient() {
  const locale = useLocale();
  const t = useTranslations("ProfilePage");
  const preferencesT = useTranslations("Preferences");
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [preferences, setPreferences] = useState<JobSearchPreferences | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([getProfile(), getPreferences()])
      .then(([profileData, preferenceData]) => {
        setProfile(profileData);
        setPreferences(preferenceData);
      })
      .catch(() => {
        setError(t("loadError"));
      });
  }, [t]);

  if (error) {
    return (
      <Alert variant="danger" title={t("unavailable")}>
        {error}
      </Alert>
    );
  }

  if (!profile || !preferences) {
    return (
      <div
        className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]"
        role="status"
        aria-busy="true"
        aria-label={t("loadingTitle")}
      >
        {[0, 1].map((panel) => (
          <Card key={panel} className="p-6">
            <Skeleton className="h-5 w-40" />
            <div className="mt-5 grid gap-4">
              {Array.from({ length: 5 }, (_, row) => (
                <div key={row}>
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="mt-2 h-4 w-2/3" />
                </div>
              ))}
            </div>
          </Card>
        ))}
        <p className="sr-only">{t("loadingBody")}</p>
      </div>
    );
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
      <Panel title={t("personal")}>
        <dl className="grid gap-3 text-sm">
          <Row label={t("name")} value={profile.name} />
          <Row label={t("email")} value={profile.email} />
          <Row label={t("location")} value={profile.location ?? t("notSet")} />
          <Row label={t("currentTitle")} value={profile.current_title ?? t("notSet")} />
          <Row label={t("experience")} value={profile.years_experience ? t("years", { count: profile.years_experience }) : t("notSet")} />
          <Row
            label={t("workAuthorization")}
            value={localizedWorkAuthorization(profile.work_authorization, preferencesT, t("notSet"))}
          />
          <Row
            label={t("languages")}
            value={localizedLanguages(profile.languages, locale).join(", ") || t("notSet")}
          />
        </dl>
      </Panel>
      <Panel title={t("preferences")}>
        <div className="grid gap-4 text-sm md:grid-cols-2">
          <Preference label={t("targetTitles")} values={preferences.target_titles} emptyLabel={t("notSet")} />
          <Preference
            label={t("locations")}
            values={preferences.target_locations.map((value) => localizedMarketLocationLabel(value, locale))}
            emptyLabel={t("notSet")}
          />
          <Preference
            label={t("industries")}
            values={preferences.industries.map((value) => localizedIndustry(value, preferencesT))}
            emptyLabel={t("notSet")}
          />
          <Preference label={t("skills")} values={preferences.skills} emptyLabel={t("notSet")} />
          <Preference
            label={t("employmentTypes")}
            values={preferences.employment_types.map((value) => localizedEmploymentType(value, preferencesT))}
            emptyLabel={t("notSet")}
          />
          <Row label={t("remote")} value={localizedRemotePreference(preferences.remote_preference, preferencesT)} />
          <Row label={t("seniority")} value={localizedSeniority(preferences.seniority, preferencesT)} />
          <Row
            label={t("minimumSalary")}
            value={
              preferences.salary_min === null
                ? t("notSet")
                : `${preferences.salary_currency} ${preferences.salary_min}`
            }
          />
          <Row label={t("excluded")} value={preferences.excluded_keywords.join(", ") || t("none")} />
        </div>
      </Panel>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card className="p-6">
      <h2 className="text-lg font-medium tracking-tight">{title}</h2>
      <div className="mt-5">{children}</div>
    </Card>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[11.5px] font-medium uppercase tracking-[0.14em] text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm">{value}</dd>
    </div>
  );
}

function Preference({ label, values, emptyLabel }: { label: string; values: string[]; emptyLabel: string }) {
  return (
    <div>
      <p className="text-[11.5px] font-medium uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {(values.length ? values : [emptyLabel]).map((value) => (
          <Badge key={value} size="sm" variant="neutral">
            {value}
          </Badge>
        ))}
      </div>
    </div>
  );
}

type PreferencesTranslator = ReturnType<typeof useTranslations<"Preferences">>;

function localizedEmploymentType(value: string, t: PreferencesTranslator) {
  const keys: Record<string, string> = {
    any: "any",
    permanent: "permanent",
    fixed_term: "fixedTerm",
    full_time: "fullTime",
    part_time: "partTime",
    internship: "internship",
    apprenticeship: "apprenticeship",
    temporary: "temporary",
    contract: "contract",
    freelance: "freelance",
    volunteer: "volunteer"
  };
  const key = keys[value];
  return key ? t(`employmentTypeOptions.${key}`) : value;
}

function localizedRemotePreference(value: string, t: PreferencesTranslator) {
  const keys: Record<string, string> = {
    remote: "remoteOnly",
    hybrid_or_remote: "hybridOrRemote",
    hybrid: "hybridOnly",
    onsite: "onsiteOnly",
    any: "noPreference"
  };
  const key = keys[value];
  return key ? t(`remoteOptions.${key}`) : value;
}

function localizedSeniority(value: string, t: PreferencesTranslator) {
  const keys: Record<string, string> = {
    student: "student",
    internship: "student",
    entry: "entry",
    junior: "junior",
    mid_senior: "mid",
    senior: "senior",
    lead: "lead",
    manager: "manager",
    director: "director",
    executive: "executive",
    any: "any"
  };
  const key = keys[value];
  return key ? t(`seniorityOptions.${key}`) : value;
}

function localizedWorkAuthorization(
  value: string | null | undefined,
  t: PreferencesTranslator,
  fallback: string
) {
  if (!value) {
    return fallback;
  }
  const keys: Record<string, string> = {
    citizen_or_permanent_resident: "citizen",
    unrestricted: "unrestricted",
    existing_work_visa: "existingVisa",
    student_or_graduate_visa: "studentVisa",
    requires_sponsorship: "sponsorship",
    other: "other"
  };
  const key = keys[value];
  return key ? t(`workAuthorizationOptions.${key}`) : value;
}

function localizedIndustry(value: string, t: PreferencesTranslator) {
  const keys: Record<string, string> = {
    "Cybersecurity": "cybersecurity",
    "Information technology": "informationTechnology",
    "Software / SaaS": "software",
    "Artificial intelligence": "artificialIntelligence",
    "Data / analytics": "data",
    "Fintech": "fintech",
    "Banking": "banking",
    "Insurance": "insurance",
    "Healthcare": "healthcare",
    "Biotechnology": "biotechnology",
    "Telecommunications": "telecommunications",
    "Cloud infrastructure": "cloud",
    "Developer tools": "developerTools",
    "E-commerce": "ecommerce",
    "Gaming": "gaming",
    "Education technology": "educationTechnology",
    "Climate technology": "climateTechnology",
    "Energy": "energy",
    "Manufacturing": "manufacturing",
    "Consulting": "consulting",
    "Government / public sector": "publicSector",
    "Defense": "defense",
    "Media": "media",
    "Retail": "retail",
    "Logistics": "logistics"
  };
  const key = keys[value];
  return key ? t(`industryOptions.${key}`) : value;
}

function localizedLanguages(values: string[], locale: string) {
  const displayNames = new Intl.DisplayNames([locale], { type: "language" });
  return values.map((value) => {
    const code = languageCodes[value];
    return code ? displayNames.of(code) ?? value : value;
  });
}

const languageCodes: Record<string, string> = {
  English: "en",
  French: "fr",
  Spanish: "es",
  German: "de",
  Arabic: "ar",
  Hindi: "hi",
  Urdu: "ur",
  Bengali: "bn",
  Punjabi: "pa",
  Chinese: "zh",
  Japanese: "ja",
  Korean: "ko",
  Portuguese: "pt",
  Italian: "it",
  Dutch: "nl",
  Polish: "pl",
  Russian: "ru",
  Turkish: "tr",
  Vietnamese: "vi",
  Thai: "th",
  Indonesian: "id",
  Malay: "ms",
  Tagalog: "tl",
  Swedish: "sv",
  Danish: "da",
  Finnish: "fi",
  Czech: "cs",
  Greek: "el",
  Hebrew: "he",
  Persian: "fa"
};
