import { AnalysisWorkLinks } from "@/components/analysis-work-links";
import Link from 'next/link';
import ManualCompanion from '@/components/manual-companion';
import {databaseConfigured} from '@/lib/db';
import {getPublishedResource} from '@/lib/kb/resources';
import {reviewedManualPages,manualSlug} from '@/lib/manual-companion/content';
import {companionPublication} from '@/lib/manual-companion/publication';
export const dynamic='force-dynamic';
export const metadata={title:'Practice Companion',description:'Plain-language CBSM job aids, related training and tools for reviewing a service or policy question.'};
export default async function Page({searchParams}:{searchParams:Promise<{section?:string;page?:string}>}){
 const query=await searchParams;
 let publication:ReturnType<typeof companionPublication>|undefined=[];
 if(databaseConfigured()){
  try{const rows=await Promise.all(reviewedManualPages.map(p=>getPublishedResource(manualSlug(p))));publication=companionPublication(rows.filter((r):r is NonNullable<typeof r>=>Boolean(r)));}catch{publication=[];}
 }else if(process.env.NODE_ENV==='development'){publication=undefined;}
 return <div className="shell"><nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> › <Link href="/practice">Practice</Link> › Practice Companion</nav>
 <ManualCompanion initialSection={query.section} initialPage={query.page} publication={publication}/><AnalysisWorkLinks context="policy" /></div>;
}
