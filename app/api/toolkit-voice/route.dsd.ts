import type { NextRequest } from "next/server";
import { currentUnit } from "@/lib/unit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

// Same One DSD deployment boundary as the approved reader. Keep the browser on
// the local origin. Only the Kelly request travels to One DSD's voice host.
// No cookies, visitor identity, form state or other incoming headers cross hosts.
const voiceHost = "https://dsd.peopleaccessculture.com";
const recent = new Map<string, number[]>();
function admitted(key: string) {
  const now = Date.now();
  const within = (recent.get(key) || []).filter(t => now - t < 60000);
  if (within.length >= 40) return false;
  recent.set(key, [...within, now]);
  if (recent.size > 5000) recent.delete(recent.keys().next().value ?? "");
  return true;
}
export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  const host = (req.headers.get("x-forwarded-host") || req.headers.get("host"))?.split(",")[0].trim();
  if (currentUnit().id !== "dsd" || !host || origin !== "https://" + host ||
      (req.headers.has("sec-fetch-site") && req.headers.get("sec-fetch-site") !== "same-origin")) {
    return new Response(null, {status:403});
  }
  if (!req.headers.get("content-type")?.startsWith("application/json") ||
      Number(req.headers.get("content-length")) > 5000) return new Response(null, {status:413});
  if (!admitted(req.headers.get("x-forwarded-for")?.split(",")[0] || "local")) return new Response(null, {status:429});
  const body = await req.json().catch(() => null);
  if (body?.voice !== "kelly" || typeof body.text !== "string" || !body.text.trim() || body.text.length > 600) return new Response(null, {status:400});
  try {
    const upstream = await fetch(voiceHost + "/api/ask/speak", {
      method: "POST", headers: {"Content-Type":"application/json", "Origin":voiceHost, "Accept":"text/event-stream"},
      body: JSON.stringify({voice:"kelly",text:body.text}), credentials:"omit",
      redirect:"error", cache:"no-store", signal:req.signal,
    });
    if (!upstream.ok || !upstream.body || !upstream.headers.get("content-type")?.includes("text/event-stream")) {
      return new Response(null,{status:upstream.status === 429 ? 429 : 502});
    }
    return new Response(upstream.body, {headers:{"Content-Type":"text/event-stream","Cache-Control":"no-store","X-Content-Type-Options":"nosniff","X-Accel-Buffering":"no"}});
  } catch { return new Response(null,{status:503}); }
}
