import {guidance} from "../ask/guidance-data";
import staffLinks from "../../data/search/staff-links.json" with { type: "json" };
/** The same link resolver is used by citations, Search and direct resource URLs. */
export function operationsHref(slug:string) {
  if(slug.startsWith("agency-practice-"))return guidance.find(g=>"agency-practice-"+g[0]===slug)?.[2];
  if(/^agency-dsd-course-mcd-[a-z0-9-]+$/.test(slug))return "/disability-courses/index.html?course="+slug.slice("agency-dsd-course-".length);
  if(/^staff-guide-media-[0-9a-f]{18}$/.test(slug))return "/library/asset/"+slug;
  const service=/^agency-mnchoices-(request|assessment|plan|provider|delivery|completion|interviews|compare)$/.exec(slug);
  if(service)return "/work/equity-data?source=mnchoices-assessment-tracking-and-review&topic="+service[1]+"#"+(["compare","completion","interviews"].includes(service[1])?service[1]:"stage");
  const ltss=/^agency-ltss-(people|outcomes)-(clay|hennepin|olmsted|ramsey|st-louis)(?:-([1-3]))?$/.exec(slug);
  if(ltss)return "/work/equity-data?source="+(ltss[1]==="people"?"ltss-demographic-dashboard":"ltss-performance-dashboard-by-lead-agency")+"&topic="+ltss[2]+(ltss[3]?"&group="+ltss[3]:"")+"#comparison";
  const section=/^agency-aging-topic-([a-z-]+)$/.exec(slug);
  if(section)return "/work/equity-data?source=comprehensive-aging-survey&topic="+section[1]+"#cas-"+section[1];
  const page=/^agency-aging-page-([1-9]|[1-6][0-9]|7[01])$/.exec(slug);
  if(page)return "/comprehensive-aging-survey-2026.pdf#page="+page[1];
  if(/^agency-metric-[a-z0-9-]+$/.test(slug))return "/work/equity-data?source="+slug.slice("agency-metric-".length)+"#"+slug;
  const office=/^agency-entry-([a-z0-9-]+)$/.exec(slug);
  if(office)return "/dsd-operations?item="+office[1]+"#office";
  const dir=/^agency-(role|moved)-(\d+)$/.exec(slug);
  if(dir)return "/dsd-operations?"+(dir[1]==="role"?"post":"moved")+"="+dir[2]+"#office";
  const field=/^program-work-([a-z0-9-]+)--(\d+)$/.exec(slug);
  if(field)return "/dsd-operations?program="+field[1]+"&focus="+field[2]+"#program-work";
  if(/^decision-use-[a-z0-9-]+$/.test(slug))return "/program/model?decision="+slug.slice(13)+"#decision-use";
  if(slug.startsWith("staff-guide-") && Object.hasOwn(staffLinks,slug))return (staffLinks as Record<string,string>)[slug];
  if(/^pathway-[a-z0-9-]+$/.test(slug))return "/dsd-operations?program="+slug.slice(8)+"#program";
  const match=/^mn-(work|index|plan|page)-([a-z0-9-]+)$/.exec(slug);
  if(!match) return;
  const [,kind,id]=match;
  if(kind==="work") return "/dsd-operations?work="+id+"#work";
  if(kind==="index") return "/dsd-operations?entry="+id+"#reference";
  if(kind==="page" && /^\d+$/.test(id) && Number(id)<148) return "/olmstead?read="+id+"#source";
  if(kind==="plan") return id==="overview"?"/olmstead":"/olmstead?case="+id+"#decision";
}
