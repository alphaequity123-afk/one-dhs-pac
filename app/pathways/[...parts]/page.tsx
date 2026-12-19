import {notFound} from "next/navigation";
import {unitId} from "@/lib/unit";
import {steps,tasks,type Step} from "@/lib/guided/catalog";
import {Browse} from "@/components/guided/browse";
import {Workspace} from "@/components/guided/workspace";
import "@/components/guided/guided.css";

type Props={params:Promise<{parts:string[]}>;searchParams:Promise<{role?:string;goal?:string}>};
const sections:Record<string,string>={learn:"Learn",plan:"Plan",act:"Act",practice:"Practice",goals:"ADSA goals",leadership:"Leadership"};
export async function generateMetadata({params}:Props){
  const {parts:[id,step]}=await params;
  return {title: Object.hasOwn(tasks,id)&&Object.hasOwn(steps,step)?steps[step as Step]+" · "+tasks[id].title:Object.hasOwn(sections,id)?sections[id]:"One DSD"};
}
export default async function PathwayPage({params,searchParams}:Props){
  if(unitId()!=="dsd")notFound();
  const {parts}=await params;
  const [id,step]=parts;
  const q=await searchParams;
  const leader=q.role==="leader"||id==="leadership";
  if(parts.length===1 && Object.hasOwn(sections,id))
    return <Browse area={id} leader={leader} initialGoal={typeof q.goal==="string"&&/^[1-6]$/.test(q.goal)?Number(q.goal):0}/>;
  if(parts.length!==2||!Object.hasOwn(tasks,id)||!Object.hasOwn(steps,step))notFound();
  return <Workspace key={id} id={id} initialStep={step as Step} initialLeader={leader}/>;
}
