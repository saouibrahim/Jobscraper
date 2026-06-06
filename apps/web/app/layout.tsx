import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/components/providers";

export const metadata: Metadata = {
  title: "JobScraper | Powerful job search automation",
  description: "Find relevant jobs, check real sources, organize listings, rank opportunities, and manage applications faster.",
  icons: {
    icon: "/brand/jobscraper-mark.png",
    apple: "/brand/jobscraper-mark.png"
  }
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
