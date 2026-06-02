import { NextResponse } from "next/server";

export const runtime = "nodejs";

type SupportTicketPayload = {
  type?: "error" | "help";
  title?: string;
  message?: string;
  context?: Record<string, unknown>;
  severity?: "low" | "medium" | "high";
  userEmail?: string;
  pageUrl?: string;
  userAgent?: string;
};

const typeLabels = {
  error: "Application error",
  help: "Customer message"
};

const colors = {
  low: 0x64748b,
  medium: 0xf59e0b,
  high: 0xef4444
};

export async function POST(request: Request) {
  const payload = (await request.json().catch(() => ({}))) as SupportTicketPayload;
  const webhookUrl = supportWebhookUrl(payload.type);

  if (!webhookUrl) {
    return NextResponse.json(
      { ok: false, message: "Support webhook is not configured." },
      { status: 503 }
    );
  }

  const type = payload.type === "help" ? "help" : "error";
  const severity = payload.severity ?? (type === "error" ? "high" : "medium");
  const title = safeText(payload.title, typeLabels[type], 180);
  const message = safeText(payload.message, "No message provided.", 1400);
  const fields = [
    field("Type", typeLabels[type]),
    field("Severity", severity),
    field("User email", payload.userEmail || "Unknown"),
    field("Page", payload.pageUrl || request.headers.get("referer") || "Unknown"),
    field("User agent", payload.userAgent || request.headers.get("user-agent") || "Unknown"),
    field("Context", JSON.stringify(payload.context ?? {}, null, 2))
  ];

  const discordPayload = {
    username: "JobScraper Support",
    embeds: [
      {
        title,
        description: message,
        color: colors[severity],
        timestamp: new Date().toISOString(),
        fields
      }
    ]
  };

  const response = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(discordPayload)
  });

  if (!response.ok) {
    return NextResponse.json(
      { ok: false, message: "Support webhook delivery failed." },
      { status: 502 }
    );
  }

  return NextResponse.json({ ok: true });
}

function supportWebhookUrl(type?: string) {
  if (type === "error") {
    return (
      process.env.DISCORD_ERROR_WEBHOOK_URL ||
      process.env.DISCORD_SUPPORT_WEBHOOK_URL ||
      process.env.SUPPORT_DISCORD_WEBHOOK_URL
    );
  }

  return (
    process.env.DISCORD_SUPPORT_WEBHOOK_URL ||
    process.env.SUPPORT_DISCORD_WEBHOOK_URL ||
    process.env.DISCORD_ERROR_WEBHOOK_URL
  );
}

function field(name: string, value: string) {
  return {
    name,
    value: safeText(value, "Unknown", 900),
    inline: name !== "Context"
  };
}

function safeText(value: unknown, fallback: string, maxLength: number) {
  const text = typeof value === "string" ? value : fallback;
  const compact = text.replace(/[^\S\r\n]+/g, " ").trim() || fallback;
  return compact.length <= maxLength ? compact : `${compact.slice(0, maxLength - 1).trim()}.`;
}
