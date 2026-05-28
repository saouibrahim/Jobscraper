import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "JobScraper",
  description: "Enterprise job sourcing CRM"
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
