import "server-only";
import { currentUnit } from "@/lib/unit";
import type { ResourceDocument } from "./model";

/** The division program's laid-out brief, printed under this site's own name and published page. */
export function rebrandedBrief(laid: ResourceDocument, pageUrl: string): ResourceDocument {
  const unit = currentUnit();
  const area = laid.kicker?.includes("·") ? laid.kicker.split("·").slice(1).join("·").trim() : "";
  return {
    ...laid,
    kicker: area ? `${unit.name} · ${area}` : unit.name,
    footer: unit.name,
    meta: [...(laid.meta ?? []).filter(entry => !/^https?:/i.test(entry.value.trim())), { label: "Page", value: pageUrl }],
    attribution: `${unit.name}. Copy made from the published page: ${pageUrl}`,
  };
}

/**
 * A community brief is written and laid out in the division program, with its headings, lists and
 * sources. The copy takes that laid-out document and prints it here under this site's own name, so the
 * download matches the community page section by section. Null when the program cannot be reached;
 * the copy is then made from this site's own text.
 */
export async function communityBriefFromProgram(legacyHref: string | null, pageUrl: string): Promise<ResourceDocument | null> {
  const zone = process.env.DHS_DSD_ZONE_ORIGIN;
  const id = /^\/minnesota-communities\/([a-z0-9-]+)$/.exec(legacyHref ?? "")?.[1];
  if (!zone || !id) return null;
  try {
    const unit = currentUnit();
    const url = new URL(`/api/downloads/brief/${encodeURIComponent(id)}`, zone);
    url.searchParams.set("format", "json");
    url.searchParams.set("view", unit.id === "dsd" ? "one_dsd" : "one_dhs");
    const reply = await fetch(url, { signal: AbortSignal.timeout(20000), cache: "no-store" });
    if (!reply.ok || !(reply.headers.get("content-type") ?? "").includes("json")) return null;
    const laid = (await reply.json()) as ResourceDocument;
    if (!laid?.title || !Array.isArray(laid.sections) || laid.sections.length === 0) return null;
    return rebrandedBrief(laid, pageUrl);
  } catch (error) {
    console.error("download_brief_program_failed", error instanceof Error ? error.message.slice(0, 300) : String(error).slice(0, 300));
    return null;
  }
}

