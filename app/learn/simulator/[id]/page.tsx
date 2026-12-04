import Link from "next/link";
import { notFound } from "next/navigation";
import { CultureSimulator } from "@/components/culture-simulator";
import { SCENARIOS, scenario } from "@/lib/simulator/scenarios";
import "../simulator.css";

export function generateStaticParams() { return SCENARIOS.map(s => ({ id: s.id })); }

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const s = scenario((await params).id);
  return { title: s ? `${s.simulation.title} — Culture Simulator` : "Culture Simulator" };
}

export default async function ScenarioPage({ params }: { params: Promise<{ id: string }> }) {
  const s = scenario((await params).id);
  if (!s) notFound();
  return <div className="shell">
    <nav className="crumbs" aria-label="Breadcrumb"><Link href="/learn">Learn</Link> › <Link href="/learn/simulator">Culture Simulator</Link> › {s.simulation.title}</nav>
    <p className="eyebrow">Culture Simulator · {s.setting}</p>
    <h1>{s.simulation.title}</h1>
    <p className="meta">About {s.minutes} minutes · {s.skills.join(" · ")}</p>
    <CultureSimulator s={s} />
  </div>;
}
