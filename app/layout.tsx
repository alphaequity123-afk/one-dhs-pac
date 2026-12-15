import { DivisionHeader, RelatedPractice } from "./dsd-frame";
import type { Metadata } from "next";
import "./globals.css";
import "./unified.css";
import "./recovered-theme.css";
import "./text-standard.css";
import "./calm-theme.css";
import "./print.css";
import "./decision.css";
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
    <head>{unit.id === "dsd" && <link rel="stylesheet" href="/essentials/program.css" />}</head>
    <body className={unit.id === "dsd" ? "dsd-program" : undefined}><WorkLensProvider unit={unit.id}>
      {unit.id === "dsd" ? <DivisionHeader owner={Boolean(owner)} /> : <SiteHeader owner={owner} short={unit.short} name={unit.name} />}
      <main id="main" tabIndex={-1}><p className="print-only print-brand">{unit.name}</p>{children}{unit.id === "dsd" && <RelatedPractice />}<PageCopy /><PageAsk /></main>
      <QualityFeedback />
      <LinkHints />
      <SiteFooter unit={unit.id === "dsd" ? "dsd" : "dhs"} name={unit.name} description={unit.description} />
    </WorkLensProvider></body>
  </html>;
}
