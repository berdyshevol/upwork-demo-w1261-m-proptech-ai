import type { Metadata } from "next";
import "./globals.css";
import { Header } from "@/components/Header";

export const metadata: Metadata = {
  title: "PropTech AI demo: listings, owner CRM and an AI sales agent (sample data)",
  description:
    "No-login prototype: property listings, owner companies and contacts linked in a mini CRM, an AI agent that answers sales questions with a visible tool trace, AI listing descriptions and outreach drafts, and mocked third-party connectors. All-TypeScript on Vercel.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col overflow-x-hidden bg-slate-50 text-slate-900">
        <Header />
        <div className="border-b border-amber-200 bg-amber-50">
          <p data-testid="sample-banner" className="mx-auto max-w-[1440px] px-4 py-1.5 text-[11px] leading-snug text-amber-900 sm:px-6">
            <strong>SAMPLE DATA.</strong> Every property, owner company, person, email and phone number is fictional. Connectors and email sends are simulated. &quot;Today&quot; is fixed at Dec 15, 2026.
          </p>
        </div>
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 sm:px-6">{children}</main>
        <footer className="border-t border-slate-200 bg-white">
          <div className="mx-auto flex max-w-[1440px] flex-col gap-1 px-4 py-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <span>Prototype on sample data. Next.js route handlers on Vercel as the backend; your logged calls stay in this browser.</span>
            <span>
              Built by{" "}
              <a href="https://oleg-berdyshev.vercel.app" className="font-medium text-slate-800 underline underline-offset-2">
                Oleg Berdyshev
              </a>
            </span>
          </div>
        </footer>
      </body>
    </html>
  );
}
