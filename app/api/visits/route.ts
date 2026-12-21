import { NextResponse, type NextRequest } from "next/server";
import { countedTarget } from "@/lib/quality/tallies";
import { recordVisit } from "@/lib/quality/visit-buffer";
import { currentUnit } from "@/lib/unit";

/**
 * Counts one page visit toward that page's monthly total (owner decision, 2026-12-21). The request carries only the
 * page address. Nothing about the person is read beyond what is needed to refuse floods, and nothing about them is kept.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const recent = new Map<string, number[]>();
function allowed(request: NextRequest) {
  const who = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown", now = Date.now();
  const times = (recent.get(who) ?? []).filter(at => now - at < 10 * 60_000);
  if (times.length >= 120) return false;
  times.push(now); recent.set(who, times); if (recent.size > 5000) recent.clear();
  return true;
}
function sameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin) return request.headers.get("sec-fetch-site") === "same-origin";
  try { return new URL(origin).host === (request.headers.get("x-forwarded-host") ?? request.headers.get("host")); } catch { return false; }
}

export async function POST(request: NextRequest) {
  if (!sameOrigin(request) || !allowed(request)) return new NextResponse(null, { status: 204 });
  const body = await request.json().catch(() => null) as { target?: unknown } | null;
  const target = countedTarget(body?.target);
  if (target) recordVisit(currentUnit().id as "dsd" | "dhs", target);
  return new NextResponse(null, { status: 204, headers: { "cache-control": "no-store" } });
}
