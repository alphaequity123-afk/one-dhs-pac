import "server-only";
import { createHash } from "node:crypto";
import { sql } from "@/lib/db";

export type Depth = "brief" | "working" | "full";
export const DEPTHS: Array<{ id: Depth; label: string; hint: string }> = [
  { id: "brief", label: "Brief", hint: "The point and what to do" },
  { id: "working", label: "Working", hint: "Steps, conditions and examples" },
  { id: "full", label: "Full", hint: "The complete text and sources" },
];
export const DEPTH_COOKIE = "reading-depth";

export function parseDepth(value: string | undefined | null): Depth | undefined {
  return value === "brief" || value === "working" || value === "full" ? value : undefined;
}

export const readingSha = (row: { title: string; summary: string; body: string }) => createHash("sha256").update(JSON.stringify([row.title, row.summary, row.body])).digest("hex");

/** The shorter versions of a reading, when they were written for its current wording. */
export async function readingDepths(resource: { slug: string; title: string; summary: string; body: string }): Promise<{ brief: string; working: string } | undefined> {
  try {
    const [row] = await sql()<Array<{ source_sha256: string; brief: string; working: string }>>`select source_sha256, brief, working from resource_depths where slug = ${resource.slug}`;
    return row && row.source_sha256 === readingSha(resource) ? { brief: row.brief, working: row.working } : undefined;
  } catch (error) {
    // The reading still opens at Full if the shorter versions cannot be read.
    console.error("reading depths unavailable", error instanceof Error ? error.message : error);
    return undefined;
  }
}

/** Briefs for a list of readings, so a course can show what each lesson is for. */
export async function briefsFor(slugs: string[]): Promise<Map<string, string>> {
  if (!slugs.length) return new Map();
  try {
    const rows = await sql()<Array<{ slug: string; brief: string }>>`select slug, brief from resource_depths where slug = any(${slugs})`;
    return new Map(rows.map(row => [row.slug, row.brief]));
  } catch { return new Map(); }
}
