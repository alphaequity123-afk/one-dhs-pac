// Portable review build. Database writes always stay on the original origin.
import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { views } from "../../lib/essentials/content.ts";
import { render } from "../../lib/essentials/render.ts";
import briefs from "../../data/blocks/ref-community-briefs.json" with { type: "json" };
const target = process.argv[2] || "output/essentials";
mkdirSync(target, { recursive: true });
const communities = briefs.items.map((entry) => ({
  id: entry.id.replace(/^community-/, ""),
  title: entry.title,
}));
for (const view of views) {
  writeFileSync(
    join(target, view === "home" ? "index.html" : view + ".html"),
    render(view, { portable: true, communities }),
  );
}
cpSync("public/essentials", join(target, "essentials"), { recursive: true });

mkdirSync(join(target, "images/home"), { recursive: true });
const photo = "images/home/people-access-culture-hero-team-4k.jpg";
cpSync(join("public", photo), join(target, photo));
