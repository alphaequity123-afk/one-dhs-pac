import { AREAS } from "../workforce/areas.ts";
import { lenses, goals, activities, strategySource, budgetSource } from "../workforce/brief-goals.ts";
import { paths, type View } from "./content.ts";

export function briefGoals(view: View, division: boolean, href: (path: string) => string, esc: (value: string) => string) {
  if (!["communities", "areas", "practice", "work", "start"].includes(view)) return "";
  const focus = division ? "dsd" : "health-care";
  const target = (id: string) => href(paths.work) + "#decision-" + id;
  const connection = division
    ? "Whose choices shape the support plan? Start with what the person wants to keep doing in their community."
    : "Whose knowledge could change a notice, a partnership, a workplace decision or a policy across DHS?";
  if (view !== "work") {
    return '<details class="section"><summary>Connect a community brief to your work</summary><p>' + connection +
      '</p><p>Begin with a community’s stories and contributions. Ask what the person wants you to understand. No brief speaks for everyone.</p><ul class="rows">' +
      AREAS.map(a => '<li><a href="' + target(a.id) + '">' + esc(a.title) + '</a></li>').join("") + '</ul></details>';
  }
  const ordered = [...AREAS].sort((a,b) => Number(b.id === focus) - Number(a.id === focus));
  const areas = ordered.map(a => {
    const l = lenses[a.id];
    const examples = activities.filter(x => x[2] === a.id).map(([title, page,, status]) =>
      '<li>' + esc(title) + ' · ' + esc(status) + ' (p. ' + page + ')</li>').join("");
    return '<details><summary id="decision-' + a.id + '">' + esc(a.title) + '</summary><div class="case"><h3>Learn · ' +
      esc(l.value) + '</h3><p>' + esc(l.goals.map(g => goals[g]).join(" · ")) +
      '</p><h3>Practice</h3><p>' +
      esc(l.practice) + '</p><details class="choice"><summary>Compare your approach</summary><p>' + esc(l.act) +
      '</p></details><h3>Check the outcome</h3><p>' + esc(l.check) +
      '</p>' +
      (examples ? '<details><summary>Related budget activities and handoffs</summary><ul>' + examples + '</ul></details>' : '') + '</div></details>';
  });
  const rows = division && areas.length > 1
    ? areas[0] + '<details id="other-work-areas"><summary>Explore ' + (areas.length - 1) + ' other work areas</summary><div class="practice-list">' + areas.slice(1).join("") + '</div></details>'
    : areas.join("");
  return '<section class="section" id="brief-goals"><h2>Bring a community brief to your work</h2><p>' + connection +
    '</p><p><a href="' + href(paths.communities) + '">Explore community stories</a> and ask how disability, race, gender and other circumstances interact in this decision. Compare options with people affected using the <a href="' + href("/learn/equity-toolkit/resources") + '">Equity Analysis Toolkit</a>. Record the agreed change, who will follow up and when.</p><div class="practice-list">' +
    rows + '</div><details><summary>How to use these connections</summary><p>These are suggested learning connections. They do not assign program ownership. Historical entries help with referrals. DCYF means the Department of Children, Youth, and Families.</p><p><a href="' + strategySource + '">Agency strategy (PDF)</a> · <a href="' + budgetSource + '">State budget activity descriptions (PDF)</a></p></details></section>';
}
