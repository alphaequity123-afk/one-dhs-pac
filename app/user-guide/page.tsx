import Link from "next/link";
import { currentUnit } from "@/lib/unit";
import { GuideDemonstrations } from "@/components/guide-demonstrations";
import "./guide.css";

export function generateMetadata() { return { title: `How to use ${currentUnit().short}` }; }

export default function UserGuide() {
  const unit = currentUnit();
  return <div className="shell user-guide article-layout">
    <p className="crumbs"><Link href="/">{unit.short}</Link></p>
    <h1>How to use {unit.short}</h1>
    <p>Start with the work in front of you. {unit.name} brings learning, practical guidance and supporting sources together {unit.id === "dsd" ? "for the division and its work across the agency" : "across the agency"}.</p>
    <p><a href="#demonstrations-title">Watch a short step-by-step demonstration</a>, or use the guidance below to choose where to begin.</p>
    <h2>Find a useful starting point</h2>
    <p>Choose a task on the home page, search the <Link href="/library">Library</Link>, or describe your question in <Link href="/ask">Ask</Link>. Follow the linked sources to examine the evidence and the requirements that apply to your decision.</p>
    <h2>Explore through your work</h2>
    <p><Link href="/work">Your work</Link> organizes resources by job family and competency. Choose a job family to see relevant pathways and resources first. You can still explore material for every role. <Link href="/areas">Across DHS</Link> connects administrations and divisions to resources that concern their work.</p>
    <h2>Learn and practice</h2>
    <p><Link href="/learn">Learn</Link> offers courses and guided pathways connected to roles, tasks and topics. Follow a suggested sequence or choose an individual course that addresses your needs. The Cultural Humility and Psychological Safety trainings include an all-staff version and situations for different job families, so you can examine how the same principles apply in different responsibilities.</p>
    <h2>Explore the DSD example</h2>
    <p>The <Link href="/areas/dsd">Disability Services Division</Link> sits within Aging and Disability Services. Its program provides a developed example that leaders in other areas can examine and adapt to their own responsibilities.</p>
        <h2>Follow the guided practice tracks</h2>
    <p>When you want a clear path rather than a catalog, open <Link href="/practice-tracks">Guided practice tracks</Link>. Start at whichever of the four voluntary levels fits your work today—from noticing everyday assumptions and practicing 12 Minnesota intercultural scenarios to redesigning routines and stewarding culture with equity committees and teams. Use <Link href="/work-packets">Work packets</Link> to leave with an editable Word or text draft, and use the Human Consultation Handoff when a situation calls for live human judgment.</p>
<GuideDemonstrations />
  </div>;
}
