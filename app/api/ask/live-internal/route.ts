import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { liveSetup, runLiveTool } from "@/lib/ask/live-setup";
import { familyFromCookieHeader } from "@/lib/workforce/family";
import { areaFromCookieHeader } from "@/lib/workforce/areas";
import { logFailure } from "@/lib/ask/log-safe";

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
  const body = await request.json().catch(() => null) as { op?: string; cookie?: string; project?: string; search?: boolean; mode?: string; name?: string; args?: unknown; screen?: { path?: string; title?: string; focus?: string; text?: string } | null } | null;
  const context = { family: familyFromCookieHeader(body?.cookie ?? null), area: areaFromCookieHeader(body?.cookie ?? null) };
  if (body?.op === "setup" && typeof body.project === "string" && /^[a-z][a-z0-9-]{4,62}$/.test(body.project)) {
    return NextResponse.json(liveSetup(context, body.project, body.search !== false, body.screen ?? null, body.mode === "hold" ? "hold" : "hands-free"));
  }
  if (body?.op === "tool" && typeof body.name === "string") {
    try { return NextResponse.json(await runLiveTool(body.name, body.args, context)); }
    catch (error) {
      // The lookup's words come from the conversation, so they are withheld from the log line too.
      logFailure("ask_live_lookup_failed", error, ...(body.args && typeof body.args === "object" ? Object.values(body.args as Record<string, unknown>).filter((v): v is string => typeof v === "string") : []));
      return NextResponse.json({ response: { error: "The library could not be searched just now. Answer from general guidance and say so." }, links: [] });
    }
  }
  return NextResponse.json({ error: "Unknown request." }, { status: 400 });
}
