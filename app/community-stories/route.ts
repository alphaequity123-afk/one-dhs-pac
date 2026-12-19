import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { currentUnit } from "@/lib/unit";

// Like the Essentials hubs, this is a complete document. Serve the same interactive
// toolkit on each origin without an iframe, cross-site storage or an external runtime.
export const dynamic = "force-dynamic";

export async function GET() {
  const unit = currentUnit();
  if (unit.id !== "dsd") return new Response(null, { status: 404 });
  const template = await readFile(join(process.cwd(), "public/equity-analysis/index.html"), "utf8");
  const html = template
    .replace('data-site="standalone"', `data-site="${unit.id}"`)
    .replace('class="pac-brand" href="#home"', `class="pac-brand" href="/" aria-label="${unit.name} home"`)
    .replace("<b>Equity Analysis Toolkit</b>", `<b>${unit.short}</b>`)
    .replace("<!-- app-links -->", '<a class="pac-work" href="/pathways/learn">Learn</a><a class="pac-work" href="/pathways/practice">Practice</a><a class="pac-work" href="/pathways/plan">Plan</a><a class="pac-learn" href="/pathways/act">Act</a>')
    .replace("<!-- app-resources -->", '<a href="/minnesota-communities">Minnesota Communities</a>')
    .replace("Public practice toolkit", `${unit.short} · Equity Analysis Toolkit`)
    .replace('<a href="#evidence">Sources</a>', '<a href="#evidence">Sources</a><a href="/work">Your work</a><a href="/learn/equity-toolkit">Equity analysis resources</a>');
  return new Response(html.replace("</head>", '<link rel="stylesheet" href="/story-review.css?v=integrated"></head>'), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-cache",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy": "default-src 'self'; script-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'",
    },
  });
}
