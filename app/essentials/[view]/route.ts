import { currentOwner } from "@/lib/auth";
import { databaseConfigured, sql } from "@/lib/db";
import { publishedCommunities } from "@/lib/communities/briefs";
import type { InsideUpdate } from "@/lib/inside-dsd";
import { LEARNING_PATHS } from "@/lib/learning/paths";
import { unitId } from "@/lib/unit";
import { views as dsdViews } from "@/lib/essentials/content";
import { render as dsdRender } from "@/lib/essentials/render";
import { views as dhsViews } from "@/lib/essentials/dhs/content";
import { render as dhsRender } from "@/lib/essentials/dhs/render";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ view: string }> },
) {
  const { view: slug } = await context.params;
  // One codebase, two units: One DHS serves its own compact pages (lib/essentials/dhs); One DSD keeps its renderer.
  const dhs = unitId() === "dhs";
  const views: readonly string[] = dhs ? dhsViews : dsdViews;
  const view = views.find((key) => key === slug);
  if (process.env.PAC_ESSENTIALS === "off" || !view)
    return new Response("Not found", { status: 404 });
  let updates: InsideUpdate[] = [];
  if (view === "inside" && databaseConfigured()) {
    try {
      updates = await sql()<
        InsideUpdate[]
      >`select id,title,summary from inside_dsd_updates order by published_at desc limit 20`;
    } catch {
      /* Preserve access to the rest of Inside DSD during a database outage. */
    }
  }
  const [owner, communities] = await Promise.all([
    currentOwner().catch(() => undefined),
    publishedCommunities(),
  ]);
  return new Response(
    (dhs ? dhsRender : dsdRender)(view as never, {
      available: databaseConfigured() && process.env.COMBINED_REVIEW !== "1",
      owner: Boolean(owner),
      updates,
      communities,
      pathways: LEARNING_PATHS,
    }),
    {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy":
          "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'self'; form-action 'self'",
      },
    },
  );
}
