import "server-only";
import { leadershipStyles, styleHref } from "./leadership/styles";
import { styleCourseHref } from "./leadership/styles/equity";
import { databaseConfigured, sql } from "@/lib/db";
import { legacyDestination, legacyPlan, movedHref, type LegacyPlan, type LegacyRecord } from "./legacy-addresses";

/**
 * Answers an old address of the original application (lib/legacy-addresses.ts) with a redirect into this application.
 * The record is looked up in the database on each request, so a record the owner unpublishes or restores in Manage is
 * followed at once, as on every other page. If the database cannot be asked, the reader still lands on Learn or the
 * Library with the note, never on an error.
 *
 * The redirect is temporary (307) and relative, so browsers do not keep it and it works behind every host name the
 * services answer to. Rolling the step back is putting its line back in lib/dsd-zone.ts and removing these routes.
 */
export async function legacyRedirect(request: Request): Promise<Response> {
  const url = new URL(request.url);
  let pathname = url.pathname;
  try { pathname = decodeURIComponent(pathname); } catch { /* A malformed escape stays as sent; it matches no record. */ }
  const style = leadershipStyles.find(item => styleCourseHref(item.slug) === pathname.replace(/\/$/, ""));
  if (style) return redirectTo(styleHref(style.slug));
  const plan = legacyPlan(pathname, url.searchParams) ?? { kind: "fixed", href: movedHref(/^\/(courses|c|ci|share\/courses)(\/|$)/.test(pathname) ? "course" : "resource") } satisfies LegacyPlan;
  return redirectTo(plan.kind === "fixed" ? plan.href : legacyDestination(plan, await publishedRecords(plan.candidates)));
}

/** Published records (with a published parent, for a part) that carry any of these old addresses. */
async function publishedRecords(candidates: string[]): Promise<LegacyRecord[]> {
  if (!databaseConfigured() || !candidates.length) return [];
  try {
    const db = sql();
    return await db<LegacyRecord[]>`
      select r.slug, r.kind, r.legacy_href, parent.slug as parent_slug from resources r
      left join resources parent on parent.id = r.parent_id
      where r.legacy_href = any(${candidates}::text[])
        and r.status = 'published' and (r.parent_id is null or parent.status = 'published')`;
  } catch (error) {
    console.error("legacy address: records could not be read", error instanceof Error ? error.message : error);
    return [];
  }
}

function redirectTo(href: string): Response {
  return new Response(null, { status: 307, headers: { location: href, "cache-control": "no-store" } });
}
