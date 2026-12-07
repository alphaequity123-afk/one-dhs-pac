import Link from "next/link";
import { notFound } from "next/navigation";
import { ProgramWalkthrough } from "@/components/program-walkthrough";
import { unitId } from "@/lib/unit";
import "./walkthrough.css";

export const metadata = { title: "Program walkthrough", description: "A four-minute guided tour of One DSD People, Access and Culture, in ten short chapters." };

/** The program walkthrough is One DSD's for now (owner, 2026-12-07); One DHS gets its own edition later. */
export default function WalkthroughPage() {
  if (unitId() !== "dsd") notFound();
  return <div className="shell walkthrough-page">
    <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> / Program walkthrough</nav>
    <header><h1>Program walkthrough</h1>
      <p className="lead">A four-minute tour of One DSD People, Access and Culture, in ten short chapters.</p>
      <p>Gary Banks introduces each part of the site and one tool to try in it. Watch it all, jump to the chapter you need, or read it below.</p></header>
    <ProgramWalkthrough />
  </div>;
}
