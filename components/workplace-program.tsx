import Link from "next/link";
import { WORKPLACE_FEATURES } from "@/lib/workplace/evidence";
const views: Record<string,{title:string;introduction:string;links:Array<[string,string]>}> = {
  gatherings:{title:"Gathering ideas",introduction:"Choose a question or reflection colleagues can explore together.",links:[["Explore a practice together or on your own","/one-dsd/workplace/explore"],["Reflect on everyday assumptions","/one-dsd/workplace/water-we-swim-in"]]},
  mentoring:{title:"Mentoring and peer learning",introduction:"Use a shared work question as a starting point for learning with a colleague. Agree what would be useful, respect the choice to participate, and keep personal or case details out of shared notes.",links:[["Explore practical work questions","/one-dsd/workplace/project-practice"],["Find related learning","/library?q=mentoring"]]},
  materials:{title:"Resources for a conversation",introduction:"These resources can support a conversation, a private reflection or preparation for an agreed next step. Choose what fits; there is no required sequence or submission.",links:[["Prepare a listening conversation and follow-through","/r/dsd-workplace-listening"],["Explore workplace resources","/one-dsd/workplace"],["Try a project practice tool","/one-dsd/workplace/project-practice"]]}
};
export const amplifyViews = Object.keys(views);
export function WorkplaceProgram({program,view}:{program:"amplify"|"team";view?:string}) {
 const feature=WORKPLACE_FEATURES[program==="amplify"?0:1];const selected=view?views[view]:undefined;
 return <div className="shell workplace-page"><nav aria-label="Breadcrumb"><Link href="/one-dsd/workplace">One DSD Workplace</Link> / {selected ? <><Link href="/one-dsd/amplify">Amplify Equity</Link> / {selected.title}</> : feature.title}</nav>
 <header><p className="meta">Disability Services Division</p><h1>{selected?`${feature.title}: ${selected.title}`:feature.title}</h1><p className="reading">{selected?.introduction||feature.summary}</p></header>
 <section><h2>Purpose and scope</h2><p>{feature.detail}</p><p>Current invitations, membership and meeting arrangements are not published on this page. Confirm those details through the responsible DSD team. These resources do not establish an agency-wide program or require anyone to participate.</p></section>
 {selected ? <section><h2>Choose a useful resource</h2><ul>{selected.links.map(([title,href])=><li key={href}><Link href={href}>{title}</Link></li>)}</ul></section> : program==='amplify' ? <section><h2>Ways to explore</h2><ul>{Object.entries(views).map(([id,item])=><li key={id}><Link href={`/one-dsd/amplify/${id}`}>{item.title}</Link></li>)}</ul></section> : <section><h2>Resources to support the work</h2><p><Link href="/one-dsd/workplace">Explore workplace learning</Link> · <Link href="/one-dsd/amplify">Explore Amplify Equity</Link> · <Link href="/r/dsd-workplace-listening">Prepare for staff listening and follow-through</Link></p></section>}
 <p><Link href={`/r/${feature.slug}`}>Read or download the program overview</Link> · <Link href="/one-dsd/workplace">Return to Workplace</Link></p></div>;
}
