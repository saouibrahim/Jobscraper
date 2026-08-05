import * as Sentry from "@sentry/nextjs";

import {
  composeDashboardData,
  emptyDashboardData,
  type ApiAnalytics,
  type ApiBookmark,
  type ApiJob,
  type ApiKanban,
  type ApiPreferences,
  type ApiResume,
  type ApiSource,
  type DashboardResult
} from "@/lib/api";
import {
  redactSentryMessage,
  sanitizeSentryUrl
} from "@/lib/sentry-privacy";

const browserApiUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") ?? "http://localhost:8000";
const dashboardCacheTtlMs = 15_000;
const pendingGetRequests = new Map<string, Promise<unknown>>();
let dashboardCache: { result: DashboardResult; expiresAt: number } | null = null;
let pendingDashboardRequest: Promise<DashboardResult> | null = null;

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
  employment_types: string[];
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

export type JobSearchRunStatus = "queued" | "running" | "completed" | "completed_with_errors" | "failed" | "cancelled";

export type JobSearchStartPayload = {
  cv_profile_id?: string | null;
  rewarded_ad_credit?: string | null;
};

export type JobSearchStartResponse = {
  scrape_run_id: string;
  status: JobSearchRunStatus;
  coverage_count: number;
};

export type JobSearchRunListingsResponse = {
  status: JobSearchRunStatus;
  /** Listings saved from this run. */
  jobs_found: number;
  /**
   * Listings the sources returned before the relevance filter ran. Greater than
   * `jobs_found` means the filter discarded the difference — the distinction
   * between "the sources are broken" and "your filters are narrow".
   * Optional because older API builds do not send it.
   */
  jobs_fetched?: number;
  current_source?: string | null;
  coverage_count: number;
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

export async function updateProfileSetup(payload: {
  profile: Partial<UserProfile>;
  preferences: Partial<JobSearchPreferences>;
}) {
  return apiPut<{
    profile: UserProfile;
    preferences: JobSearchPreferences;
  }>("/v1/profile/setup", payload);
}

export async function recordProductEvent(
  eventName: "upgrade_clicked" | "ad_modal_opened" | "ad_closed",
  metadata: Record<string, string | number | boolean> = {},
  eventKey?: string
) {
  return apiPost<{ accepted: boolean }>("/v1/events", {
    event_name: eventName,
    event_key: eventKey,
    metadata
  });
}

export async function getAdminOperationsOverview() {
  return apiGet<AdminOperationsOverview>("/v1/admin/operations/overview");
}

export async function listResumes() {
  return apiGet<ResumeRecord[]>("/v1/resumes");
}

export type AdminOperationsOverview = {
  users: number;
  free_users: number;
  pro_users: number;
  scrape_runs: number;
  failed_scrapes: number;
  scrapes_per_user: number;
  ai_requests_30d: number;
  ai_input_tokens_30d: number;
  ai_output_tokens_30d: number;
  estimated_ai_cost_eur_30d: number;
  ad_completions_30d: number;
  upgrade_clicks_30d: number;
  subscriptions_30d: number;
  cancellations_30d: number;
  events_30d: Record<string, number>;
  email_status: Record<string, number>;
};

export async function updateResume(resumeId: string, payload: Partial<Pick<ResumeRecord, "label" | "is_default">>) {
  return apiPatch<ResumeRecord>(`/v1/resumes/${resumeId}`, payload);
}

export async function deleteResume(resumeId: string) {
  return apiDelete(`/v1/resumes/${resumeId}`);
}

export async function startJobSearch(payload: JobSearchStartPayload) {
  return apiPost<JobSearchStartResponse>("/v1/job-search/start", payload);
}

export async function getJobSearchRunListings(runId: string) {
  return apiGet<JobSearchRunListingsResponse>(`/v1/job-search/runs/${runId}/listings`);
}

export async function createRewardedAdSession() {
  return apiPost<RewardedAdSession>("/v1/ads/rewarded/session", {});
}

export async function grantRewardedAdSession(
  sessionId: string,
  outcome: "rewarded" | "no_fill"
) {
  const path = "/api/rewarded-ads/grant";
  try {
    const response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session_id: sessionId, outcome })
    });
    if (!response.ok) {
      throw new ApiRequestError(
        apiErrorMessage(await response.text(), response.status),
        response.status
      );
    }
    return response.json() as Promise<RewardedAdCredit>;
  } catch (error) {
    throw captureApiRequestError(error, path, "POST");
  }
}

