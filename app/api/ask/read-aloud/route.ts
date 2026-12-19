import type { NextRequest } from "next/server";
import { currentUnit } from "@/lib/unit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const voiceHost = "https://dsd.peopleaccessculture.com";
const recent = new Map<string,number[]>();

// Validate the browser on the review's own origin. Make a separate, bounded
// service request to One DSD, sending only the selected voice and answer.
export async function POST(request: NextRequest) {
  const host = (request.headers.get("x-forwarded-host") || request.headers.get("host"))?.split(",")[0].trim();
  if (process.env.COMBINED_REVIEW !== "1" || currentUnit().id !== "dsd" || !host ||
      "https://" + host === voiceHost || request.headers.get("origin") !== "https://" + host ||
      (request.headers.has("sec-fetch-site") && request.headers.get("sec-fetch-site") !== "same-origin")) {
    return new Response(null,{status:403});
  }
  const size = Number(request.headers.get("content-length"));
  if (!request.headers.get("content-type")?.startsWith("application/json") || !size || size > 16000) return new Response(null,{status:413});
  const body = await request.json().catch(()=>null);
  if (body?.voice !== "john" || typeof body.text !== "string" || !body.text.trim() || body.text.length>10000) return new Response(null,{status:400});
  const key = request.headers.get("x-forwarded-for")?.split(",")[0] || "local";
  const now = Date.now();
  const times = (recent.get(key)||[]).filter(t => now-t<60000);
  if (times.length>=20) return new Response(null,{status:429});
  recent.set(key,[...times,now]);
  if(recent.size>5000)recent.delete(recent.keys().next().value??"");
  try {
    const r=await fetch(voiceHost+"/api/ask/read-aloud",{
      method:"POST",headers:{"Content-Type":"application/json",Origin:voiceHost,Accept:"application/x-ndjson"},
      body:JSON.stringify({text:body.text,voice:"john"}),credentials:"omit",cache:"no-store",redirect:"error",signal:request.signal
    });
    if(!r.ok||!r.body||!r.headers.get("content-type")?.includes("application/x-ndjson"))return new Response(null,{status:r.status===429?429:502});
    return new Response(r.body,{headers:{"Content-Type":"application/x-ndjson","Cache-Control":"no-store","X-Content-Type-Options":"nosniff","X-Accel-Buffering":"no"}});
  } catch {return new Response(null,{status:503});}
}
