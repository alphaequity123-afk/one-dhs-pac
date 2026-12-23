import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { currentUnit } from "@/lib/unit";
import { MENU, WORK_NAME } from "@/lib/menu";

// Community stories (restored 2026-12-21): the toolkit as it ran on One DSD before the go-live, with Denise and Aunt Jo
// and the 41 other community stories, their photographs and Kelly's read-aloud. Served whole, as it was, so nothing
// in it is lost; the newer toolkit player stays at /learn/equity-toolkit.
export const dynamic = "force-dynamic";

/** The main menu every other page has (lib/menu.ts), above the stories' own tabs. */
const mainMenu = `<div class="pac-width" role="navigation" aria-label="Main navigation" style="display:flex;flex-wrap:wrap;gap:0 1rem;justify-content:space-between">${
  MENU.map(([, label, href]) => `<a href="${href}" style="display:flex;align-items:center;min-height:44px;color:#fff;font-weight:600;font-size:.95rem;text-decoration:none">${label}</a>`).join("")}</div>`;

export async function GET() {
  const unit = currentUnit();
  const template = await readFile(join(process.cwd(), "public/equity-analysis/index.html"), "utf8");
  const html = template
    .replace('data-site="standalone"', `data-site="${unit.id}"`)
    .replace('class="pac-brand" href="#home"', `class="pac-brand" href="/" aria-label="${unit.name} home"`)
    .replace("<b>Equity Analysis Toolkit</b>", `<b>${unit.short}</b>`)
    // Ask and Search stay in view on a phone, on a second line where they do not fit beside the name.
    .replace('class="pac-width pac-mast"', 'class="pac-width pac-mast" style="flex-wrap:wrap"')
    .replace("<!-- app-links -->", '<a href="/ask">Ask</a><a href="/library">Search</a>')
    .replace('<nav aria-label="Equity Analysis Toolkit">', menu => `${mainMenu}\n  ${menu}`)
    .replace("<!-- app-resources -->", '<a href="/learn/equity-toolkit/resources">Resources</a>')
    .replace("Public practice toolkit", `${unit.short} · Equity Analysis Toolkit`)
    .replace('<a href="#evidence">Sources</a>', `<a href="#evidence">Sources</a><a href="/work">${WORK_NAME}</a><a href="/learn">Learn</a>`);
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-cache",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy": "default-src 'self'; script-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'",
    },
  });
}
