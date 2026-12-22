import { databaseConfigured } from "@/lib/db";
import { servedName, servedPage } from "@/lib/slides/server/served";
import { versionFile } from "@/lib/slides/server/packages";
import { shownBySlug } from "@/lib/slides/server/store";
import { unitId } from "@/lib/unit";

/**
 * A slide course the owner published and chose to show on One DSD (docs/SLIDE-BUILDER.md): the learner player with
 * the shown version. One DSD only, and unlisted: no menu or search entry leads here. On One DHS, for a course that is
 * not shown, or once the owner stops showing it, the address answers "not found". Progress is kept in the learner's
 * own browser, as in the web copy.
 */
export const dynamic = "force-dynamic";

const SLUG = /^[a-z0-9-]{3,60}$/;
const notFound = () => new Response("Not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  if (unitId() !== "dsd" || !databaseConfigured()) return notFound();
  const { slug } = await params;
  if (!SLUG.test(slug)) return notFound();
  const shown = await shownBySlug(slug);
  const file = shown ? versionFile(shown.document) : null;
  if (!file) return notFound();
  const page = await servedPage(file.course, item => `/learn/course/${slug}/media/${servedName(item)}`);
  return new Response(page.html, { headers: { ...page.headers, "Cache-Control": "no-cache" } });
}
