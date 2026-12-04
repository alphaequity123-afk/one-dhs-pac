import type { Metadata } from "next";
import { currentUnit } from "@/lib/unit";
import { PageBand } from "@/components/page-band";
import { approachesImpactHtml } from "@/lib/content/approaches-impact";
import "./approaches-impact.css";
export const metadata: Metadata = { title: "Approaches to equity and their impact" };
export default function ApproachesAndImpactPage() {
 const unit = currentUnit();
 return <><div className="shell"><PageBand title="Approaches to equity and their impact" lead="Each approach has its own focus and its own strengths. Nothing here is ranked." image="/images/approaches-impact/top-1.webp"><p>People come to equity work with different ideas about what causes unfair results and how to change them. Most of those ideas go unspoken. This page explains what each of the fourteen approaches focuses on, what to watch for, and how they connect in One DSD and One DHS.</p><p>Read the approaches that fit your work and notice where they connect. Most work draws on more than one.</p></PageBand></div><div className="aei"><div className="layout" dangerouslySetInnerHTML={{ __html: unit.id === "dhs" ? approachesImpactHtml.dhs : approachesImpactHtml.dsd }} /></div></>;
}
