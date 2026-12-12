import Link from 'next/link';
import { currentUnit } from "@/lib/unit";
import AnalysisToolkit from '@/components/analysis-toolkit';
export const metadata = { title: 'Analysis toolkit', description: 'Policy, program and data analysis tools arranged by the stage of the work, with downloadable summaries.' };
export default async function Page({ searchParams }: { searchParams: Promise<{ stage?: string; tool?: string }> }) {
  const query = await searchParams;
  return <div className="shell"><nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> › <Link href="/practice/manual-companion">Practice Companion</Link> › Analysis toolkit</nav>
    {currentUnit().id === "dsd" && <p><Link href="/document-review">Analyze a policy or program document</Link></p>}
    <AnalysisToolkit organization={currentUnit().short as "One DHS" | "One DSD"} initialStage={query.stage} initialTool={query.tool} /></div>;
}
