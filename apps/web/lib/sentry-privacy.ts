const filtered = "[Filtered]";
const sensitiveKeys = [
  "authorization",
  "cookie",
  "password",
  "secret",
  "token",
  "api_key",
  "apikey",
  "client_secret",
  "resume",
  "cv_text",
  "document_text",
  "file_content",
  "cover_letter"
];
const sensitiveQueryKeys = new Set([
  "token",
  "access_token",
  "api_key",
  "apikey",
  "app_key",
  "client_secret",
  "key",
  "signature"
]);

export function scrubSentryEvent<T>(event: T): T {
  return scrubValue(event) as T;
}

export function scrubSentryBreadcrumb<T>(breadcrumb: T): T {
  return scrubValue(breadcrumb) as T;
}

function scrubValue(value: unknown, key = ""): unknown {
  if (isSensitiveKey(key)) {
    return filtered;
  }
  if (typeof value === "string") {
    return key.toLowerCase().includes("url") ? sanitizeUrl(value) : value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => scrubValue(item));
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([nestedKey, nestedValue]) => [
        nestedKey,
        scrubValue(nestedValue, nestedKey)
      ])
    );
  }
  return value;
}

function isSensitiveKey(key: string) {
  const normalized = key.toLowerCase().replaceAll("-", "_");
  return sensitiveKeys.some((candidate) => normalized.includes(candidate));
}

function sanitizeUrl(value: string) {
  try {
    const url = new URL(value);
    for (const key of [...url.searchParams.keys()]) {
      if (sensitiveQueryKeys.has(key.toLowerCase())) {
        url.searchParams.set(key, filtered);
      }
    }
    return url.toString();
  } catch {
    return value;
  }
}
