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
  const rows = ordered.map(a => {
    const l = lenses[a.id];
    const examples = activities.filter(x => x[2] === a.id).map(([title, page,, status]) =>
      '<li>' + esc(title) + ' · ' + esc(status) + ' (p. ' + page + ')</li>').join("");
    return '<details><summary id="decision-' + a.id + '">' + esc(a.title) + '</summary><div class="case"><h3>Learn · ' +
      esc(l.value) + '</h3><p>' + esc(l.goals.map(g => goals[g]).join(" · ")) +
      '</p><p><a href="' + href(paths.communities) + '">Explore community stories</a> and ask whose perspective is missing.</p><h3>Practice</h3><p>' +
      esc(l.practice) + '</p><details class="choice"><summary>Compare your approach</summary><p>' + esc(l.act) +
      '</p></details><h3>Act</h3><p>Agree on a next step, who will follow up and when. ' + esc(l.check) +
      '</p><p><a href="' + href("/learn/equity-toolkit") + '">Use the Equity Analysis Toolkit</a> to examine options with the people affected.</p>' +
      (examples ? '<details><summary>Related budget activities and handoffs</summary><ul>' + examples + '</ul></details>' : '') + '</div></details>';
  }).join("");
  return '<section class="section" id="brief-goals"><h2>Bring a community brief to your work</h2><p>' + connection +
    '</p><p>These examples connect agency goals to everyday decisions. Confirm your team’s priorities and check the <a href="https://mn.gov/dhs/assets/equity-policy_tcm1053-646921.pdf">DHS Equity Policy (PDF)</a> for required review.</p><div class="practice-list">' +
    rows + '</div><details><summary>How to use these connections</summary><p>These are suggested learning connections. They do not assign program ownership. Historical entries help with referrals. DCYF means the Department of Children, Youth, and Families.</p><p><a href="' + strategySource + '">Agency strategy (PDF)</a> · <a href="' + budgetSource + '">State budget activity descriptions (PDF)</a></p></details></section>';
}
