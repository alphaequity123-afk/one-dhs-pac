/**
 * Pure helpers for the nightly live health check (scripts/live-health/check.ts): reading links out of a page,
 * deciding what kind of file an address is and whether the content type it answered with fits, percentiles,
 * and the Markdown summary. No network and no file access here, so all of it is covered by tests/live-health.test.ts.
 */

export type AssetKind = "image" | "audio" | "video" | "captions" | "document";

const EXTENSIONS: Record<string, AssetKind> = {
  png: "image", jpg: "image", jpeg: "image", webp: "image", gif: "image", avif: "image", svg: "image", ico: "image",
  mp3: "audio", m4a: "audio", wav: "audio", ogg: "audio", aac: "audio",
  mp4: "video", webm: "video", mov: "video",
  vtt: "captions", srt: "captions",
  pdf: "document", docx: "document", xlsx: "document", pptx: "document", doc: "document", xls: "document", ppt: "document",
};

/** The file types a page links to that the check opens as files rather than pages. */
export const ASSET_PATTERN = /\.(png|jpe?g|webp|gif|avif|svg|ico|mp3|m4a|wav|ogg|aac|mp4|webm|mov|vtt|srt|pdf|docx?|xlsx?|pptx?)$/i;
/** Files a page links to that this check leaves alone (scripts, styles, data and fonts are covered by the build). */
const OTHER_FILE = /\.(css|js|mjs|map|json|txt|xml|webmanifest|woff2?|ttf|zip|csv)$/i;

