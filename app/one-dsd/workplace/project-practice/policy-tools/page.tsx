import { AnalysisWorkLinks } from "@/components/analysis-work-links";
import Link from 'next/link';
import { HcbsTools } from '@/components/hcbs-tools';

export const metadata = { title: 'HCBS policy and program analysis tools | One DSD Workplace', description: 'Six HCBS policy and program tools and a brief and clarity workbench, with notes you can download.' };

export default async function Page({ searchParams }: { searchParams: Promise<{ tool?: string; section?: string }> }) {
  const query = await searchParams;
  return <div className="shell">
    <nav aria-label="Breadcrumb"><Link href="/one-dsd/workplace">One DSD Workplace</Link> / <Link href="/one-dsd/workplace/project-practice">Project questions and practice</Link> / HCBS policy and program tools</nav>
    <HcbsTools initialTool={query.tool} initialSection={query.section} /><AnalysisWorkLinks context="policy" />
  </div>;
}
