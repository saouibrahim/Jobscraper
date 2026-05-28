"use client";

import { useEffect, useState } from "react";

import {
  getPreferences,
  getProfile,
  type JobSearchPreferences,
  type UserProfile
} from "@/lib/client-api";

export function ProfileClient() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [preferences, setPreferences] = useState<JobSearchPreferences | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([getProfile(), getPreferences()])
      .then(([profileData, preferenceData]) => {
        setProfile(profileData);
        setPreferences(preferenceData);
      })
      .catch((unknownError) => {
        setError(unknownError instanceof Error ? unknownError.message : "Unable to load profile");
      });
  }, []);

  if (error) {
    return <Panel title="Profile unavailable">{error}</Panel>;
  }

  if (!profile || !preferences) {
    return <Panel title="Loading profile">Loading your job search workspace...</Panel>;
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
      <Panel title="Personal information">
        <dl className="grid gap-3 text-sm">
          <Row label="Name" value={profile.name} />
          <Row label="Email" value={profile.email} />
          <Row label="Location" value={profile.location ?? "Not set"} />
          <Row label="Current title" value={profile.current_title ?? "Not set"} />
          <Row label="Experience" value={profile.years_experience ? `${profile.years_experience} years` : "Not set"} />
          <Row label="Work authorization" value={profile.work_authorization ?? "Not set"} />
          <Row label="Languages" value={profile.languages.join(", ") || "Not set"} />
        </dl>
      </Panel>
      <Panel title="Job search preferences">
        <div className="grid gap-4 text-sm md:grid-cols-2">
          <Preference label="Target titles" values={preferences.target_titles} />
          <Preference label="Locations" values={preferences.target_locations} />
          <Preference label="Industries" values={preferences.industries} />
          <Preference label="Skills" values={preferences.skills} />
          <Row label="Remote" value={preferences.remote_preference} />
          <Row label="Seniority" value={preferences.seniority} />
          <Row label="Minimum salary" value={`${preferences.salary_currency} ${preferences.salary_min ?? 0}`} />
          <Row label="Excluded" value={preferences.excluded_keywords.join(", ") || "None"} />
        </div>
      </Panel>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-soft">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="mt-4 text-muted-foreground">{children}</div>
    </section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-[0.14em] text-muted-foreground">{label}</dt>
      <dd className="mt-1 font-medium text-foreground">{value}</dd>
    </div>
  );
}

function Preference({ label, values }: { label: string; values: string[] }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {(values.length ? values : ["Not set"]).map((value) => (
          <span key={value} className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">
            {value}
          </span>
        ))}
      </div>
    </div>
  );
}
