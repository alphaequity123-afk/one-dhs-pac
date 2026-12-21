import Link from "next/link";
import { notFound } from "next/navigation";
import { ProgramWalkthrough } from "@/components/program-walkthrough";
import { unitId } from "@/lib/unit";
import "./walkthrough.css";

export const metadata = {
  title: "Take the One DSD tour",
  description: "Join Gary Banks and Kelly for a short tour of One DSD. Find learning, prepare for a community conversation, connect with colleagues or explore a work question.",
};

export default function WalkthroughPage() {
  if (unitId() !== "dsd") notFound();
  return <div className="shell walkthrough-page">
    <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> / Take the tour</nav>
    <header>
      <h1>Take the One DSD tour</h1>
      <p className="lead">Pull up a chair with Gary Banks and Kelly. One DSD is an optional resource for everyone in the Disability Services Division. Start wherever you like.</p>
    </header>
    <ProgramWalkthrough />
  </div>;
}
