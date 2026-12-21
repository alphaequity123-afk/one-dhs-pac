import type { Metadata } from "next";
import { WaysInPageView } from "@/components/ways-in-page";
import { CONTRACTS_AND_GRANTS as PAGE } from "@/lib/program/ways-in";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: PAGE.title, description: PAGE.lead };

/** Contracts and grants: a front door gathering existing resources (blueprint move 4, December 21, 2026). */
export default function ContractsAndGrants() {
  return <WaysInPageView page={PAGE} />;
}
