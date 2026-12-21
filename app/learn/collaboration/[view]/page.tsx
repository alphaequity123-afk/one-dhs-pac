import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CollaborationPage } from "@/components/reference/collaboration-page";
import { collaborationViews, parseCollaborationView } from "@/lib/learning/collaboration";

export const metadata: Metadata = { title: "Teams and Cross-Collaboration" };

/** Each choice of focus and level on /learn/collaboration, built ahead of time; next.config.ts sends the original query addresses here. */
export function generateStaticParams() {
  return collaborationViews().map(view => ({ view }));
}

export default async function Page({ params }: { params: Promise<{ view: string }> }) {
  const filters = parseCollaborationView((await params).view);
  if (!filters) notFound();
  return <CollaborationPage filters={filters} />;
}
