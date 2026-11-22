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
    <p><Link href="/work">Your work</Link> organizes resources by job family and competency. Choose a job family to see relevant pathways and resources first. You can still explore material for every role. <Link href="/start">Begin with equity</Link> introduces shared values and everyday practices.</p>
    <h2>Learn and practice</h2>
    <p><Link href="/learn">Learn</Link> offers courses and guided pathways connected to roles, tasks and topics. Follow a suggested sequence or choose an individual course that addresses your needs. The Cultural Humility and Psychological Safety trainings include an all-staff version and situations for different job families, so you can examine how the same principles apply in different responsibilities.</p>
    <h2>Use a real disability-services task</h2><p>Open <Link href="/practice/disability">Disability services in practice</Link> for examples about employment supports, Connect 700, hiring, orientation, service design, data, contracts and leadership. Choose an approach, read the feedback and draft a next step. Copy your notes before leaving; the practice page does not save them.</p><p>Follow each guide’s sources to distinguish requirements, policy analysis and suggested practice. Original publications and recorded lessons retain their own wording; the DSD application is identified separately.</p>
    <GuideDemonstrations />
  </div>;
}
