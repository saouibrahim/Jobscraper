import {
  composeDashboardData,
  emptyDashboardData,
  type ApiAnalytics,
  type ApiJob,
  type ApiKanban,
  type ApiPreferences,
  type ApiResume,
  type ApiSource,
  type DashboardResult
} from "@/lib/api";

const browserApiUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") ?? "http://localhost:8000";

declare global {
  interface Window {
    Clerk?: {
      session?: {
        getToken: () => Promise<string | null>;
      };
    };
  }
}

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
  terms_version?: string | null;
  privacy_version?: string | null;
  legal_accepted_at?: string | null;
  product_tour_completed_at?: string | null;
};

export type LegalAcceptance = {
  terms_version: string;
  privacy_version: string;
  accepted_at?: string | null;
  is_current: boolean;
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
  overall_score: number;
  scorecard: Array<{
    dimension: string;
    score: number;
    rationale: string;
  }>;
  suggestions: Array<{
    title: string;
    impact: "high" | "medium" | "low";
    why: string;
    example_rewrite?: string | null;
    copy_prompt: string;
  }>;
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
  object_key?: string | null;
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

export type SourceRecord = {
  id: string;
  tenant_id: string;
  name: string;
  type: SourceCreatePayload["type"];
  url: string;
  is_active: boolean;
  cadence_minutes: number;
  tags: string[];
  total_jobs_discovered: number;
  last_run_at?: string | null;
  created_at: string;
  updated_at: string;
};

export type ScrapeRun = {
  id: string;
  tenant_id: string;
  source_id: string;
  status: "queued" | "running" | "succeeded" | "failed" | "cancelled";
  jobs_discovered: number;
  error?: string | null;
  started_at: string;
  finished_at?: string | null;
};

export type SourceRecommendation = {
  id: string;
  name: string;
  type: SourceCreatePayload["type"];
  url: string;
  description: string;
  region: string;
  cadence_minutes: number;
  tags: string[];
  reason: string;
};

export type SourceAvailabilityStatus =
  | "available"
  | "requires_configuration"
  | "requires_api_config_or_available"
  | "restricted"
  | "unavailable";

export type JobSourceDiscoveryPayload = {
  country: string;
  city?: string | null;
  region?: string | null;
  locations?: string[];
  keywords: string[];
  remote_allowed: boolean;
};

export type JobSourceChoice = {
  id: string;
  adapter_id: string;
  name: string;
  type: SourceCreatePayload["type"];
  recommended: boolean;
  reason: string;
  country: string;
  city?: string | null;
  region?: string | null;
  availability_status: SourceAvailabilityStatus;
  url: string;
  tags: string[];
};

export type JobSourceDiscoveryResponse = {
  sources: JobSourceChoice[];
};

export type JobSourceSavePayload = JobSourceDiscoveryPayload & {
  selected_sources: string[];
};

export type JobSourceSaveResponse = {
  saved_count: number;
  sources: SourceRecord[];
};

export type JobSearchRunStatus = "queued" | "running" | "completed" | "completed_with_errors" | "failed" | "cancelled";

export type JobSearchStartPayload = JobSourceDiscoveryPayload & {
  selected_sources: string[];
  cv_profile_id?: string | null;
  rewarded_ad_credit?: string | null;
};

export type JobSearchStartResponse = {
  scrape_run_id: string;
  status: JobSearchRunStatus;
};

export type JobSearchRunListingsResponse = {
  status: JobSearchRunStatus;
  jobs_found: number;
  current_source?: string | null;
  selected_sources: string[];
  jobs: ApiJob[];
};

export type RewardedAdSession = {
  session_id: string;
  ad_required: boolean;
  status: "pending" | "granted" | "consumed" | "expired";
  expires_at: string;
  allow_no_fill: boolean;
};

export type RewardedAdCredit = {
  credit_token: string;
  expires_at: string;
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

export type DeploymentReadiness = {
  ready: boolean;
  environment: string;
  checks: Array<{
    key: string;
    label: string;
    ready: boolean;
    detail: string;
  }>;
};

export type TenantPlan = "starter" | "growth" | "scale";

export type TenantStatus = "active" | "trialing" | "suspended";

export type TenantRecord = {
  id: string;
  name: string;
  plan: TenantPlan;
  status: TenantStatus;
  stripe_customer_id?: string | null;
  stripe_subscription_id?: string | null;
  current_period_end?: string | null;
  created_at: string;
  updated_at: string;
};

export type BillingCheckoutResponse = {
  provider: "stripe";
  plan: TenantPlan;
  checkout_url: string;
  expires_at: string;
  message: string;
};

export type BillingPortalResponse = {
  provider: "stripe";
  portal_url: string;
  message: string;
};

export async function createDemoSession(payload: { name: string; email: string }) {
  return apiPost<{ access_token: string; user: UserProfile; message: string }>("/v1/auth/session", payload);
}

export async function getProfile() {
  return apiGet<UserProfile>("/v1/profile");
}

export async function getTenant(tenantId: string) {
  return apiGet<TenantRecord>(`/v1/tenants/${tenantId}`);
}

export async function updateOwnerTestingPlan(plan: Extract<TenantPlan, "starter" | "growth">) {
  return apiPatch<TenantRecord>("/v1/admin/testing-plan", { plan });
}

export async function updateProfile(payload: Partial<UserProfile>) {
  return apiPatch<UserProfile>("/v1/profile", payload);
}

export async function getLegalAcceptance() {
  return apiGet<LegalAcceptance>("/v1/profile/legal-acceptance");
}

export async function acceptLegalTerms() {
  return apiPost<LegalAcceptance>("/v1/profile/legal-acceptance", {
    accepted: true,
    data_processing_acknowledged: true
  });
}

export async function deleteAccountData() {
  return apiDelete("/v1/profile/account");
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

export async function updateResume(resumeId: string, payload: Partial<Pick<ResumeRecord, "label" | "is_default">>) {
  return apiPatch<ResumeRecord>(`/v1/resumes/${resumeId}`, payload);
}

export async function deleteResume(resumeId: string) {
  return apiDelete(`/v1/resumes/${resumeId}`);
}

export async function createSource(payload: SourceCreatePayload) {
  return apiPost<SourceRecord>("/v1/sources", payload);
}

export async function deleteSource(sourceId: string) {
  return apiDelete(`/v1/sources/${sourceId}`);
}

export async function getSourceRecommendations() {
  return apiGet<SourceRecommendation[]>("/v1/sources/recommendations");
}

export async function discoverJobSources(payload: JobSourceDiscoveryPayload) {
  return apiPost<JobSourceDiscoveryResponse>("/v1/job-search/discover-sources", payload);
}

export async function saveJobSources(payload: JobSourceSavePayload) {
  return apiPost<JobSourceSaveResponse>("/v1/job-search/save-sources", payload);
}

export async function startJobSearch(payload: JobSearchStartPayload) {
  return apiPost<JobSearchStartResponse>("/v1/job-search/start", payload);
}

export async function getJobSearchRunListings(runId: string) {
  return apiGet<JobSearchRunListingsResponse>(`/v1/job-search/runs/${runId}/listings`);
}

export async function createScrapeRun(payload: {
  source_id: string;
  limit?: number;
  rewarded_ad_credit?: string | null;
}) {
  return apiPost<ScrapeRun>("/v1/scrape-runs", payload);
}

export async function createScrapeRunsBatch(payload: {
  source_ids: string[];
  limit?: number;
  rewarded_ad_credit?: string | null;
}) {
  return apiPost<ScrapeRun[]>("/v1/scrape-runs/batch", payload);
}

export async function createRewardedAdSession() {
  return apiPost<RewardedAdSession>("/v1/ads/rewarded/session", {});
}

export async function grantRewardedAdSession(
  sessionId: string,
  outcome: "rewarded" | "no_fill"
) {
  return apiPost<RewardedAdCredit>("/v1/ads/rewarded/grant", {
    session_id: sessionId,
    outcome
  });
}

export async function getDashboardClientData(): Promise<DashboardResult> {
  try {
    const [sources, jobs, kanban, analytics, resumes, preferences] = await Promise.all([
      apiGet<ApiSource[]>("/v1/sources"),
      apiGet<ApiJob[]>("/v1/jobs"),
      apiGet<ApiKanban>("/v1/applications/kanban"),
      apiGet<ApiAnalytics>("/v1/analytics/overview"),
      apiGet<ApiResume[]>("/v1/resumes"),
      apiGet<ApiPreferences>("/v1/profile/preferences")
    ]);

    return {
      data: composeDashboardData(sources, jobs, kanban, analytics, resumes, preferences),
      mode: "api",
      apiUrl: browserApiUrl
    };
  } catch (error) {
    return {
      data: emptyDashboardData,
      mode: "error",
      apiUrl: browserApiUrl,
      error: error instanceof Error ? error.message : "Unable to reach API"
    };
  }
}

export async function createBookmark(payload: { job_id: string; notes?: string | null }) {
  return apiPost("/v1/bookmarks", payload);
}

export async function createApplication(payload: {
  job_id: string;
  stage: "wishlist" | "applied" | "screening" | "interview" | "offer" | "rejected";
  notes?: string | null;
}) {
  return apiPost<{ id: string; job_id: string; stage: string }>("/v1/applications", payload);
}

export async function updateApplication(
  applicationId: string,
  payload: {
    stage?: "wishlist" | "applied" | "screening" | "interview" | "offer" | "rejected";
    notes?: string | null;
    resume_id?: string | null;
    applied_at?: string | null;
  }
) {
  return apiPatch<{ id: string; job_id: string; stage: string }>(`/v1/applications/${applicationId}`, payload);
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

export async function getDeploymentReadiness() {
  return apiGet<DeploymentReadiness>("/v1/admin/deployment-readiness");
}

export async function createBillingCheckout(payload: {
  plan: TenantPlan;
  seats: number;
  success_url: string;
  cancel_url: string;
}) {
  return apiPost<BillingCheckoutResponse>("/v1/billing/checkout", payload);
}

export async function createBillingPortal(payload: { return_url: string }) {
  return apiPost<BillingPortalResponse>("/v1/billing/portal", payload);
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

export function saveSession(session: { access_token: string; user: UserProfile }, rememberMe = true) {
  const target = rememberMe ? window.localStorage : window.sessionStorage;
  const other = rememberMe ? window.sessionStorage : window.localStorage;
  target.setItem("jobscraper.session", JSON.stringify(session));
  other.removeItem("jobscraper.session");
  window.localStorage.setItem("jobscraper.rememberMe", String(rememberMe));
  window.sessionStorage.setItem("jobscraper.browserSession", "active");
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

async function apiDelete(path: string): Promise<void> {
  const authHeaders = await getAuthHeaders();
  const response = await fetch(`${browserApiUrl}${path}`, {
    method: "DELETE",
    headers: {
      Accept: "application/json",
      ...authHeaders
    }
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(body || `API request failed with ${response.status}`);
  }
}

async function apiFormPost<T>(path: string, body: FormData): Promise<T> {
  const authHeaders = await getAuthHeaders();
  const response = await fetch(`${browserApiUrl}${path}`, {
    method: "POST",
    body,
    headers: authHeaders
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `API request failed with ${response.status}`);
  }

  return (await response.json()) as T;
}

async function apiRequest<T>(path: string, init: RequestInit): Promise<T> {
  const authHeaders = await getAuthHeaders();
  const response = await fetch(`${browserApiUrl}${path}`, {
    ...init,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      ...authHeaders,
      ...init.headers
    }
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(body || `API request failed with ${response.status}`);
  }

  return (await response.json()) as T;
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  if (typeof window === "undefined") {
    return {};
  }

  const token = await window.Clerk?.session?.getToken();
  if (token) {
    return { Authorization: `Bearer ${token}` };
  }

  const rawSession =
    window.localStorage.getItem("jobscraper.session") ??
    window.sessionStorage.getItem("jobscraper.session");
  if (!rawSession) {
    return {};
  }

  try {
    const session = JSON.parse(rawSession) as { access_token?: string };
    return session.access_token ? { Authorization: `Bearer ${session.access_token}` } : {};
  } catch {
    return {};
  }
}

export function dashboardModeLabel(dashboard: DashboardResult) {
  return dashboard.mode === "api" ? "Live API" : "Connection issue";
}
