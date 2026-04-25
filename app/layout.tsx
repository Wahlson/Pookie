import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pookie · Job Search Cockpit",
  description:
    "Upload your CV, screen live jobs by fit, draft cold outreach to dream firms, and track every application in one cockpit.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
