import Image from "next/image";
import Link from "next/link";
import { AskForm } from "@/components/ask-form";
import { DecisionLinks } from "@/components/decision-links";
import { currentUnit } from "@/lib/unit";
import { DsdHome } from "./dsd-home";
import { MyPlaces, StartPractice } from "@/components/flow-places";
export const dynamic = "force-dynamic";
export default function HomePage() {
  const unit = currentUnit();
  if (unit.id === "dsd") return <DsdHome />;
  return <div className="decision-home shell">
    <MyPlaces unit="dhs" />
    <section className="decision-intro"><div>
      <h1>What are you working on?</h1>
      <p>You might be drafting a notice or planning a meeting with community partners. Bring a question, or choose a task below to think it through.</p>
    </div><Image src="/images/home/people-access-culture-hero-team.webp" width={720} height={480} alt="Colleagues gathered around a conference table." sizes="(max-width: 640px) 80px, 40vw" priority /></section>
    <StartPractice />
    <section className="decision-ask" aria-labelledby="home-ask"><h2 id="home-ask">Ask about your work</h2><AskForm compact workspace /></section>
    <DecisionLinks />
    <section className="decision-secondary"><h2>More ways to get started</h2><ul>
      <li><Link href="/work">Learning for your role</Link></li><li><Link href="/library">Browse the full library</Link></li>
      <li><Link href="/areas">Across DHS</Link></li>
      <li><Link href="/calendar">{unit.calendar}</Link></li></ul></section>
  </div>;
}
