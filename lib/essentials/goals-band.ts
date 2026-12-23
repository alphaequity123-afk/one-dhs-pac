/**
 * The landing page's goals band (BLUEPRINT.md, "The landing-page section"), shown below the eight section cards and
 * above "What are you working on?". It names the Aging and Disability Services Administration's six goals once, as an
 * invitation: no numbers, no progress, nothing to finish. Titles come from data/equity-toolkit/equity-goals.json and
 * the one line under each from data/program/goal-map.json, so the wording lives in data, not here.
 *
 * One DSD: the division has taken the six goals as its plan. One DHS: they are one administration's goals, offered as
 * a worked example (the same framing as the One DHS goals page). Relative imports only (scripts/essentials/preview.ts).
 */
import { sixGoals, type Unit } from "../program/goal-map.ts";

export const GOALS_PAGE = "/learn/equity-toolkit/goals";

export const GOALS_BAND = {
  dsd: {
    title: "What we’re working toward together",
    lead: "The Aging and Disability Services Administration set six equity goals, and our division has made them its plan. Much of what you’ll find here connects to one of them, from a team conversation to a contract review. You don’t need to memorize them. Pick the one closest to your work and see what’s here for it.",
  },
  dhs: {
    title: "Six goals from one administration, and how they fit yours",
    lead: "The Aging and Disability Services Administration set six equity goals for its work. They show what the DHS equity ecosystem can look like inside one administration. Your area may have its own priorities; these are offered as a worked example. Pick the one closest to your work and see what’s here for it.",
  },
} as const;

/** The plain line that links to the goals page from Begin with equity, Learn and Act (and the pages outside the hubs). */
export const GOALS_LINE = {
  dsd: { before: "See how this work connects to the ", label: "six goals and work plan", after: "." },
  dhs: { before: "See how one administration connects this work to ", label: "six equity goals", after: ", offered as an example." },
} as const;

export function goalsBand(unit: Unit, href: (url: string) => string, esc: (value: string) => string): string {
  const text = GOALS_BAND[unit];
  const rows = sixGoals()
    .map(
      (goal) =>
        `<li class="link-detail"><a href="${href(`${GOALS_PAGE}#${goal.id}`)}">${esc(goal.title)}</a><details><summary><span class="visually-hidden">More about ${esc(goal.title)}</span></summary><p>${esc(goal.inYourWork)}</p></details></li>`,
    )
    .join("");
  return `<section class="section goals-band" id="working-toward" aria-labelledby="working-toward-title">
 <h2 id="working-toward-title">${esc(text.title)}</h2><p class="section-note">${esc(text.lead)}</p>
 <ul class="goal-rows">${rows}</ul>
 <p class="goals-more"><a href="${href(GOALS_PAGE)}">See the six goals and the work plan</a></p></section>`;
}

/** One plain line under a hub's introduction (Begin with equity, Learn, Act). Empty for every other hub. */
export function goalsLine(view: string, unit: Unit, href: (url: string) => string, esc: (value: string) => string): string {
  if (view !== "start" && view !== "learn" && view !== "work") return "";
  const line = GOALS_LINE[unit];
  return `<p class="goals-line">${esc(line.before)}<a href="${href(GOALS_PAGE)}">${esc(line.label)}</a>${esc(line.after)}</p>`;
}
