import { currentOwner } from "@/lib/auth";
import { databaseConfigured } from "@/lib/db";
import { publishedCommunities } from "@/lib/communities/briefs";
import { readInsideUpdates } from "@/lib/inside-updates";
import { LEARNING_PATHS } from "@/lib/learning/paths";
import { unitId } from "@/lib/unit";
import { views } from "@/lib/essentials/content";
import { render } from "@/lib/essentials/render";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ view: string }> },
) {
  const { view: slug } = await context.params;
  const view = views.find((key) => key === slug);
  if (process.env.PAC_ESSENTIALS === "off" || !view || unitId() !== "dsd")
    return new Response("Not found", { status: 404 });
  const [inside, owner, communities] = await Promise.all([
    view === "inside" ? readInsideUpdates() : undefined,
    currentOwner().catch(() => undefined),
    publishedCommunities(),
  ]);
  return new Response(
    render(view, {
      available: inside?.available ?? databaseConfigured(),
      owner: Boolean(owner),
      updates: inside?.updates,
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
