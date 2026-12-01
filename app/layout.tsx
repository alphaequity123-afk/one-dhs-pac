import type { Metadata } from "next";
import "./globals.css";
import "./unified.css";
import "./recovered-theme.css";
import Script from "next/script";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { currentOwner } from "@/lib/auth";
import { currentUnit } from "@/lib/unit";
import { QualityFeedback } from "@/components/quality-feedback";

export function generateMetadata(): Metadata {
  const unit = currentUnit();
  return { title: { default: unit.name, template: `%s · ${unit.name}` }, description: unit.description };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const owner = await currentOwner().catch(() => undefined);
  const unit = currentUnit();
  return <html lang="en">
    <body>
      <SiteHeader owner={owner} short={unit.short} name={unit.name} />
      <main id="main" tabIndex={-1}>{children}</main>
      <QualityFeedback />
      <SiteFooter unit={unit.id === "dsd" ? "dsd" : "dhs"} name={unit.name} description={unit.description} />
      {/* Read aloud in Kelly's voice on Ask answers (moved into the site from the separate front-door program, 2026-12-01). */}
      <Script src="/_live/ask-live.js" strategy="afterInteractive" />
    </body>
  </html>;
}
