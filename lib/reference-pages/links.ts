import legacyLinks from "@/data/reference-pages/legacy-links.json";

/**
 * The 2027 page for an address the original application used, where the catalog holds exactly one published
 * record for it (lib/kb/source-link-paths.ts). Built by scripts/reference-pages/build-legacy-links.ts from
 * data/kb/resources.jsonl; tests/reference-pages.test.ts checks it against the catalog. Any other address is kept:
 * it is either a page of this application or one the original application still supplies.
 */
const LEGACY: Readonly<Record<string, string>> = legacyLinks;

export function isExternal(href: string): boolean {
  return /^(https?:|mailto:|tel:)/i.test(href);
}

export function referenceHref(href: string): string {
  if (isExternal(href) || href.startsWith("#")) return href;
  const cut = href.search(/[?#]/);
  const path = cut === -1 ? href : href.slice(0, cut);
  const slug = LEGACY[path];
  if (!slug) return href;
  const hash = href.includes("#") ? href.slice(href.indexOf("#")) : "";
  return `/r/${encodeURIComponent(slug)}${hash === "#job-aid" ? "" : hash}`;
}
