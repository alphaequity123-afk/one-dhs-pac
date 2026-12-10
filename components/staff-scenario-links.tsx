import Image from "next/image";
import Link from "next/link";
import { staffScenarios } from "@/lib/staff-scenarios";

export function StaffScenarioLinks() {
  return <section className="combined-scenarios" aria-labelledby="staff-scenarios-title">
    <h2 id="staff-scenarios-title">Try a staff scenario</h2>
    <ul>{staffScenarios.map(item => <li key={item.slug}>
      <Link href={"/staff-scenarios/" + item.slug}>
        <Image src={item.image} width={360} height={240} sizes="(max-width: 700px) 90vw, 35vw" alt="" />
        <span><strong>{item.title}</strong><small>{item.task.output}</small></span>
      </Link>
    </li>)}</ul>
  </section>;
}
