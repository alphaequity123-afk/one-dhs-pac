import { readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

export type CatalogRow = { legacy_href: string | null; slug: string; status: string; parent_slug: string | null };

/** Addresses of the original application that a catalog record can stand for. */
export const LEGACY_PATH = /^\/(courses|c|ci|library|resources|learn\/readings)\//;

export function referencePageFiles(dir: URL | string): string[] {
  const base = typeof dir === "string" ? dir : fileURLToPath(dir);
  return readdirSync(base).flatMap(name => {
    const full = join(base, name);
    if (statSync(full).isDirectory()) return referencePageFiles(full);
    return name.endsWith(".json") && name !== "legacy-links.json" ? [full] : [];
  });
}

function collect(value: unknown, into: Set<string>) {
  if (Array.isArray(value)) { for (const item of value) collect(item, into); return; }
  if (!value || typeof value !== "object") return;
  const href = (value as { href?: unknown }).href;
  if (typeof href === "string") into.add(href);
  // data/reference-pages/learn/collaboration-courses.json lists courses by their original course id.
  const course = value as { id?: unknown; focus?: unknown; level?: unknown };
  if (typeof course.id === "string" && typeof course.focus === "string" && typeof course.level === "string") into.add(`/courses/${course.id}`);
  for (const child of Object.values(value)) collect(child, into);
}

export function legacyPaths(docs: unknown[]): string[] {
  const hrefs = new Set<string>();
  collect(docs, hrefs);
  return [...new Set([...hrefs].map(href => href.split(/[?#]/)[0]).filter(path => LEGACY_PATH.test(path)))].sort();
}

export function legacyLinkMap(docs: unknown[], rows: CatalogRow[]): Record<string, string> {
  const published = new Map<string, CatalogRow[]>();
  for (const row of rows) {
    if (row.status !== "published" || !row.legacy_href) continue;
    published.set(row.legacy_href, [...(published.get(row.legacy_href) ?? []), row]);
  }
  const map: Record<string, string> = {};
  for (const path of legacyPaths(docs)) {
    const canonical = path.startsWith("/c/") ? `/courses/${path.slice(3)}` : path;
    let matches = published.get(canonical) ?? [];
    if (matches.length > 1) { const top = matches.filter(row => !row.parent_slug); if (top.length === 1) matches = top; }
    if (matches.length === 1) map[path] = matches[0].slug;
  }
  return map;
}
