import { notFound } from "next/navigation";
import { ReferencePage } from "@/components/reference/reference-page";
import { referenceMetadata, type ReferenceDoc } from "@/lib/reference-pages/types";
import p_employeeAccommodation from "@/data/reference-pages/support/directory/employee-accommodation.json";
import p_workplaceConcern from "@/data/reference-pages/support/directory/workplace-concern.json";
import p_serviceCivilRights from "@/data/reference-pages/support/directory/service-civil-rights.json";
import p_publicAccessibility from "@/data/reference-pages/support/directory/public-accessibility.json";
import p_languageBlocks from "@/data/reference-pages/support/directory/language-blocks.json";
import p_tribalRelations from "@/data/reference-pages/support/directory/tribal-relations.json";
import p_contracting from "@/data/reference-pages/support/directory/contracting.json";
import p_agencyOffices from "@/data/reference-pages/support/directory/agency-offices.json";
import p_recruitment from "@/data/reference-pages/support/directory/recruitment.json";

/** Moved from the original application (docs/ONE-CODEBASE-PLAN.md, steps 6 and 7); wording in data/reference-pages/support/directory/. Built ahead of time. */
const PAGES: Record<string, ReferenceDoc> = {
  "employee-accommodation": p_employeeAccommodation as ReferenceDoc,
  "workplace-concern": p_workplaceConcern as ReferenceDoc,
  "service-civil-rights": p_serviceCivilRights as ReferenceDoc,
  "public-accessibility": p_publicAccessibility as ReferenceDoc,
  "language-blocks": p_languageBlocks as ReferenceDoc,
  "tribal-relations": p_tribalRelations as ReferenceDoc,
  "contracting": p_contracting as ReferenceDoc,
  "agency-offices": p_agencyOffices as ReferenceDoc,
  "recruitment": p_recruitment as ReferenceDoc,
};

export const dynamicParams = false;
export function generateStaticParams() {
  return Object.keys(PAGES).map(id => ({ id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const doc = PAGES[(await params).id];
  return doc ? referenceMetadata(doc) : {};
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const id = (await params).id;
  const doc = Object.hasOwn(PAGES, id) ? PAGES[id] : undefined;
  if (!doc) notFound();
  return <ReferencePage doc={doc} path={`/support/directory/${id}`} />;
}
