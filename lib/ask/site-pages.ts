import goalModel from "../../data/equity-toolkit/equity-goals.json" with { type: "json" };
import { EQUITY_CHAIN } from "../equity-toolkit/ecosystem";
import { discussionKitMoment, nextMeeting } from "../leadership/discussion-kits";
import { leadershipStyles } from "../leadership/styles";
import { currentUnit, type UnitId } from "../unit";
import type { RetrievedPassage } from "./retrieve";
import { SITE_PAGE_ADDRESSES } from "./site-page-addresses";

/**
 * Pages of this application as sources Ask can cite (December 21, 2026).
 *
 * Some of what staff ask about is a page of this application rather than a reading in the library: the six ADSA
 * equity goals on /learn/equity-toolkit/goals, the team discussion kits on /learn/leadership/team-kits. Measured on
 * the live sites that day:
 * - "What are the six ADSA goals?" was answered correctly, but its only source was a reading titled "Putting Three
 *   ADSA Equity Goals into Practice", so the source shown did not match the answer;
 * - "How can a supervisor use a team kit?" was answered directly once and, asked after another question, with "the
 *   sources here do not establish an official DHS process called a team kit". No library passage describes the
 *   kits, so the answer depended on what else the conversation brought along.
 *
 * When the question names one of these pages, its passage is built here from the same data the page renders, placed
 * ahead of the library results and kept through re-ranking. It is matched on the question itself, so a follow-up
 * gets the same grounding as a fresh question. Read-only: this supplies text; it changes nothing.
 */

type SitePage = { slug: keyof typeof SITE_PAGE_ADDRESSES & string; id: number; asks: RegExp; title: (unit: UnitId) => string; heading: string; content: (unit: UnitId) => string };

const GOALS = /\b(?:adsa|aging and disability services administration)(?:['’]s)?\b[^.?!\n]{0,60}\bgoals?\b|\bsix (?:adsa |equity |implementation |administration )*goals\b|\b(?:equity|implementation) goals\b[^.?!\n]{0,40}\b(?:adsa|aging and disability)\b|\b(?:three|3)[- ]goal work ?plans?\b|\bequity work ?plans?\b/i;
const TEAM_KITS = /\bteam (?:discussion )?kits?\b|\bdiscussion kits?\b/i;

const goalsTitle = (unit: UnitId) => unit === "dsd" ? "Six equity goals and work plan" : "ADSA’s six equity goals";

function goalsContent(unit: UnitId): string {
  const intro = unit === "dsd"
    ? "The Aging and Disability Services Administration (ADSA) set six equity goals in its Equity and Inclusion Implementation Plan. This page explores them, links related resources and helps prepare a three-goal work plan where that implementation plan applies. These are ADSA goals, not an agency-wide requirement to choose three goals, and the page does not replace applicable policy, assigned responsibilities or decision authority."
    : "The Aging and Disability Services Administration (ADSA) set six equity goals in its Equity and Inclusion Implementation Plan. They are one administration’s goals, not department-wide DHS goals or an agency-wide requirement to choose three. Staff elsewhere in DHS can use them as an example while confirming their own priorities, requirements and decision authority.";
  const goals = goalModel.goals.map(goal => `${goal.number}. ${goal.title}. ${goal.focus} ${goal.summary} What it produces: ${goal.output}`);
  const chain = EQUITY_CHAIN.map(item => item.title).join(", then ");
  return [
    intro,
    `The six goals (${goalModel.goalAuthority}):\n${goals.join("\n")}`,
    `Where these goals sit, from the agency to the division: ${chain}.`,
    `The examples and resource connections on the page are ${goalModel.mappingAuthority.charAt(0).toLowerCase()}${goalModel.mappingAuthority.slice(1)}`,
  ].join("\n\n");
}

function teamKitsContent(unit: UnitId): string {
  const kits = leadershipStyles.filter(style => discussionKitMoment(style.slug, unit)).map(style => style.name);
  const series = nextMeeting[unit];
  return [
    "Team discussion kits are a tool in this application for supervisors and team leads, on the Leadership pages. Each kit turns one realistic workplace situation into a 20-minute conversation for a team meeting: a plan, the situation, notes on each response, questions for the group and a closing commitment. One person guides it; no preparation is needed beyond reading the kit once. Print one, or open it on a shared screen.",
    "The plan: 2 minutes to set the tone (this is practice, not a test; there are no wrong answers and nobody’s choice is judged). 3 minutes to read the situation aloud, then everyone chooses a response on their own. 5 minutes to talk in pairs, each person explaining their choice and what they were weighing. 6 minutes to compare all three responses, reading the notes on each together: whether it is a strong fit, helps in part or is likely to backfire, and what it means for staff and for fair service. 4 minutes to bring it home with the reflection question, inviting each person to name one thing to try this week.",
    "Questions for the group: Which response felt most natural to you, and why? What would the people we serve notice about each response? What makes the strongest response hard to do on a busy day? The kit closes by inviting each person to finish the sentence “This week, I’ll…”, privately or aloud.",
    "For the person guiding: go first when the room is quiet, for example by sharing a time you chose the weaker response. Keep the focus on approaches, not on anyone’s character. Offer a way to take part without speaking: writing, pointing to a letter, or passing. If an interpreter or captioning is in the room, slow the pace and share the kit beforehand.",
    `There is one kit for each leadership style: ${kits.join(", ")}. Two kits can also run as a short series over two team meetings: the ${series.title.toLowerCase()} kit first, then a second meeting in the Inclusive Leadership kit that asks whose input changed the decision, what the team agreed to try and who will report back.`,
    "Keep the discussion voluntary, and leave names and case details out of any team notes. The Shared decision review for supervisors, linked from the same page, helps compare who gets assignments, development opportunities and recognition.",
  ].join("\n\n");
}

const SITE_PAGES: SitePage[] = [
  { slug: "site-adsa-equity-goals", id: 1, asks: GOALS, title: goalsTitle, heading: "Equity Analysis Toolkit › the six ADSA equity goals, as this application presents them", content: goalsContent },
  { slug: "site-team-discussion-kits", id: 2, asks: TEAM_KITS, title: () => "Team discussion kits", heading: "Leadership › team discussion kits for supervisors and team leads", content: teamKitsContent },
];

/** The application pages a question names, as passages, most specific first. Nothing is read from the database. */
export function sitePagePassages(question: string, unit: UnitId = currentUnit().id): RetrievedPassage[] {
  return SITE_PAGES.filter(page => page.asks.test(question)).map(page => ({
    passageId: -(7300 + page.id), resourceId: `00000000-ca00-4000-8000-0000000073${String(page.id).padStart(2, "0")}`, slug: page.slug, title: page.title(unit), kind: "guide", tier: null,
    collection: null, parentTitle: null, sourceUrl: null, heading: page.heading, content: page.content(unit), score: 1, keywordRank: 1, semanticRank: null, pinned: true,
  }));
}

/** Told to the writer when an application page is among the sources, so the answer rests on it and cites it. */
export const SITE_PAGE_GUIDANCE = "\nA passage below describes a page of this application that the question names. It is the application's own description of that page: build the answer on it, cite it, and do not say the sources do not establish what that page is. Library passages can add detail. Describe the page's tools as invitations to use, not as requirements.";
