import type { Metadata } from "next";
import "./globals.css";
import "./unified.css";
import "./recovered-theme.css";
import "./text-standard.css";
import "./calm-theme.css";
import "./finish.css";
import "./print.css";
import "../public/personal.css";
import "../public/dhs-style/theme.css";
import { SectionFrame } from "@/components/section-frame";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { currentOwner } from "@/lib/auth";
import { currentUnit } from "@/lib/unit";
import { QualityFeedback } from "@/components/quality-feedback";
import { LinkHints } from "@/components/link-hints";
import { PageAsk } from "@/components/page-ask";
import { VisitCount } from "@/components/visit-count";
import { PageCopy } from "@/components/save-this-page";
import { BrowserPrivacy, PlaceKeeper } from "@/components/personal-welcome";

export function generateMetadata(): Metadata {
  const unit = currentUnit();
  return { title: { default: unit.name, template: `%s · ${unit.name}` }, description: unit.description };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const owner = await currentOwner().catch(() => undefined);
  const unit = currentUnit();
  return <html lang="en">
    <body data-program={unit.id}><BrowserPrivacy unit={unit.id}><PlaceKeeper unit={unit.id} /><VisitCount />
      <SiteHeader owner={owner} short={unit.short} name={unit.name} />
      <main id="main" tabIndex={-1}><p className="print-only print-brand">{unit.name}</p>{unit.id === "dsd" ? <SectionFrame>{children}</SectionFrame> : children}<PageCopy /><PageAsk /></main>
      <QualityFeedback />
      <LinkHints />
      <SiteFooter unit={unit.id === "dsd" ? "dsd" : "dhs"} name={unit.name} description={unit.description} />
    </BrowserPrivacy></body>
  </html>;
}
