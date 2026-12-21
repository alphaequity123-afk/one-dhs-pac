import { notFound } from "next/navigation";
import { ReferencePage } from "@/components/reference/reference-page";
import { referenceMetadata, type ReferenceDoc } from "@/lib/reference-pages/types";
import p_accessAndCommunication from "@/data/reference-pages/learn/paths/access-and-communication.json";
import p_perspectivesAndCulture from "@/data/reference-pages/learn/paths/perspectives-and-culture.json";
import p_workplaceCulture from "@/data/reference-pages/learn/paths/workplace-culture.json";
import p_decisionsAndSystems from "@/data/reference-pages/learn/paths/decisions-and-systems.json";
import p_learningAndLeadership from "@/data/reference-pages/learn/paths/learning-and-leadership.json";

/** Moved from the original application (docs/ONE-CODEBASE-PLAN.md, steps 6 and 7); wording in data/reference-pages/learn/paths/. Built ahead of time. */
const PAGES: Record<string, ReferenceDoc> = {
  "access-and-communication": p_accessAndCommunication as ReferenceDoc,
  "perspectives-and-culture": p_perspectivesAndCulture as ReferenceDoc,
  "workplace-culture": p_workplaceCulture as ReferenceDoc,
  "decisions-and-systems": p_decisionsAndSystems as ReferenceDoc,
  "learning-and-leadership": p_learningAndLeadership as ReferenceDoc,
};

export const dynamicParams = false;
export function generateStaticParams() {
  return Object.keys(PAGES).map(journeyId => ({ journeyId }));
}

export async function generateMetadata({ params }: { params: Promise<{ journeyId: string }> }) {
  const doc = PAGES[(await params).journeyId];
  return doc ? referenceMetadata(doc) : {};
}

export default async function Page({ params }: { params: Promise<{ journeyId: string }> }) {
  const id = (await params).journeyId;
  const doc = Object.hasOwn(PAGES, id) ? PAGES[id] : undefined;
  if (!doc) notFound();
  return <ReferencePage doc={doc} path={`/learn/paths/${id}`} />;
}
