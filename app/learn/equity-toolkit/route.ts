import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { currentUnit } from "@/lib/unit";

// The owner's DHS Equity Analysis Toolkit player (course, cultural briefs and the six-step analysis tool) replaced the
// earlier interactive toolkit here on 2026-12-20. It is imported as written by scripts/toolkit/import-player.mjs and
// served as a complete document on each origin, without an iframe or an external runtime. The earlier toolkit stays
// at /learn/equity-toolkit/previous, and the companion pages under this address are unchanged.
export const dynamic = "force-dynamic";

const PRIVATE_BADGE = /<span class="private">[\s\S]*?<\/span>/;

export async function GET() {
  const unit = currentUnit();
  const template = await readFile(join(process.cwd(), "public/equity-toolkit-player/index.html"), "utf8");
  const html = template
    .replace(PRIVATE_BADGE, `<a class="private" href="/learn" aria-label="Back to ${unit.short} Learn">${unit.short} · Learn</a>`)
    .replace('<meta name="robots" content="noindex,nofollow">', "");
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-cache",
      "Referrer-Policy": "no-referrer",
      // The player attaches its controls with inline handlers, so scripts on this page may run inline.
      "Content-Security-Policy": "default-src 'self'; script-src 'self' 'unsafe-inline'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'",
    },
  });
}
