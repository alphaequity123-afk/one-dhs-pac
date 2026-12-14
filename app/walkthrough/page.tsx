import Link from "next/link";
import { notFound } from "next/navigation";
import { ProgramWalkthrough } from "@/components/program-walkthrough";
import { unitId } from "@/lib/unit";
import "./walkthrough.css";

export const metadata = {
  title: "Take the tour",
  description: "Explore One DSD with Gary Banks and Kelly. See how everyday decisions connect to the six ADSA equity goals and choose a tool to try.",
};

export default function WalkthroughPage() {
  if (unitId() !== "dsd") notFound();
  return <div className="shell walkthrough-page">
    <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> / Take the tour</nav>
    <header>
      <h1>Take the tour</h1>
      <p className="lead">Join Gary Banks and Kelly as they review a letter, plan a team discussion and examine a contract. See how each decision connects to the six equity goals of the Aging and Disability Services Administration (ADSA).</p>
    </header>
    <ProgramWalkthrough />
  </div>;
}
