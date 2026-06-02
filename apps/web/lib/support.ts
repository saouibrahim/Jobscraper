export const customerSafeErrorMessage =
  "Sorry for the error. Do not worry, it is on our side and we will fix it as soon as possible.";

export type SupportEvent = {
  type: "error" | "help";
  title: string;
  message: string;
  context?: Record<string, unknown>;
  severity?: "low" | "medium" | "high";
  userEmail?: string;
};

export async function reportSupportEvent(event: SupportEvent) {
  if (typeof window === "undefined") {
    return false;
  }

  try {
    const response = await fetch("/api/support-tickets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...event,
        pageUrl: window.location.href,
        userAgent: window.navigator.userAgent
      })
    });
    return response.ok;
  } catch {
    // Reporting must never make the customer-facing action fail harder.
    return false;
  }
}

export function errorLogMessage(error: unknown) {
  if (!(error instanceof Error)) {
    return String(error);
  }

  return error.message;
}

export function errorDetail(error: unknown) {
  const message = errorLogMessage(error);
  try {
    const parsed = JSON.parse(message) as { detail?: unknown };
    return typeof parsed.detail === "string" ? parsed.detail : message;
  } catch {
    return message;
  }
}
