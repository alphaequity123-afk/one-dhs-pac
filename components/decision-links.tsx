"use client";
import { useWorkLens } from "./work-lens";
import Link from "next/link";
import { decisions } from "@/lib/staff-decisions";
export function DecisionLinks() {
  const { lens } = useWorkLens();
  const first = ({ "data-research": "interpret-pattern", supervisors: "handoff", "eligibility-public": "explain-choice", "enterprise-services": "revise-guidance" } as Record<string, string>)[lens.family];
  const ordered = [...decisions].sort((a, b) => Number(b.id === first) - Number(a.id === first));
  return <section className="decision-choices" aria-labelledby="decision-choices-title">
    <h2 id="decision-choices-title">Work through a task</h2><ul>{ordered.map(d => <li key={d.id}><Link href={"/decisions/" + d.id}><strong>{d.title}</strong><span>{d.output}</span></Link></li>)}</ul>
  </section>;
}