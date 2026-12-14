import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { liveSetup, runLiveTool } from "@/lib/ask/live-setup";
import { familyFromCookieHeader, parseFamily } from "@/lib/workforce/family";
import { areaFromCookieHeader } from "@/lib/workforce/areas";

/**
 * Internal to the spoken-Ask relay (live-relay.cjs), which runs in the same container and sends a secret
 * created at start-up. Anything else gets a plain 404. Nothing said in a conversation is stored.
 */
export const dynamic = "force-dynamic";

function allowed(request: Request): boolean {
  const expected = process.env.LIVE_RELAY_SECRET;
  const given = request.headers.get("x-live-relay");
  if (!expected || !given || expected.length !== given.length) return false;
  return timingSafeEqual(Buffer.from(expected), Buffer.from(given));
}

export async function POST(request: Request) {
  if (!allowed(request)) return new NextResponse(null, { status: 404 });
  const body = await request.json().catch(() => null) as { op?: string; family?: string; program?: string; cookie?: string; project?: string; search?: boolean; mode?: string; name?: string; args?: unknown; screen?: { path?: string; title?: string; focus?: string; text?: string } | null } | null;
  const context = { family: typeof body?.family === "string" ? parseFamily(body.family) : familyFromCookieHeader(body?.cookie ?? null), program: typeof body?.program === "string" ? body.program.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 100) : "", area: areaFromCookieHeader(body?.cookie ?? null) };
  if (body?.op === "setup" && typeof body.project === "string" && /^[a-z][a-z0-9-]{4,62}$/.test(body.project)) {
    return NextResponse.json(liveSetup(context, body.project, body.search !== false, body.screen ?? null, body.mode === "hold" ? "hold" : "hands-free"));
  }
  if (body?.op === "tool" && typeof body.name === "string") {
    try { return NextResponse.json(await runLiveTool(body.name, body.args, context)); }
    catch (error) {
      console.error("live lookup failed", error instanceof Error ? error.message : error);
      return NextResponse.json({ response: { error: "The library could not be searched just now. Answer from general guidance and say so." }, links: [] });
    }
  }
  return NextResponse.json({ error: "Unknown request." }, { status: 400 });
}
