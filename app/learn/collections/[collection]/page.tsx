import { focusedCollection, reviewedCollection } from "@/lib/reference-pages/focused";
import { unitId } from "@/lib/unit";
import { notFound } from "next/navigation";
import { ReferencePage } from "@/components/reference/reference-page";
import { referenceMetadata, type ReferenceDoc } from "@/lib/reference-pages/types";
import p_startHere from "@/data/reference-pages/learn/collections/start-here.json";
import p_raceBiasRespect from "@/data/reference-pages/learn/collections/race-bias-respect.json";
import p_disabilityAccess from "@/data/reference-pages/learn/collections/disability-access.json";
import p_servicesChoiceSystem from "@/data/reference-pages/learn/collections/services-choice-system.json";
import p_cultureLanguage from "@/data/reference-pages/learn/collections/culture-language.json";
import p_minnesotaCommunities from "@/data/reference-pages/learn/collections/minnesota-communities.json";
import p_workingTogether from "@/data/reference-pages/learn/collections/working-together.json";
import p_policyDataDecisions from "@/data/reference-pages/learn/collections/policy-data-decisions.json";

/** Moved from the original application (docs/ONE-CODEBASE-PLAN.md, steps 6 and 7); wording in data/reference-pages/learn/collections/. Built ahead of time. */
const PAGES: Record<string, ReferenceDoc> = {
  "start-here": p_startHere as ReferenceDoc,
  "race-bias-respect": p_raceBiasRespect as ReferenceDoc,
  "disability-access": p_disabilityAccess as ReferenceDoc,
  "services-choice-system": p_servicesChoiceSystem as ReferenceDoc,
  "culture-language": p_cultureLanguage as ReferenceDoc,
  "minnesota-communities": p_minnesotaCommunities as ReferenceDoc,
  "working-together": p_workingTogether as ReferenceDoc,
  "policy-data-decisions": p_policyDataDecisions as ReferenceDoc,
};

export const dynamicParams = false;
export function generateStaticParams() {
  return Object.keys(PAGES).map(collection => ({ collection }));
}

export async function generateMetadata({ params }: { params: Promise<{ collection: string }> }) {
  const doc = PAGES[(await params).collection];
  return doc ? referenceMetadata(doc) : {};
}

export default async function Page({ params }: { params: Promise<{ collection: string }> }) {
  const id = (await params).collection;
  const doc = Object.hasOwn(PAGES, id) ? PAGES[id] : undefined;
  if (!doc) notFound();
  return <ReferencePage doc={unitId() === "dsd" ? reviewedCollection(focusedCollection(doc,id)) : doc} path={`/learn/collections/${id}`} />;
}
