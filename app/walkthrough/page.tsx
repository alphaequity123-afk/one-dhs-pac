import Link from "next/link";
import { notFound } from "next/navigation";
import { ProgramWalkthrough } from "@/components/program-walkthrough";
import { unitId } from "@/lib/unit";
import "./walkthrough.css";

export const metadata = { title: "A tour of One DSD", description: "What each part of One DSD People, Access and Culture offers and one tool to try in it, in ten short chapters." };

/** The tour is One DSD's for now (owner, 2026-12-07); One DHS gets its own edition later. It is a page to read: the
 * video was retired on 2026-12-20 (docs/RETIRED-AVATAR-VIDEOS.md). */
export default function WalkthroughPage() {
  if (unitId() !== "dsd") notFound();
  return <div className="shell walkthrough-page">
    <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> › A tour of One DSD</nav>
    <header><h1>A tour of One DSD</h1>
      <p className="lead">A tour of One DSD People, Access and Culture, in ten short chapters.</p>
      <p>Each chapter introduces one part of the site and a tool to try in it. Read it through, or go to the chapter you need.</p></header>
    <ProgramWalkthrough />
  </div>;
}
