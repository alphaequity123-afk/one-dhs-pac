import { NextResponse } from "next/server";
import { z } from "zod";
import { databaseConfigured } from "@/lib/db";
import { MODELS, aiConfigured, respond } from "@/lib/ask/openai";
import { currentUnit } from "@/lib/unit";
import { parseFamily } from "@/lib/workforce/family";
import { JOB_FAMILIES } from "@/lib/workforce/matrix";
import { SKILLS, generateSituation, type Model } from "@/lib/culture-navigation/generate";
import { generationSources } from "@/lib/culture-navigation/sources";
import { admit, generationEnabled } from "@/lib/culture-navigation/limit";
import { readBoundedBody } from "@/lib/culture-navigation/request-body";
import { isCloudOrigin } from "@/lib/culture-navigation/cors";

/**
 * Writes one new practice situation on request (owner, 2026-12-04). Guarded like Ask (the library and the model
 * must both be available), with its own tighter limits because one request makes several model calls.
 * The request carries fixed choices only. Nothing about the person or the situation is stored.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const Body = z.object({
  layer: z.enum(["staff", "supervisors", "management"]),
  family: z.string().max(60).optional(),
  theme: z.enum(["people", "team", "community", "organization"]).optional(),
  skill: z.enum(SKILLS.map(s => s.id) as [string, ...string[]]).optional(),
  brief: z.string().regex(/^[a-z0-9][a-z0-9-]{0,199}$/).optional(),
}).strict();

const headers = { "cache-control": "private, no-store, max-age=0" };
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers });
const UNAVAILABLE = "New practice situations are not available right now. The situations already listed are ready to use.";

function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (isCloudOrigin(origin, currentUnit().id)) return true;
  if (!origin) return request.headers.get("sec-fetch-site") === "same-origin";
  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "").split(",")[0].trim();
  try { return new URL(origin).host === host; } catch { return false; }
}

// A preview smoke request can opt into one paid draft and one verifier. Reject oversized
// prompts before sending them. UTF-8 byte length conservatively bounds byte-level tokens.
function modelsForRequest(limited: boolean) {
  let remaining = 2;
  return (name: string): Model => async args => {
    if (limited) {
      const bytes = Buffer.byteLength(args.instructions) + Buffer.byteLength(args.input);
      if (!remaining || bytes > 60_000) throw new Error("Preview request allowance reached.");
      remaining--;
    }
    return respond({ ...args, model: name });
  };
}

function addCors(response: Response, origin: string | null): Response {
  if (isCloudOrigin(origin, currentUnit().id)) {
    response.headers.set("Access-Control-Allow-Origin", origin!);
    response.headers.append("Vary", "Origin");
  }
  return response;
}
export function OPTIONS(request: Request): Response {
  const origin=request.headers.get("origin");
  const method=request.headers.get("access-control-request-method");
  const requested=(request.headers.get("access-control-request-headers") ?? "").split(",").map(x=>x.trim().toLowerCase()).filter(Boolean);
  if (!isCloudOrigin(origin,currentUnit().id) || method !== "POST" || requested.some(x=>x!=="content-type")) return new Response(null,{status:403});
  const response=new Response(null,{status:204,headers:{"Access-Control-Allow-Methods":"POST", "Access-Control-Allow-Headers":"content-type", "Cache-Control":"no-store", "Vary":"Origin, Access-Control-Request-Method, Access-Control-Request-Headers"}});
  return addCors(response,origin);
}
export async function POST(request: Request) { return addCors(await generate(request),request.headers.get("origin")); }
async function generate(request: Request) {
  if (!sameOrigin(request)) return json({ error: "Create a practice situation from the Culture Navigator page." }, 403);
  if (!generationEnabled() || !databaseConfigured() || !aiConfigured()) return json({ available: false, error: UNAVAILABLE }, 503);
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > 2048) return json({ error: "Choose a focus from the list and try again." }, 413);
  let raw: unknown; let bodyText: string;
  try { const body = await readBoundedBody(request, 2048); if (body === null) return json({ error: "Choose a focus from the list and try again." }, 413); bodyText = body; raw = JSON.parse(bodyText); } catch { return json({ error: "Choose a focus from the list and try again." }, 400); }
  const parsed = Body.safeParse(raw);
  if (!parsed.success) return json({ error: "Choose a focus from the list and try again." }, 400);

  const admission = admit(request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "unknown");
  if (!admission.ok) {
    return admission.reason === "daily"
      ? json({ available: false, error: UNAVAILABLE }, 503)
      : json({ error: admission.reason === "busy" ? "Other situations are being written right now. Please try again in a moment." : "Several situations were created in a short time. Please wait a few minutes, or use one of the situations already listed." }, 429);
  }
  try {
    const family = parseFamily(parsed.data.family);
    const unit = currentUnit().id;
    const generateRequest = { layer: parsed.data.layer, unit, theme: parsed.data.theme, skill: parsed.data.skill as (typeof SKILLS)[number]["id"] | undefined, workArea: JOB_FAMILIES.find(f => f.id === family)?.title, briefHref: parsed.data.brief ? `/r/${parsed.data.brief}` : undefined };
    const sources = await generationSources(generateRequest, family);
    const singleAttempt = request.headers.get("x-navigator-one-attempt") === "1";
    const model = modelsForRequest(singleAttempt);
    const result = await generateSituation(generateRequest, {
      sources, singleAttempt, model: model(process.env.CULTURE_NAVIGATOR_MODEL || MODELS.answer()), verifier: model(process.env.CULTURE_NAVIGATOR_VERIFIER_MODEL || MODELS.answer()),
      // Counts and check names only: never the scene, the choices or anything about the person.
      log: event => console.info(`culture-navigator ${JSON.stringify(event)}`),
    });
    if (result.ok) return json({ situation: result.situation, score: result.score });
    return json({ fallback: result.fallback, message: "A new situation could not be prepared to the standard this page keeps. The closest situation already listed is ready instead." });
  } catch (error) {
    console.error("culture navigator generation failed", error instanceof Error ? error.message : error);
    return json({ error: "A new situation could not be created. Please try again, or use one of the situations already listed." }, 502);
  } finally { admission.release(); }
}
