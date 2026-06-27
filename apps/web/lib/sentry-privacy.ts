const filtered = "[Filtered]";
const circular = "[Circular]";
const truncated = "[Truncated]";
const maxScrubDepth = 8;
const sensitiveKeys = [
  "authorization",
  "cookie",
  "email",
  "password",
  "secret",
  "session",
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
  "refresh_token",
  "id_token",
  "api_key",
  "apikey",
  "app_key",
  "authorization",
  "code",
  "cookie",
  "client_secret",
  "email",
  "key",
  "password",
  "session",
  "session_id",
  "signature"
]);
const absoluteUrlPattern = /\bhttps?:\/\/[^\s<>"']+/gi;
const bearerPattern = /\b(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi;
const emailPattern = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const jwtPattern = /\beyJ[A-Za-z0-9_-]*\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g;
const sensitiveAssignmentPattern = new RegExp(
  `(["']?(?:${[...sensitiveQueryKeys].join("|")})["']?\\s*[:=]\\s*)(["'])[^"']*\\2`,
  "gi"
);
const unquotedSensitiveAssignmentPattern = new RegExp(
  `(\\b(?:${[...sensitiveQueryKeys].join("|")})\\b\\s*[:=]\\s*)(?!["'])[^\\s&,;]+`,
  "gi"
);

export function scrubSentryEvent<T>(event: T): T | null {
  if (isBenignNextRscConnectionClosedEvent(event)) {
    return null;
  }
  return scrubValue(event) as T;
}

export function scrubSentryBreadcrumb<T>(breadcrumb: T): T {
  return scrubValue(breadcrumb) as T;
}

export function redactSentryMessage(value: string) {
  return redactSensitiveText(
    value.replace(absoluteUrlPattern, (url) => sanitizeSentryUrl(url))
  );
}

function redactSensitiveText(value: string) {
  return value
    .replace(bearerPattern, `$1${filtered}`)
    .replace(jwtPattern, filtered)
    .replace(sensitiveAssignmentPattern, `$1$2${filtered}$2`)
    .replace(unquotedSensitiveAssignmentPattern, `$1${filtered}`)
    .replace(emailPattern, filtered);
}

export function sanitizeSentryUrl(value: string) {
  try {
    const isAbsolute = /^[a-z][a-z\d+.-]*:/i.test(value);
    const isProtocolRelative = value.startsWith("//");
    const url = new URL(value, "https://sentry.invalid");
    if (url.username) {
      url.username = filtered;
    }
    if (url.password) {
      url.password = filtered;
    }
    for (const key of [...url.searchParams.keys()]) {
      if (isSensitiveQueryKey(key)) {
        url.searchParams.set(key, filtered);
      }
    }
    url.hash = redactSensitiveText(url.hash);

    if (isAbsolute) {
      return url.toString();
    }
    if (isProtocolRelative) {
      return `//${url.host}${url.pathname}${url.search}${url.hash}`;
    }
    if (value.startsWith("?")) {
      return `${url.search}${url.hash}`;
    }
    if (value.startsWith("#")) {
      return url.hash;
    }
    if (value.startsWith("/")) {
      return `${url.pathname}${url.search}${url.hash}`;
    }
    return `${url.pathname.replace(/^\//, "")}${url.search}${url.hash}`;
  } catch {
    return redactSensitiveText(value);
  }
}

function scrubValue(
  value: unknown,
  key = "",
  seen: WeakSet<object> = new WeakSet(),
  depth = 0
): unknown {
  if (isSensitiveKey(key)) {
    return filtered;
  }
  if (typeof value === "string") {
    return key.toLowerCase().includes("url")
      ? sanitizeSentryUrl(value)
      : redactSentryMessage(value);
  }
  if (value === null || value === undefined || typeof value !== "object") {
    return value;
  }
  if (seen.has(value)) {
    return circular;
  }
  if (depth >= maxScrubDepth) {
    return truncated;
  }
  seen.add(value);
  if (Array.isArray(value)) {
    return value.map((item) => scrubValue(item, key, seen, depth + 1));
  }
  let entries: [string, unknown][];
  try {
    entries = Object.entries(value);
  } catch {
    return truncated;
  }
  return Object.fromEntries(
    entries.map(([nestedKey, nestedValue]) => [
      nestedKey,
      scrubValue(nestedValue, nestedKey, seen, depth + 1)
    ])
  );
}

function isBenignNextRscConnectionClosedEvent(event: unknown) {
  if (!isPlainObject(event)) {
    return false;
  }

  const values = event.exception;
  const exceptionValues = isPlainObject(values) && Array.isArray(values.values)
    ? values.values
    : [];
  const metadata = event.metadata;
  const metadataFilename = isPlainObject(metadata) ? stringValue(metadata.filename) : "";

  return exceptionValues.some((exception) => {
    if (!isPlainObject(exception) || stringValue(exception.value) !== "Connection closed.") {
      return false;
    }

    const stacktrace = exception.stacktrace;
    const frames = isPlainObject(stacktrace) && Array.isArray(stacktrace.frames)
      ? stacktrace.frames
      : [];
    const hasNextRscFrame = frames.some((frame) => frameMentionsReactServerDom(frame));

    return hasNextRscFrame || metadataFilename.includes("react-server-dom-");
  });
}

function frameMentionsReactServerDom(frame: unknown) {
  if (!isPlainObject(frame)) {
    return false;
  }
  return ["filename", "abs_path", "module", "function"].some((key) =>
    stringValue(frame[key]).includes("react-server-dom-")
  );
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function stringValue(value: unknown) {
  return typeof value === "string" ? value : "";
}

function isSensitiveKey(key: string) {
  const normalized = key.toLowerCase().replaceAll("-", "_");
  return sensitiveKeys.some((candidate) => normalized.includes(candidate));
}

function isSensitiveQueryKey(key: string) {
  const normalized = key.toLowerCase().replaceAll("-", "_");
  return sensitiveQueryKeys.has(normalized) || isSensitiveKey(normalized);
}
