import { notFound } from "next/navigation";
import { AdsaSeries } from "@/components/adsa-series";
import { unitId } from "@/lib/unit";
import "./series.css";

export const metadata = {
  title: "The six ADSA equity goals in practice",
  description: "Explore the six Aging and Disability Services Administration equity goals through seven videos, questions and companion resources for One DSD staff and managers.",
};

export default function AdsaGoalsPage() {
  if (unitId() !== "dsd") notFound();
  return <div className="shell adsa-page">
    <nav className="crumbs" aria-label="Breadcrumb">
      <a href="/">Home</a> / <a href="/learn">Learn</a> / Aging and Disability Services Administration (ADSA)
    </nav>
    <header>
      <h1>The six ADSA equity goals in practice</h1>
      <p>One DSD is an optional resource for everyone in the Disability Services Division. This series focuses on the six goals of the Aging and Disability Services Administration (ADSA). Choose a video or go straight to the tools you need.</p>
      <p>DHS requires equity analysis for work covered by its <a href="https://mn.gov/dhs/assets/equity-policy_tcm1053-646921.pdf">Equity Policy</a>. These examples do not complete that review.</p>
    </header>
    <nav aria-label="Use the series" className="adsa-shortcuts">
      <a className="adsa-primary" href="#resources">Companion resources <span aria-hidden="true">↓</span></a>
      <a href="#films">Choose a video</a>
      <a href="/pathways/goals">Work through a decision by goal</a>
      <a href="/walkthrough">Take the One DSD tour</a>
    </nav>
    <AdsaSeries />
  </div>;
}
