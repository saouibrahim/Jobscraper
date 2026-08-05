import createNextIntlPlugin from "next-intl/plugin";
import { withSentryConfig } from "@sentry/nextjs";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async redirects() {
    return [
      // The workspace lived at /app until it was renamed. Notification emails
      // already in inboxes and existing bookmarks still point there, so keep the
      // old prefix resolving instead of 404ing it.
      { source: "/app", destination: "/workspace", permanent: false },
      { source: "/app/:path*", destination: "/workspace/:path*", permanent: false },
      { source: "/applications", destination: "/workspace/applications", permanent: false },
      { source: "/job-preferences", destination: "/workspace/job-preferences", permanent: false },
      { source: "/listings", destination: "/workspace/listings", permanent: false },
      // /onboarding and /onboarding-guide are gone. Their pages were a verbatim
      // duplicate of the preferences form and a one-line redirect to /workspace, both
      // unreachable behind redirects. First-run setup now lives at /workspace/welcome,
      // which SetupGate routes new accounts to.
      { source: "/profile", destination: "/workspace/profile", permanent: false },
      { source: "/resumes", destination: "/workspace/resumes", permanent: false },
      { source: "/settings", destination: "/workspace/settings", permanent: false }
    ];
  }
};

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");
const configuredApp = withNextIntl(nextConfig);

export default withSentryConfig(configuredApp, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: !process.env.CI,
  widenClientFileUpload: true
});
