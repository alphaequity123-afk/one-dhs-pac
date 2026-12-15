import { PageBand } from "@/components/page-band";
import { AREAS } from "@/lib/workforce/areas";
import { agencyDirectory } from "@/lib/essentials/content";
import { unitId } from "@/lib/unit";
import { redirect } from "next/navigation";

export const metadata = { title: "Across DHS" };

export default function AcrossDhs(){
 if(unitId() !== "dsd") redirect("/areas");
 const sections = [
  ["Administrations and divisions", AREAS.filter(area=>area.kind!=="office")],
  ["Agency offices", AREAS.filter(area=>area.kind==="office")]
 ] as const;
 return <div className="shell">
  <PageBand title="Across DHS" lead="Find the people and programs whose work connects with yours." image="/images/home/people-access-culture-hero.webp" />
  <p className="reading">Choose an area to see its resources in <a href={agencyDirectory}>One DHS</a>. If you’re preparing a decision that involves more than one team, first agree on who will explain the next step to the person waiting for an answer.</p>
  {sections.map(([title,items])=><section key={title}>
   <h2>{title}</h2><ul className="list">{items.map(area=><li key={area.id}>
     <a href={agencyDirectory+"/"+area.id}><strong>{area.title}</strong></a>
     <p>{area.about}</p>
   </li>)}</ul>
  </section>)}
  <section className="pd-feature"><h2>When responsibility changes hands</h2>
   <p>A family has called two offices and received different instructions. Before you refer them again, confirm what each office can do, which question still needs an answer and who will call back.</p>
   <div className="pd-inline"><a href="/decisions/handoff">Plan the follow-up</a><a href="/work">Find resources for your role</a></div>
  </section>
 </div>
}