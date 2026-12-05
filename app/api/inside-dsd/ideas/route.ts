import { databaseConfigured, sql } from "@/lib/db";
import { allowFeedback } from "@/lib/quality/feedback-limit";

export async function POST(request: Request) {
  const host=(request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "").split(",")[0].trim();
  try { if (!request.headers.get("origin") || new URL(request.headers.get("origin")!).host !== host) return Response.json({error:"Please submit from this site."},{status:403}); }
  catch { return Response.json({error:"Please submit from this site."},{status:403}); }
  if (!databaseConfigured()) return Response.json({error:"Sharing is temporarily unavailable. Please try again later."},{status:503});
  const address=request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "unknown";
  if (!allowFeedback(address)) return Response.json({error:"Please wait before trying again."},{status:429});
  const reader=request.body?.getReader(); if (!reader) return Response.json({error:"Please enter an idea."},{status:400});
  let raw="", size=0; const decoder=new TextDecoder();
  try { while(true) { const part=await reader.read(); if(part.done) break; size+=part.value.byteLength; if(size>14000) { await reader.cancel(); return Response.json({error:"Your idea is too long."},{status:413}); } raw+=decoder.decode(part.value,{stream:true}); } raw+=decoder.decode(); }
  catch { return Response.json({error:"Your idea could not be read."},{status:400}); } finally { reader.releaseLock(); }
  let data:unknown; try { data=JSON.parse(raw); } catch { return Response.json({error:"Please enter an idea."},{status:400}); }
  if(!data || typeof data!=="object" || Array.isArray(data)) return Response.json({error:"Please enter an idea."},{status:400});
  const fields=data as Record<string,unknown>;
  if(Object.keys(fields).some(k=>k!=="idea") || typeof fields.idea!=="string") return Response.json({error:"Please enter an idea."},{status:400});
  const idea=fields.idea.trim();
  if(idea.length<10 || idea.length>3000) return Response.json({error:"Please enter an idea between 10 and 3,000 characters."},{status:400});
  try { await sql()`insert into inside_dsd_ideas (idea) values (${idea})`; }
  catch { return Response.json({error:"Your idea could not be saved. Please try again later."},{status:503}); }
  return Response.json({saved:true},{headers:{"Cache-Control":"no-store"}});
}
