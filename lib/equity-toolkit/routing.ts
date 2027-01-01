import routing from "../../data/equity-toolkit/routing.json" with { type: "json" };
import titles from "../../data/equity-toolkit/routing-titles.json" with { type: "json" };
import goalModel from "../../data/equity-toolkit/equity-goals.json" with { type: "json" };
import { ecosystemGoal } from "./ecosystem.ts";
import { programById, type Program } from "../workforce/programs.ts";
import { JOB_FAMILIES, type JobFamilyId } from "../workforce/matrix.ts";

/**
 * Routing a person and a decision to a starting point in the DHS Equity Analysis Toolkit
 * (data/equity-toolkit/routing.json; docs/MAPPING.md). A starting point is a suggestion that orders what a page
 * offers first. It never decides which review a decision needs: the DHS Equity Policy, equity directors and the
 * people responsible for the decision do. Nothing is hidden by job family.
 */
export type Track = "full" | "scan" | "pause";
export type DecisionKind = (typeof routing.decisionKinds)[number];
export type Cell = (typeof routing.cells)[number] & { note?: string };
export type ToolkitStep = (typeof routing.toolkit.steps)[number];

export const TOOLKIT = routing.toolkit;
export const DECISION_KINDS: DecisionKind[] = routing.decisionKinds;
export const CELLS: Cell[] = routing.cells;
export const FAMILY_ROUTES = routing.families as Record<JobFamilyId, { primary: string[]; secondary: string[]; note: string; leadResource: string }>;
export const DEFAULT_DECISION = routing.resolve.default.decisionKind;
export const PAUSE_QUESTIONS: string[] = routing.toolkit.tracks.find(t => t.id === "pause")?.questions ?? [];
export const MAX_RESOURCES = 5;
export const MAX_PROGRAM_RESOURCES = 3;

/** Plain, short labels for the form, in the order people are most likely to need them. */
export const DECISION_LABELS: Record<string, string> = {
  "service-design": "Designing or changing a program, service or policy",
  "eligibility": "Eligibility rules, assessments or timelines",
  "notices": "A notice, letter, form or public information",
  "provider-rates": "Provider requirements, standards or rates",
  "contracts-grants": "A contract, grant or request for proposals",
  "engagement": "Engagement, outreach or Tribal consultation",
  "data-evaluation": "Data, measures or a report",
  "workforce": "Hiring, a job description or staff development",
  "technology": "Technology, a portal or a digital form",
  "individual-planning": "Work with one person: assessment, support planning or informed choice",
  "oversight": "Oversight, an investigation, audit or review",
  "budget-legislative": "Budget, a legislative proposal, fiscal note or rule",
  "implementation": "Carrying out a change that is already approved",
  "review-results": "Looking back at whether a change worked",
};

/** How each track is described to a person: gently, as a choice many teams make, never as a requirement. */
export const TRACK_TEXT: Record<Track, { title: string; text: string }> = {
  full: { title: "Full equity analysis", text: "Many teams take the full equity analysis for a decision like this. It takes longer, often weeks, and gives the people affected time to shape the options while they are still open." },
  scan: { title: "Equity scan", text: "A shorter equity scan often fits here, in hours or days, especially when the work has had a full analysis before or time is short. If you go with a scan, it helps to note why." },
  pause: { title: "Equity pause", text: "For an everyday decision like this, an equity pause of about ten minutes is a good place to begin. Five questions, asked before you act." },
};

export const parseDecisionKind = (value: string | null | undefined) => DECISION_KINDS.find(k => k.id === value)?.id ?? null;
export const parseJobFamily = (value: string | null | undefined) => (JOB_FAMILIES.find(f => f.id === value)?.id ?? null) as JobFamilyId | null;
export const resourceTitle = (slug: string) => (titles as Record<string, string>)[slug] ?? slug.replace(/--.*$/, "").replace(/-/g, " ");
export const stepFor = (n: number | null | undefined) => TOOLKIT.steps.find(s => s.n === n);
export const cellFor = (family: string, decisionKind: string) => CELLS.find(c => c.family === family && c.decisionKind === decisionKind);

/** The Toolkit link with the track the player's analysis tool should open in (app/learn/equity-toolkit/route.ts). */
export function withTrack(href: string, track: Track) {
  if (track === "pause" || !href.startsWith("/learn/equity-toolkit#analysis-")) return href;
  return href.replace("/learn/equity-toolkit#", `/learn/equity-toolkit?track=${track}#`);
}

