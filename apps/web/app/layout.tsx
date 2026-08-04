import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import type { Metadata } from "next";
import { Schibsted_Grotesk } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import "./globals.css";
import { Providers } from "@/components/providers";
import { siteUrl } from "@/lib/seo";

/**
 * Display face. Geist is the UI workhorse (dense tables, tabular fit scores); headlines carry the
 * identity, so they get a face that is not the one every AI-generated SaaS ships.
 * latin-ext covers the accented glyphs the French locale needs.
 */
const displayFont = Schibsted_Grotesk({
  subsets: ["latin", "latin-ext"],
  variable: "--font-display",
  display: "swap"
});

/** Design direction of record. Shipped as markup so the built page can be audited against it. */
const DIRECTION_CONTRACT = `<!-- impeccable:direction seed=77344a5b-canon
THESIS: JobScraper runs the whole search-to-offer pipeline for one person, and the page proves it
by showing the product working instead of describing it. Refuses the navy-hero + three-icon-cards
arrangement it used to ship.
OWN-WORLD: Soft neutral ground (near-white), near-black ink, one low-saturation blue. Geist
throughout. Generous whitespace, 1280px measure, large radii, hairline borders, almost-invisible
layered shadows, floating cards, bento and alternating compositions.
STORY: A job seeker understands within seconds that this searches every real source, ranks results
against their CV, and tracks applications; then starts free.
FIRST VIEWPORT: Centered statement headline under a live-source badge, one supporting paragraph,
primary Start free beside a quiet secondary, then a large floating workspace panel showing real
ranked listings with stat cards drifting over its edges.
FORM: The premium-SaaS canon (Linear/Stripe/Framer/Vercel/Raycast/Notion craft bar), taken
deliberately as the standing exit after two re-rolls; composition A of three.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the
verdict, and DESIGN.md
-->`;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Metadata");
  return {
    metadataBase: siteUrl(),
    title: {
      default: t("title"),
      template: "%s | JobScraper"
    },
    description: t("description"),
    applicationName: "JobScraper",
    alternates: {
      canonical: "/"
    },
    openGraph: {
      type: "website",
      siteName: "JobScraper",
      title: t("title"),
      description: t("description")
    },
    icons: {
      // The light variant for both: the mark is transparent and sits on
      // primary blue, which holds up against light and dark browser chrome
      // alike. A favicon cannot follow the app's theme class.
      icon: "/brand/jobscraper-mark-light.png",
      apple: "/brand/jobscraper-mark-light.png"
    }
  };
}

export default async function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();
  const messages = await getMessages();
  const themeScript = `
    try {
      var storedTheme = localStorage.getItem("jobscraper.theme");
      var theme = storedTheme === "light" || storedTheme === "dark"
        ? storedTheme
        : (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
      document.documentElement.classList.toggle("dark", theme === "dark");
      document.documentElement.style.colorScheme = theme;
    } catch (_) {}
  `;

  return (
    <html
      lang={locale}
      dir="ltr"
      className={`${GeistSans.variable} ${GeistMono.variable} ${displayFont.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <div hidden dangerouslySetInnerHTML={{ __html: DIRECTION_CONTRACT }} />
        <NextIntlClientProvider locale={locale} messages={messages}>
          <Providers>{children}</Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
