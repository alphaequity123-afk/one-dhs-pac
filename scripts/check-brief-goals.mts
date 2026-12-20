import assert from "node:assert/strict";
import { render } from "../lib/essentials/render.ts";
import { AREAS } from "../lib/workforce/areas.ts";
import { JOB_FAMILIES } from "../lib/workforce/matrix.ts";
import { goals, lenses, activities, rolePrompts } from "../lib/workforce/brief-goals.ts";
import { values } from "../lib/essentials/values.ts";
assert.equal(new Set(activities.map(a => a[1])).size,45);
assert.equal(new Set(Object.values(lenses).flatMap(l=>l.goals)).size,Object.keys(goals).length);
for (const [, , area] of activities) assert.ok(lenses[area]);
for (const role of JOB_FAMILIES) assert.ok(lenses[rolePrompts[role.id].area]);
for (const portable of [false,true]) {
  const work = render("work",{portable});
  const communities = render("communities",{portable, communities: [{id:"example", title:"Example community"}]});
  assert.ok(communities.includes("Example community"));
  for(const {id} of AREAS) {
    assert.ok(values.some(v => v[0] === lenses[id].value));
    assert.ok(work.includes('id="decision-'+id+'"'));
    for (const html of [communities,render("areas",{portable}),render("practice",{portable}),render("start",{portable})])
      assert.ok(html.includes('#decision-'+id+'"'));
  }
}
console.log("Verified all area, role, goal and budget references");
