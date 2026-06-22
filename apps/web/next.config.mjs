import createNextIntlPlugin from "next-intl/plugin";
import { withSentryConfig } from "@sentry/nextjs";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async redirects() {
    return [
      { source: "/applications", destination: "/app/applications", permanent: false },
      { source: "/job-preferences", destination: "/app/job-preferences", permanent: false },
      { source: "/listings", destination: "/app/listings", permanent: false },
      { source: "/onboarding", destination: "/app/job-preferences", permanent: false },
      { source: "/profile", destination: "/app/profile", permanent: false },
      { source: "/resumes", destination: "/app/resumes", permanent: false },
      { source: "/settings", destination: "/app/settings", permanent: false }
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
