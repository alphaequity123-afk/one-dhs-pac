import { currentUnit } from "@/lib/unit";
import cases from "@/components/brief-cases.json";
import { notFound, redirect } from "next/navigation";
import ResourcePage, { generateMetadata as resourceMetadata } from "@/app/r/[slug]/page";
import { communityId } from "@/lib/communities/briefs";
import { communityResourceSlug } from "@/lib/communities/brief-address";

export const dynamic = "force-dynamic";

/**
 * A community brief at its original address, moved from the original One DSD app on 2026-12-07. The brief is the
 * published resource community-<id>, shown as /r/community-<id> shows it, on both sites. The original app's
 * separate parts (history, numbers, organizations and so on) are not split out here; /<id>/<part> opens this page.
 */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const id = communityId((await params).id);
  if (!id) return { title: "Minnesota Communities" };
  const metadata = await resourceMetadata({ params: Promise.resolve({ slug: communityResourceSlug(id) }) });
  return { ...metadata, title: typeof metadata.title === "string" ? `${metadata.title} (Minnesota Communities)` : "Minnesota Communities" };
}

export default async function CommunityBriefPage({ params }: { params: Promise<{ id: string }> }) {
  const id = communityId((await params).id);
  if (!id) notFound();
  if (currentUnit().id === "dsd" && Object.hasOwn(cases, id)) redirect("/learn/equity-toolkit#brief/" + id);
  return ResourcePage({ params: Promise.resolve({ slug: communityResourceSlug(id) }) });
}
