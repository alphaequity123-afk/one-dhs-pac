import type { Metadata } from "next";
import { currentUnit } from "@/lib/unit";
import { approachesImpactHtml } from "@/lib/content/approaches-impact";
import "./approaches-impact.css";

export const metadata: Metadata = { title: "Approaches to equity and their impact" };

export default function ApproachesAndImpactPage() {
  const unit = currentUnit();
  return <div className="aei"><div className="layout" dangerouslySetInnerHTML={{ __html: unit.id === "dhs" ? approachesImpactHtml.dhs : approachesImpactHtml.dsd }} /></div>;
}
