import type { Metadata } from "next";
import "./globals.css";
import "./unified.css";
import "./recovered-theme.css";
import "./text-standard.css";
import "./calm-theme.css";
import "./print.css";
import "./decision.css";
import "./program.css";
import "../public/places.css";
import { Suspense } from "react";
import { FlowProvider } from "@/components/use-flow-step";
import { PlaceBar } from "@/components/flow-places";
import { BrowserPrivacy } from "@/components/browser-privacy";
import { WorkLensProvider } from "@/components/work-lens";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { currentOwner } from "@/lib/auth";
import { currentUnit } from "@/lib/unit";
import { QualityFeedback } from "@/components/quality-feedback";
import { LinkHints } from "@/components/link-hints";
import { PageAsk } from "@/components/page-ask";
import { PageCopy } from "@/components/save-this-page";

export function generateMetadata(): Metadata {
  const unit = currentUnit();
  return { title: { default: unit.name, template: `%s · ${unit.name}` }, description: unit.description };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const owner = await currentOwner().catch(() => undefined);
  const unit = currentUnit();
  return <html lang="en">
    <body data-program={unit.id} className={unit.id === "dsd" ? "dsd-program" : undefined}><BrowserPrivacy><WorkLensProvider unit={unit.id}>
      <SiteHeader owner={owner} short={unit.short} name={unit.name} />
      <FlowProvider>
        <Suspense fallback={null}><PlaceBar unit={unit.id} /></Suspense>
        <main id="main" tabIndex={-1}><p className="print-only print-brand">{unit.name}</p>{children}<PageCopy /><PageAsk /></main>
      </FlowProvider>
      {process.env.COMBINED_REVIEW !== "1" && <QualityFeedback />}
      <LinkHints />
      <SiteFooter unit={unit.id === "dsd" ? "dsd" : "dhs"} name={unit.name} description={unit.description} />
    </WorkLensProvider></BrowserPrivacy></body>
  </html>;
}