export type StartInput = { family?: string | null; program?: string | null; decisionKind?: string | null; full?: boolean };
export type Start = {
  decisionKind: DecisionKind;
  label: string;
  family: (typeof JOB_FAMILIES)[number] | undefined;
  program: Program | undefined;
  track: Track;
  /** True when the person said a full-analysis condition applies and the suggestion moved to the full analysis. */
  movedToFull: boolean;
  step: ToolkitStep | undefined;
  start: string;
  lesson: string;
  preparation: string | undefined;
  thenSteps: ToolkitStep[];
  resources: { slug: string; title: string; href: string }[];
  adsaGoals: { id: string; title: string }[];
  ecosystemGoals: { id: string; title: string }[];
  note: string | undefined;
  why: string;
};

/** The resolve rule in data/equity-toolkit/routing.json ("resolve"), as written in ROUTING.md. */
export function resolveStart(input: StartInput = {}): Start {
  const kind = DECISION_KINDS.find(k => k.id === parseDecisionKind(input.decisionKind)) ?? DECISION_KINDS.find(k => k.id === DEFAULT_DECISION)!;
  const familyId = parseJobFamily(input.family);
  const cell = familyId ? cellFor(familyId, kind.id) : undefined;
  const program = programById(input.program);
  const baseTrack = (cell?.track ?? kind.defaultTrack) as Track;
  const track: Track = input.full ? "full" : baseTrack;
  const startStep = cell ? cell.startStep : kind.startStep;
  // A pause with no Toolkit step moved to full starts where the barrier is examined: the decision kind's next step.
  const n = startStep ?? (track === "full" ? kind.thenSteps[0] : null);
  const step = stepFor(n);
  const pauseTrack = TOOLKIT.tracks.find(t => t.id === "pause")!;
  const start = step ? step.analysisHref : cell?.start ?? pauseTrack.href;
  const lesson = step ? step.lessonHref : cell?.lesson ?? "/learn/equity-toolkit/curriculum/01";
  // At most three from the program, so the Toolkit resources for the decision always have room (ROUTING.md, example 1).
  const programResources = (program?.resources ?? []).slice(0, MAX_PROGRAM_RESOURCES);
  const cellResources = (cell?.resources ?? kind.resources).filter(slug => !slug.startsWith("dhs-equity-analysis-toolkit--") && slug !== "operational-equity-review-canvas-eight-steps-for-any-decision");
  const resources = [...new Set([...programResources, ...cellResources])].slice(0, MAX_RESOURCES)
    .map(slug => ({ slug, title: resourceTitle(slug), href: `/r/${slug}` }));
  const adsa = (cell?.adsaGoals ?? kind.adsaGoals).map(id => ({ id, title: goalModel.goals.find(g => g.id === id)?.title ?? id }));
  const eco = (cell?.ecosystemGoals ?? kind.ecosystemGoals).map(id => ({ id, title: ecosystemGoal(id)?.title ?? id }));
  return {
    decisionKind: kind,
    label: DECISION_LABELS[kind.id] ?? kind.title,
    family: JOB_FAMILIES.find(f => f.id === familyId),
    program,
    track,
    movedToFull: Boolean(input.full) && baseTrack !== "full",
    step,
    start: withTrack(start, track),
    lesson,
    preparation: track === "full" ? TOOLKIT.preparation.href : undefined,
    thenSteps: kind.thenSteps.map(stepFor).filter((s): s is ToolkitStep => Boolean(s) && s!.n !== step?.n),
    resources,
    adsaGoals: adsa,
    ecosystemGoals: eco,
    note: cell?.note,
    why: kind.why,
  };
}

/** The family's first primary decision kind, used to preselect the form. */
export const firstDecisionFor = (family: string | null | undefined) => (family && FAMILY_ROUTES[family as JobFamilyId]?.primary[0]) || DEFAULT_DECISION;

/** A shareable address for a starting point. Nothing personal goes in it. */
export function startHref(input: StartInput) {
  const query = new URLSearchParams();
  if (input.decisionKind) query.set("decision", input.decisionKind);
  if (input.family) query.set("family", input.family);
  if (input.program) query.set("program", input.program);
  if (input.full) query.set("full", "1");
  return `/work?${query.toString()}#start-decision`;
}