export function getDashboardClientData(options: { force?: boolean } = {}): Promise<DashboardResult> {
  if (!options.force && dashboardCache && dashboardCache.expiresAt > Date.now()) {
    return Promise.resolve(dashboardCache.result);
  }

  if (pendingDashboardRequest) {
    return pendingDashboardRequest;
  }

  pendingDashboardRequest = loadDashboardClientData().then((result) => {
    dashboardCache = {
      result,
      expiresAt: Date.now() + dashboardCacheTtlMs
    };
    return result;
  }).finally(() => {
    pendingDashboardRequest = null;
  });

  return pendingDashboardRequest;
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

export async function deleteApplication(applicationId: string) {
  return apiDelete(`/v1/applications/${applicationId}`);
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
  const pending = pendingGetRequests.get(path) as Promise<T> | undefined;
  if (pending) {
    return pending;
  }

  const request = apiRequest<T>(path, { method: "GET" }).finally(() => {
    pendingGetRequests.delete(path);
  });
  pendingGetRequests.set(path, request);
  return request;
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
  await apiRequest<void>(path, { method: "DELETE" }, "void");
}

async function apiFormPost<T>(path: string, body: FormData): Promise<T> {
  return apiRequest<T>(path, {
    method: "POST",
    body
  });
}

async function apiRequest<T>(
  path: string,
  init: RequestInit,
  responseType: "json" | "void" = "json"
): Promise<T> {
  const method = init.method ?? "GET";
  try {
    const authHeaders = await getAuthHeaders();
    const headers = new Headers(init.headers);
    headers.set("Accept", "application/json");
    Object.entries(authHeaders).forEach(([key, value]) => headers.set(key, value));
    if (init.body !== undefined && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }

    const response = await fetch(`${browserApiUrl}${path}`, {
      ...init,
      headers
    });

    if (!response.ok) {
      const body = await response.text();
      throw new ApiRequestError(apiErrorMessage(body, response.status), response.status);
    }

    if (method !== "GET") {
      invalidateDashboardCache();
    }

    if (responseType === "void") {
      return undefined as T;
    }

    return (await response.json()) as T;
  } catch (error) {
    throw captureApiRequestError(error, path, method);
  }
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
  if (dashboard.mode === "api") {
    return "Live API";
  }
  if (dashboard.mode === "partial") {
    return "Partial API";
  }
  return dashboard.mode === "loading" ? "Loading" : "Connection issue";
}

async function loadDashboardClientData(): Promise<DashboardResult> {
  const results = await Promise.allSettled([
    apiGet<ApiSource[]>("/v1/sources"),
    apiGet<ApiJob[]>("/v1/jobs"),
    apiGet<ApiKanban>("/v1/applications/kanban"),
    apiGet<ApiAnalytics>("/v1/analytics/overview"),
    apiGet<ApiResume[]>("/v1/resumes"),
    apiGet<ApiPreferences>("/v1/profile/preferences"),
    // Bookmarks are the only cross-tier record of "saved". The kanban is
    // Pro-gated, so without this a free tenant's saved listing reverted to
    // "New" on the next load and the Saved tab always read zero.
    apiGet<ApiBookmark[]>("/v1/bookmarks")
  ] as const);
  const [
    sourcesResult,
    jobsResult,
    kanbanResult,
    analyticsResult,
    resumesResult,
    preferencesResult,
    bookmarksResult
  ] = results;
  const sources = settledValue(sourcesResult, []);
  const jobs = settledValue(jobsResult, []);
  const kanban = settledValue(kanbanResult, { columns: [] });
  const analytics = settledValue(analyticsResult, deriveAnalytics(sources, jobs, kanban));
  const resumes = settledValue(resumesResult, []);
  const preferences = settledValue(preferencesResult, null);
  const bookmarks = settledValue(bookmarksResult, []);
  const applicationsRestricted = isForbiddenResult(kanbanResult);
  const failedResources = [
    sourcesResult.status === "rejected" ? "sources" : null,
    jobsResult.status === "rejected" ? "jobs" : null,
    kanbanResult.status === "rejected" && !applicationsRestricted ? "applications" : null,
    analyticsResult.status === "rejected" ? "analytics" : null,
    resumesResult.status === "rejected" ? "resumes" : null,
    preferencesResult.status === "rejected" ? "preferences" : null,
    bookmarksResult.status === "rejected" ? "bookmarks" : null
  ].filter((name): name is string => name !== null);

  if (failedResources.length === results.length) {
    return {
      data: emptyDashboardData,
      mode: "error",
      apiUrl: browserApiUrl,
      error: "Workspace data is unavailable."
    };
  }

  return {
    data: composeDashboardData(
      sources,
      jobs,
      kanban,
      analytics,
      resumes,
      preferences,
      document.documentElement.lang || "en",
      bookmarks
    ),
    mode: failedResources.length ? "partial" : "api",
    apiUrl: browserApiUrl,
    failedResources: failedResources.length ? failedResources : undefined,
    error: failedResources.length
      ? `Unavailable workspace data: ${failedResources.join(", ")}.`
      : undefined
  };
}

function settledValue<T>(result: PromiseSettledResult<T>, fallback: T): T {
  return result.status === "fulfilled" ? result.value : fallback;
}

function isForbiddenResult<T>(result: PromiseSettledResult<T>) {
  return result.status === "rejected" && result.reason instanceof ApiRequestError && result.reason.status === 403;
}

function deriveAnalytics(sources: ApiSource[], jobs: ApiJob[], kanban: ApiKanban): ApiAnalytics {
  const applications = kanban.columns.flatMap((column) => column.applications);
  const applicationsByStage = applications.reduce<Record<string, number>>((counts, application) => {
    counts[application.stage] = (counts[application.stage] ?? 0) + 1;
    return counts;
  }, {});

  return {
    total_jobs: jobs.length,
    total_sources: sources.length,
    total_applications: applications.length,
    jobs_discovered_7d: 0,
    applications_by_stage: applicationsByStage
  };
}

function invalidateDashboardCache() {
  dashboardCache = null;
}

class ApiRequestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "ApiRequestError";
  }
}

