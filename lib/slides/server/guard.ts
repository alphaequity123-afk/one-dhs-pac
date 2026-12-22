import "server-only";
import { notFound, redirect } from "next/navigation";
import { currentOwner } from "@/lib/auth";
import { unitId } from "@/lib/unit";

/**
 * The Slide builder belongs to One DSD and to the owner alone (docs/SLIDE-BUILDER.md). Every page and route handler
 * under /manage/slide-builder checks both, first.
 */

/** For pages: One DHS answers "not found"; a visitor who is not signed in goes to the owner sign-in. */
export async function ownerPage(): Promise<string> {
  if (unitId() !== "dsd") notFound();
  const owner = await currentOwner();
  if (!owner) redirect("/manage/login");
  return owner;
}

/** Every answer of the Slide builder's handlers: never kept by a browser or a cache, never listed by a search engine. */
export const NO_STORE = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" } as const;

/**
 * For route handlers: a response to send at once (404 on One DHS, 401 when not signed in, both with no body), or null
 * when the request may go on.
 */
export async function ownerRequest(): Promise<Response | null> {
  if (unitId() !== "dsd") return new Response(null, { status: 404, headers: NO_STORE });
  if (!(await currentOwner())) return new Response(null, { status: 401, headers: NO_STORE });
  return null;
}

/** A JSON answer that is never kept by a browser or a cache. */
export const answer = (body: unknown, status = 200) => Response.json(body, { status, headers: NO_STORE });
