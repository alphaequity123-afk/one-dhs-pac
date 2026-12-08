import EquityDecisionsCurriculum from "@/components/equity-toolkit/everyday-decisions";
import { ResourceDownloads } from "@/components/resource-downloads";
import "@/components/equity-toolkit/equity-toolkit.css";

export const metadata = { title: "Equity in everyday decisions" };

/** Moved from the original One DSD app on 2026-12-07; serves both sites. */
export default function CurriculumPage() {
  return <>
    <div className="shell"><ResourceDownloads slug="equity-everyday-decisions" title="Equity in everyday decisions" noun="curriculum" download="/api/downloads/page?path=%2Flearn%2Fequity-toolkit%2Fcurriculum" share="/learn/equity-toolkit/curriculum" /></div>
    <EquityDecisionsCurriculum />
  </>;
}
