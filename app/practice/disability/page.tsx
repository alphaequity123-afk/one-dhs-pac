import Link from "next/link";
import { DsdPracticeLinks } from "@/components/dsd-practice-links";
import { sources } from "@/lib/dsd-practice/sources";
import "./practice.css";
export const metadata = { title: "Disability services in practice" };
export default function PracticeIndex() {
  return <div className="shell dsd-practice"><p className="crumbs"><Link href="/">Home</Link> › Practice</p><h1>Real decisions. Disability-informed practice.</h1><p className="reading">Prepare for the work of the Disability Services Division: supporting choice, improving access, hiring and developing colleagues, and making policy and resource decisions that affect people with disabilities.</p><p>Start with the task you have. Each guide includes an illustrative scenario, feedback and a draft you can prepare. Examples are learning exercises, not records of actual cases or new agency requirements.</p><DsdPracticeLinks /><section id="sources"><h2>Sources behind the practice</h2><p>Public resources checked November 21, 2026. Follow the linked authority for current procedures. A resource’s inclusion does not imply a partnership or endorsement.</p><ul className="list">{Object.entries(sources).map(([id,s]) => <li key={id}><h3><a href={s.url}>{s.title}</a></h3><p className="meta">{s.type}</p><p>{s.use}</p></li>)}</ul></section></div>;
}