function apiErrorMessage(body: string, status: number) {
  const fallback = `API request failed with ${status}`;
  if (!body.trim()) {
    return fallback;
  }

  try {
    const parsed = JSON.parse(body) as { detail?: unknown; message?: unknown };
    const detail = typeof parsed.detail === "string"
      ? parsed.detail
      : typeof parsed.message === "string"
        ? parsed.message
        : fallback;
    return redactSentryMessage(detail).slice(0, 500);
  } catch {
    return redactSentryMessage(body).slice(0, 500) || fallback;
  }
}

function sanitizedApiError(error: unknown) {
  const message = redactSentryMessage(
    error instanceof Error ? error.message : "Unable to reach API"
  );
  const text = message || "Unable to reach API";

  // Redact the message, keep the type. This previously returned a plain Error
  // that merely copied `name`, which silently destroyed `status` and broke
  // `instanceof ApiRequestError` for every caller. `isForbiddenResult` could
  // therefore never recognise a 403, so the expected Pro-only 403 on
  // /v1/applications/kanban read as a genuine failure and every free tenant
  // was shown "part of your workspace could not be loaded (applications)".
  if (error instanceof ApiRequestError) {
    return new ApiRequestError(text, error.status);
  }

  const safeError = new Error(text);
  safeError.name = error instanceof Error ? error.name : "ApiError";
  return safeError;
}

function captureApiRequestError(error: unknown, path: string, method: string) {
  const safeError = sanitizedApiError(error);
  Sentry.captureException(safeError, {
    tags: {
      area: "client-api",
      api_method: method,
      api_path: sanitizeSentryUrl(path),
      api_status: error instanceof ApiRequestError ? String(error.status) : "network"
    }
  });
  return safeError;
}
