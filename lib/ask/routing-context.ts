import { suggestExample, guideHref } from "@/lib/equity-toolkit/decision-guide";
import { matchPrograms, PROGRAMS } from "@/lib/workforce/programs";
import { DECISION_LABELS, TRACK_TEXT, resolveStart } from "@/lib/equity-toolkit/routing";
import { TRIBAL_DEFERENCE_SENTENCE, tribalDeferenceApplies } from "./tribal-deference";

/**
 * A tentative routing signal for Ask (docs/MAPPING.md): when a question names a program or a kind of decision, Ask
 * is told where many teams begin in the Equity Analysis Toolkit. It is read-only static data, offered as context in
 * the same way as the occupational signals. It never overrides retrieved sources, never says a review is required,
 * and is not added at all for questions that name neither a program nor a decision.
 */

/** Keyword groups for the decision kinds in data/equity-toolkit/routing.json. Order matters: the first match wins. */
const DECISION_TERMS: [string, string[]][] = [
  ["individual-planning", ["support plan", "support planning", "informed choice", "person centered plan", "assessment with", "one person", "a family"]],
  ["notices", ["notice", "notices", "notice of action", "letter", "letters", "a form", "the form", "forms", "flyer", "public information"]],
  ["contracts-grants", ["rfp", "request for proposals", "grant", "grants", "contract", "contracts", "procurement"]],
  ["provider-rates", ["rate", "rates", "rate setting", "provider standards", "provider requirements", "licensing standards", "licensing", "certification", "provider enrollment"]],
  ["workforce", ["hire", "hiring", "job description", "job posting", "interview panel", "recruitment"]],
  ["data-evaluation", ["dashboard", "the data", "our data", "disaggregate", "disaggregated", "quarterly report", "annual report", "measures", "metrics"]],
  ["technology", ["portal", "an app", "the app", "online form", "online application", "digital form", "website"]],
  ["engagement", ["consultation", "listening session", "engagement", "outreach", "community input"]],
  ["budget-legislative", ["budget", "legislative proposal", "legislature", "fiscal note", "proposed rule", "rulemaking"]],
  ["implementation", ["roll out", "rollout", "rolling out", "implement", "implementation"]],
  ["review-results", ["evaluate", "evaluation", "follow up", "did it work", "look back", "review results"]],
  ["eligibility", ["eligibility", "eligible", "renewal", "renewals", "waiting list", "level of care"]],
  ["oversight", ["audit", "investigation", "investigations", "oversight", "payment withhold"]],
  ["service-design", ["redesign", "design a", "designing", "new service", "service definition", "policy change", "change a policy"]],
];

const words = (text: string) => ` ${text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;

/** At most one decision kind, by keyword. */
export function matchDecisionKind(question: string): string | null {
  const haystack = words(question);
  return DECISION_TERMS.find(([, terms]) => terms.some(term => haystack.includes(` ${words(term).trim()} `)))?.[0] ?? null;
}

/** Programs tied to the page the person is on, so "this waiver" on a CADI page means CADI. */
function programsOnScreen(path: string | undefined): string[] {
  if (!path) return [];
  const area = /^\/(?:areas|across-dhs)\/([a-z-]+)/.exec(path)?.[1];
  const named = PROGRAMS.filter(p => path.includes(p.id)).map(p => p.id);
  return [...named, ...(area ? PROGRAMS.filter(p => p.areaId === area && p.hcbs).map(p => p.id) : [])];
}

export type RoutingInput = { question: string; screenPath?: string; family?: string | null; area?: string | null };

/** Whether a question is about a program or a decision at all. Unrelated questions get no routing signal. */
export function routingSignalApplies({ question }: Pick<RoutingInput, "question">): boolean {
  return Boolean(matchDecisionKind(question) || matchPrograms(question).length || suggestExample(question));
}

/** A short, tentative block for Ask, or "" when nothing matches. */
export function routingContext({ question, screenPath, family }: RoutingInput): string {
  if (!routingSignalApplies({ question })) return "";
  const programs = matchPrograms(question, programsOnScreen(screenPath));
  const program = programs[0];
  const detected = matchDecisionKind(question);
  const example = tribalDeferenceApplies(question) ? undefined : suggestExample(question, detected);
  const kind = detected ?? example?.route ?? program?.decisionKinds[0] ?? null;
  if (!kind) return "";
  const start = resolveStart({ decisionKind: kind, family, program: program?.id });
  const what = (DECISION_LABELS[kind] ?? start.decisionKind.title).toLowerCase();
  const where = program ? ` in ${program.name}` : "";
  const begin = start.track === "pause"
    ? `a ten-minute equity pause (${TRACK_TEXT.pause.title.toLowerCase()}: Who will this affect? What do I know about them? What do I not know? Who can I ask? What could go wrong?)${start.step ? `, and, if the same barrier keeps showing up for many people, Toolkit Step ${start.step.n}, ${start.step.processMapTitle} (${start.start}), with the people responsible for the policy` : ""}`
    : `Toolkit Step ${start.step?.n}, ${start.step?.processMapTitle} (${start.start}), with ${start.track === "full" ? "the full equity analysis" : "an equity scan, unless the change is a new policy, a major budget decision or a program not looked at in three or more years, where many teams take the full analysis"}`;
  const lines = [
    example ? `Optional fictional practice only, separate from evidence or policy. ${example.setting} · ${example.question} (${guideHref(example.id)}). Compare possible effects and identify what to check after the decision.` : "",
    `A starting point many teams use (tentative, from the application's routing map; a suggestion, not a requirement): for ${what}${where}, a common start is ${begin}.`,
    tribalDeferenceApplies(question) ? `${TRIBAL_DEFERENCE_SENTENCE} This starting point does not describe a consultation or treat one as done.` : "",
    program ? `Decisions people in this program often face: ${program.decisions.slice(0, 3).join("; ")}.` : "",
    `This work may connect to the ADSA ${start.adsaGoals.length > 1 ? "goals" : "goal"} ${start.adsaGoals.map(g => g.title).join(" and ")} and the DHS equity ecosystem ${start.ecosystemGoals.length > 1 ? "outcomes" : "outcome"} ${start.ecosystemGoals.map(g => g.title).join(" and ")} (suggested connections, not stated by DHS).`,
    "The person can explore a starting point at /work#start-decision.",
  ];
  return `${ROUTING_CONTEXT_NOTE}\n${lines.filter(Boolean).join(" ")}`;
}

/** How the signal is introduced to the writer: offered as context, never placed above the retrieved sources. */
export const ROUTING_CONTEXT_NOTE = "Possible starting point from the application's routing map. Treat it as tentative context, not a source: the passages come first, cite only passages, and never present a review as an obligation. Mention it only when it helps the question, in words such as \"a starting point many teams use is…\".";
