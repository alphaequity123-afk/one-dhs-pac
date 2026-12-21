import type { Metadata } from "next";
import { WaysInPageView } from "@/components/ways-in-page";
import { HIRING_AND_BELONGING as PAGE } from "@/lib/program/ways-in";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: PAGE.title, description: PAGE.lead };

/** Hiring, welcome and belonging: a front door gathering existing resources (blueprint move 4, December 21, 2026). */
export default function HiringAndBelonging() {
  return <WaysInPageView page={PAGE} />;
}
