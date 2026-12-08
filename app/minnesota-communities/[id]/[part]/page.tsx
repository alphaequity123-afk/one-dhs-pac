import { notFound, redirect } from "next/navigation";
import { communityId } from "@/lib/communities/briefs";

/** The original app split a community page into parts; here the brief is one page, so a part opens the brief. */
export default async function CommunityPartPage({ params }: { params: Promise<{ id: string; part: string }> }) {
  const { id, part } = await params;
  if (!communityId(id) || !/^[a-z-]{1,40}$/.test(part)) notFound();
  redirect(`/minnesota-communities/${id}`);
}
