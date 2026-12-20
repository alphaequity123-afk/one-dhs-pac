import assert from "node:assert/strict";
import { render } from "../lib/essentials/render.ts";
import { paths, views } from "../lib/essentials/content.ts";
import { situations } from "../lib/essentials/application.ts";

const division = String(paths.communities) === "/minnesota-communities";
for (const portable of [false, true]) {
  const pages = new Map(views.map(view => [view, render(view, { portable })]));
  for (const [view, html] of pages) {
    assert.ok(html.includes(">Learn</a>") && html.includes(">Practice</a>") && html.includes(">Act</a>"), view);
    const ids = [...html.matchAll(/\sid="((?:pac-try-|pac-act-|apply-title)[^"]*)"/g)].map(m => m[1]);
    assert.equal(new Set(ids).size, ids.length, view);
    for (const [, id] of html.matchAll(/href="[^"]*#((?:pac-try-|pac-act-)[^"]*)"/g)) {
      assert.ok(pages.get(id.startsWith("pac-try-") ? "practice" : "work")?.includes('id="' + id + '"'), id);
    }
  }
  for (const c of situations(division)) {
    const practice = pages.get("practice")!;
    const work = pages.get("work")!;
    assert.ok(practice.includes('id="pac-try-' + c.id + '"') && practice.includes('#pac-act-' + c.id + '"'));
    assert.ok(work.includes('id="pac-act-' + c.id + '"') && work.includes('#pac-try-' + c.id + '"'));
    assert.ok(work.includes(c.check));
    assert.ok(views.some(v => v !== "work" && pages.get(v)?.includes('#pac-try-' + c.id + '"')));
    for (const [, feedback] of c.choices) assert.ok(practice.includes(feedback));
  }
  assert.ok(pages.get("practice")?.includes('id="situations"'));
  assert.ok(pages.get("work")?.includes("equity-policy_tcm1053-646921.pdf"));
  assert.ok(pages.get("work")?.includes("/learn/equity-toolkit"));
}
console.log("Verified", views.length, "hubs in both rendering modes.");
