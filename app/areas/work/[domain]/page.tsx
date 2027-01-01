import { notFound,redirect } from "next/navigation";
const route:Record<string,string>={accessibility_language_access:"/access-and-support",community_engagement_co_design:"/community-outreach",culture_trust_repair:"/one-dsd/workplace",data_research_quality_measurement:"/learn/equity-toolkit/goals",leadership_systems_change:"/learn/leadership",policy_program_service_design:"/learn/equity-toolkit",workforce_equity:"/learn/hiring-and-belonging"};
export default async function WorkDomain({params,searchParams}:{params:Promise<{domain:string}>,searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const {domain}=await params;if(!Object.hasOwn(route,domain))notFound();const query=new URLSearchParams();
 for(const [k,value] of Object.entries(await searchParams))if(value)for(const v of Array.isArray(value)?value:[value])query.append(k,v);
 redirect(route[domain]+(query.size?"?"+query:""));
}
