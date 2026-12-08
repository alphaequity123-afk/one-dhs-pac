import Link from "next/link";
import { currentUnit } from "@/lib/unit";

export const metadata = { title: "Native American and Tribal-specific guidance" };

/**
 * Moved from the original One DSD app (zone retirement phase 2 part B, 2026-12-07). The Tribal courses are not
 * published (owner decision 2026-11-29); their addresses open this page on both sites.
 */
export default function TribalReferralPage() {
  return <div className="shell">
    <h1>Native American and Tribal-specific guidance</h1>
    <p>For Native American and Tribal-specific learning, questions or engagement, connect with the appropriate Department of Human Services office or the responsible Tribal liaison. {currentUnit().short} refers this work to those offices rather than providing its own training.</p>
    <p><Link href="/r/community-tribal-nations">Tribal Nations of Minnesota</Link></p>
    <p><Link href="/support">Find the person or area responsible</Link></p>
    <p><Link href="/learn">Return to learning and resources</Link></p>
  </div>;
}
