import "server-only";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { withoutSourceDates } from "@/lib/source-dates";

export type ReadingVersion = { text: string; words: number };
export type ReadingVersions = { brief: ReadingVersion; working?: ReadingVersion; words: number };

/**
 * The shorter versions of a reading, made from its own sentences (scripts/depth/build.ts). They are used only while
 * the stored copy was built from exactly the text the page shows; after any edit the page shows the full reading.
 */
export function readingVersions(slug: string, body: string): ReadingVersions | null {
  if (!/^[a-z0-9-]+$/.test(slug)) return null;
  try {
    const stored = JSON.parse(readFileSync(join(process.cwd(), "data", "depth", `${slug}.json`), "utf8"));
    if (stored.sha256 !== createHash("sha256").update(body).digest("hex") || !stored.brief?.text) return null;
    const shown = (version?: ReadingVersion) => version && { ...version, text: withoutSourceDates(version.text) };
    return { brief: shown(stored.brief)!, working: shown(stored.working), words: stored.words };
  } catch {
    return null;
  }
}
