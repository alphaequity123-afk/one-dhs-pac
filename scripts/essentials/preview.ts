// Portable review build. Database writes always stay on the original origin.
import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { views } from "../../lib/essentials/content.ts";
import { portablePath, render } from "../../lib/essentials/render.ts";
import briefs from "../../data/blocks/ref-community-briefs.json" with { type: "json" };
const target = process.argv[2] || "output/essentials";
mkdirSync(target, { recursive: true });
const communities = briefs.items.map((entry) => ({
  id: entry.id.replace(/^community-/, ""),
  title: entry.title,
}));
for (const view of views) {
  const url = portablePath(view);
  const html = render(view, { portable: true, communities });
  writeFileSync(join(target, url === "/" ? "index.html" : url.slice(1)), html);
  // Existing review links to /home.html should still reach the program.
  if (view === "home") writeFileSync(join(target, "home.html"), html);
}
cpSync("public/essentials", join(target, "essentials"), { recursive: true });

mkdirSync(join(target, "images/home"), { recursive: true });
const photo = "images/home/people-access-culture-hero-team-4k.jpg";
cpSync(join("public", photo), join(target, photo));

mkdirSync(join(target, "captions"), { recursive: true });
cpSync("public/captions/one-dsd-welcome.vtt", join(target, "captions/one-dsd-welcome.vtt"));
