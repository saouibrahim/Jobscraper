import createNextIntlPlugin from "next-intl/plugin";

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
      { source: "/settings", destination: "/app/settings", permanent: false },
      { source: "/sources", destination: "/app/sources", permanent: false }
    ];
  }
};

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

export default withNextIntl(nextConfig);
