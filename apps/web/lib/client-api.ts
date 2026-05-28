import type { DashboardResult } from "@/lib/api";

const browserApiUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") ?? "http://localhost:8000";

export type UserProfile = {
  id: string;
  tenant_id: string;
  name: string;
  email: string;
  role: string;
  permissions: string[];
  phone?: string | null;
  location?: string | null;
  current_title?: string | null;
  years_experience?: number | null;
  linkedin_url?: string | null;
  github_url?: string | null;
  portfolio_url?: string | null;
  work_authorization?: string | null;
  languages: string[];
};

export type JobSearchPreferences = {
  target_titles: string[];
  target_locations: string[];
  remote_preference: string;
  seniority: string;
  salary_min?: number | null;
  salary_currency: string;
  industries: string[];
  skills: string[];
  excluded_keywords: string[];
  visa_sponsorship_required: boolean;
  updated_at: string;
};

export type ResumeAnalysis = {
  summary: string;
  skills: string[];
  seniority?: string | null;
  years_experience?: number | null;
  target_titles: string[];
  strengths: string[];
  gaps: string[];
  recommended_searches: string[];
  provider: string;
  model?: string | null;
  provider_error?: string | null;
  analyzed_at: string;
};

export type ResumeRecord = {
  id: string;
  label: string;
  file_name: string;
  content_type: string;
  size_bytes: number;
  is_default: boolean;
  extracted_text?: string | null;
  analysis?: ResumeAnalysis | null;
  created_at: string;
  updated_at: string;
};

export type ResumeAnalyzeResponse = {
  resume: ResumeRecord;
  analysis: ResumeAnalysis;
};

export type SourceCreatePayload = {
  name: string;
  type: "ats" | "job_board" | "company_site" | "rss" | "api";
  url: string;
  cadence_minutes: number;
  tags: string[];
  is_active: boolean;
};

export type AIProvider = "local" | "openai" | "anthropic" | "mistral" | "deepseek" | "custom";

export type AIProviderSettings = {
  provider: AIProvider;
  model: string;
  api_key_present: boolean;
  custom_base_url?: string | null;
  allowed_providers: AIProvider[];
  updated_at: string;
};

export type AIProviderSettingsUpdate = {
  provider?: AIProvider;
  model?: string;
  api_key?: string;
  clear_api_key?: boolean;
  custom_base_url?: string | null;
};

export type AIProviderTestResult = {
  ok: boolean;
  provider: AIProvider;
  model: string;
  message: string;
};

export async function createDemoSession(payload: { name: string; email: string }) {
  return apiPost<{ access_token: string; user: UserProfile; message: string }>("/v1/auth/session", payload);
}

export async function getProfile() {
  return apiGet<UserProfile>("/v1/profile");
}

export async function updateProfile(payload: Partial<UserProfile>) {
  return apiPatch<UserProfile>("/v1/profile", payload);
}

export async function getPreferences() {
  return apiGet<JobSearchPreferences>("/v1/profile/preferences");
}

export async function updatePreferences(payload: Partial<JobSearchPreferences>) {
  return apiPut<JobSearchPreferences>("/v1/profile/preferences", payload);
}

export async function listResumes() {
  return apiGet<ResumeRecord[]>("/v1/resumes");
}

export async function createSource(payload: SourceCreatePayload) {
  return apiPost("/v1/sources", payload);
}

export async function getAIProviderSettings() {
  return apiGet<AIProviderSettings>("/v1/admin/ai-provider");
}

export async function updateAIProviderSettings(payload: AIProviderSettingsUpdate) {
  return apiPatch<AIProviderSettings>("/v1/admin/ai-provider", payload);
}

export async function testAIProviderSettings() {
  return apiPost<AIProviderTestResult>("/v1/admin/ai-provider/test", {});
}

export async function analyzeResume(payload: {
  label: string;
  file_name: string;
  content_type: string;
  size_bytes: number;
  text: string;
  is_default: boolean;
}) {
  return apiPost<ResumeAnalyzeResponse>("/v1/resumes/analyze", payload);
}

export async function uploadAndAnalyzeResume(payload: {
  label: string;
  file: File;
  is_default: boolean;
}) {
  const formData = new FormData();
  formData.set("label", payload.label);
  formData.set("is_default", String(payload.is_default));
  formData.set("file", payload.file);
  return apiFormPost<ResumeAnalyzeResponse>("/v1/resumes/upload-analyze", formData);
}

export function saveSession(session: { access_token: string; user: UserProfile }) {
  window.localStorage.setItem("jobscraper.session", JSON.stringify(session));
}

export function apiBaseUrl() {
  return browserApiUrl;
}

async function apiGet<T>(path: string): Promise<T> {
  return apiRequest<T>(path, { method: "GET" });
}

async function apiPost<T>(path: string, body: unknown): Promise<T> {
  return apiRequest<T>(path, {
    method: "POST",
    body: JSON.stringify(body)
  });
}

async function apiPatch<T>(path: string, body: unknown): Promise<T> {
  return apiRequest<T>(path, {
    method: "PATCH",
    body: JSON.stringify(body)
  });
}

async function apiPut<T>(path: string, body: unknown): Promise<T> {
  return apiRequest<T>(path, {
    method: "PUT",
    body: JSON.stringify(body)
  });
}

async function apiFormPost<T>(path: string, body: FormData): Promise<T> {
  const response = await fetch(`${browserApiUrl}${path}`, {
    method: "POST",
    body
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `API request failed with ${response.status}`);
  }

  return (await response.json()) as T;
}

async function apiRequest<T>(path: string, init: RequestInit): Promise<T> {
  const response = await fetch(`${browserApiUrl}${path}`, {
    ...init,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      ...init.headers
    }
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(body || `API request failed with ${response.status}`);
  }

  return (await response.json()) as T;
}

export function dashboardModeLabel(dashboard: DashboardResult) {
  return dashboard.mode === "api" ? "Live API" : "Mock fallback";
}
