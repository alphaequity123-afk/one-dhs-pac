import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { currentUnit } from "@/lib/unit";

// Community stories (restored 2026-12-21): the toolkit as it ran on One DSD before the go-live, with Denise and Aunt Jo
// and the 41 other community stories, their photographs and Kelly's read-aloud. Served whole, as it was, so nothing
// in it is lost; the newer toolkit player stays at /learn/equity-toolkit.
export const dynamic = "force-dynamic";

export async function GET() {
  const unit = currentUnit();
  const template = await readFile(join(process.cwd(), "public/equity-analysis/index.html"), "utf8");
  const html = template
    .replace('data-site="standalone"', `data-site="${unit.id}"`)
    .replace('class="pac-brand" href="#home"', `class="pac-brand" href="/" aria-label="${unit.name} home"`)
    .replace("<b>Equity Analysis Toolkit</b>", `<b>${unit.short}</b>`)
    .replace("<!-- app-links -->", '<a class="pac-work" href="/work" aria-label="Your work">Work</a><a class="pac-learn" href="/learn">Learn</a>')
    .replace("<!-- app-resources -->", '<a href="/learn/equity-toolkit/resources">Resources</a>')
    .replace("Public practice toolkit", `${unit.short} · Equity Analysis Toolkit`)
    .replace('<a href="#evidence">Sources</a>', '<a href="#evidence">Sources</a><a href="/work">Your work</a><a href="/learn">Learn</a>');
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-cache",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy": "default-src 'self'; script-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'",
    },
  });
}