export function assetKind(path: string): AssetKind | null {
  const pathname = path.split(/[?#]/)[0];
  if (pathname === "/_next/image") return "image";
  const match = ASSET_PATTERN.exec(pathname);
  return match ? EXTENSIONS[match[1].toLowerCase()] ?? null : null;
}

const OFFICE: Record<string, string> = {
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  doc: "application/msword", xls: "application/vnd.ms-excel", ppt: "application/vnd.ms-powerpoint",
};

/** Whether a file answered with a content type a browser will play or open as that kind of file. */
export function contentTypeFits(path: string, contentType: string | null): boolean {
  const type = (contentType ?? "").split(";")[0].trim().toLowerCase();
  if (!type) return false;
  const kind = assetKind(path);
  const ext = (/\.([a-z0-9]+)$/i.exec(path.split(/[?#]/)[0])?.[1] ?? "").toLowerCase();
  switch (kind) {
    case "image": return type.startsWith("image/");
    case "audio": return type.startsWith("audio/") || (ext === "ogg" && type === "application/ogg");
    // A .webm file may hold sound only; both are playable.
    case "video": return type.startsWith("video/") || (ext === "webm" && type === "audio/webm");
    case "captions": return ext === "vtt" ? type === "text/vtt" : type.startsWith("text/") || type === "application/x-subrip";
    case "document": return ext === "pdf" ? type === "application/pdf" : type === OFFICE[ext];
    default: return true;
  }
}

const decode = (value: string) => value.replace(/&amp;/g, "&").replace(/&#x2F;/gi, "/").replace(/&#47;/g, "/").trim();

/**
 * Same-site addresses a page links to, split into pages to visit and files to check. Relative addresses resolve
 * against the page they appear on. Fragments are dropped. Links to other sites are left out.
 */
export function extractLinks(html: string, pageUrl: string): { pages: string[]; assets: string[] } {
  const origin = new URL(pageUrl).origin;
  const pages = new Set<string>(), assets = new Set<string>();
  const add = (raw: string, fromSrc: boolean) => {
    const value = decode(raw);
    if (!value || /^(?:#|mailto:|tel:|javascript:|data:|blob:)/i.test(value)) return;
    let url: URL;
    try { url = new URL(value, pageUrl); } catch { return; }
    if (url.origin !== origin) return;
    url.hash = "";
    const key = url.pathname + url.search;
    if (url.pathname.startsWith("/_next/static/")) return;
    if (assetKind(key)) { assets.add(key); return; }
    if (OTHER_FILE.test(url.pathname) || fromSrc) return;
    pages.add(key);
  };
  // Stylesheets, icons and preloads are build files; only links a person follows count as pages.
  const withoutHead = html.replace(/<link\b[^>]*>/gi, tag => (/\brel="[^"]*\b(?:icon|apple-touch-icon)\b/i.test(tag) ? tag.replace(/\bhref=/i, "src=") : ""));
  for (const m of withoutHead.matchAll(/\s(href|src|poster)\s*=\s*"([^"]*)"/gi)) add(m[2], m[1].toLowerCase() !== "href");
  for (const m of withoutHead.matchAll(/\s(?:srcset|imagesrcset)\s*=\s*"([^"]*)"/gi)) {
    for (const candidate of m[1].split(/,\s+/)) { const first = candidate.trim().split(/\s+/)[0]; if (first) add(first, true); }
  }
  return { pages: [...pages], assets: [...assets] };
}

/** The value below which the given share of the values fall (nearest rank). */
export function percentile(values: number[], share: number): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.min(sorted.length, Math.max(1, Math.ceil(share * sorted.length)));
  return sorted[rank - 1];
}

/** Follows a list of redirect hops and says whether they returned to an address already visited. */
export function redirectLoop(hops: string[]): boolean {
  return new Set(hops).size !== hops.length;
}

export type Finding = { section: Section; target: string; detail: string };
export type Section = "Index" | "Crawl" | "Files" | "Browser" | "Speed" | "Ask" | "Second address";
export const SECTIONS: Section[] = ["Index", "Crawl", "Files", "Browser", "Speed", "Ask", "Second address"];

export type Report = {
  site: string;
  base: string;
  unit: string;
  build: string;
  startedAt: string;
  finishedAt: string;
  /** Per section: how many things were checked, or null when the section did not run. */
  checked: Partial<Record<Section, number>>;
  notes: Partial<Record<Section, string>>;
  failures: Finding[];
  warnings: Finding[];
};

/** A short Markdown summary for the job summary and the issue. */
export function renderSummary(report: Report, options: { runUrl?: string; maxLines?: number } = {}): string {
  const max = options.maxLines ?? 15;
  const ok = report.failures.length === 0;
  const lines = [
    `## ${ok ? "✅" : "❌"} Live health check: ${report.site}`,
    "",
    `${ok ? "Every check passed" : `${report.failures.length} problem${report.failures.length === 1 ? "" : "s"} found`}. ${report.unit === "dhs" ? "One DHS" : "One DSD"}, build \`${report.build.slice(0, 8) || "unknown"}\`, checked ${report.finishedAt.replace("T", " ").slice(0, 16)} UTC.${options.runUrl ? ` [This run](${options.runUrl}).` : ""}`,
    "",
    "| Check | Checked | Problems | Notes |",
    "| --- | ---: | ---: | --- |",
  ];
  for (const section of SECTIONS) {
    const count = report.checked[section];
    if (count === undefined) continue;
    const problems = report.failures.filter(f => f.section === section).length;
    lines.push(`| ${section} | ${count} | ${problems ? `**${problems}**` : "0"} | ${(report.notes[section] ?? "").replace(/\|/g, "\\|")} |`);
  }
  const list = (title: string, items: Finding[], limit: number) => {
    if (!items.length) return;
    lines.push("", `**${title}**`, "");
    for (const item of items.slice(0, limit)) lines.push(`- ${item.section}: \`${item.target}\` — ${item.detail}`);
    if (items.length > limit) lines.push(`- …and ${items.length - limit} more in the results file.`);
  };
  list("Problems", report.failures, max);
  list("Worth a look (not failing)", report.warnings, Math.min(max, 8));
  return lines.join("\n") + "\n";
}
