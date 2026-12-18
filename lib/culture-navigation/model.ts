/**
 * The Culture Navigator's data model. One engine runs every situation, authored or generated.
 * No path aliases and no server-only import here: scripts/culture-navigator/sample.ts loads these files directly.
 */
export type Layer = "staff" | "supervisors" | "management";
export const LAYERS: { id: Layer; title: string; scope: string }[] = [
  { id: "staff", title: "General staff", scope: "Describe the effect on your work, ask useful questions, and identify support you need." },
  { id: "supervisors", title: "Supervisors and team leads", scope: "Support your team, clarify competing expectations, and seek decisions beyond your authority. Team leads may not have personnel authority." },
  { id: "management", title: "Managers and directors", scope: "Examine the conditions your decisions create, make resource tradeoffs explicit, and respond to staff and supervisory input." },
];

/** The kind of reasoning a coaching step uses (owner, 2026-12-04). Shown as a plain-language label, never as a grade. */
export type Reasoning = "deductive" | "inductive" | "abductive";
export const REASONING: Record<Reasoning, { label: string; explanation: string }> = {
  deductive: { label: "Follows from something stated", explanation: "This rests on a requirement, role or source named in the scene. Check that it applies to the case in front of you." },
  inductive: { label: "A pattern, not a certainty", explanation: "Several observations point this way. It is likely, so check it against this person and this case." },
  abductive: { label: "A possibility to test", explanation: "One explanation among several. Ask to find out." },
};

export type Theme = "people" | "team" | "community" | "organization";
export const THEMES: { id: Theme; title: string }[] = [
  { id: "people", title: "People and families" },
  { id: "team", title: "Colleagues and teams" },
  { id: "community", title: "Community and partners" },
  { id: "organization", title: "Priorities and process" },
];

/** Practice skills a person can ask a new situation to focus on. Fixed choices: no free text reaches the model. */
export const SKILLS = [
  { id: "asking", title: "Asking instead of assuming", theme: "people" },
  { id: "understanding", title: "Checking understanding", theme: "people" },
  { id: "interpreters", title: "Working with interpreters", theme: "people" },
  { id: "person-served", title: "Hearing from the person served", theme: "people" },
  { id: "silence", title: "Interpreting silence", theme: "team" },
  { id: "feedback", title: "Giving and receiving feedback across styles", theme: "team" },
  { id: "repair", title: "Repairing a working relationship", theme: "team" },
  { id: "engagement", title: "Community engagement and honest influence", theme: "community" },
  { id: "partners", title: "Working with community partners", theme: "community" },
  { id: "workload", title: "Workload, access and priorities", theme: "organization" },
  { id: "evidence", title: "Evidence before conclusions", theme: "organization" },
] as const satisfies ReadonlyArray<{ id: string; title: string; theme: Theme }>;
export type SkillId = (typeof SKILLS)[number]["id"];
export const skillById = (id: string | undefined) => SKILLS.find(s => s.id === id);

export type Option = { text: string; outcome: string; coaching: string; reasoning?: Reasoning; /** The source a deductive step rests on (generated situations). */ basis?: { title: string; href?: string } };
export type Moment = { observation: string; question: string; options: Option[] };
/** Before the first moment: what do you think is happening? Exactly one option holds the question open. No option is graded. */
export type InterpretOption = { text: string; coaching: string; open?: boolean; reasoning?: Reasoning };
export type Interpret = { observation: string; question: string; options: InterpretOption[] };
/** A community brief helps prepare questions. It never predicts what a person believes, needs or prefers. */
export type Brief = { title: string; href: string; note: string };
export type Situation = {
  id: string; title: string; summary: string; dsd: string; dhs: string; lenses: string[]; role: Record<Layer, string>; moments: Moment[];
  /** The same moment with a different person or condition, shown after the last moment and before reflection. */
  variation: string; resources: { title: string; href: string }[];
  theme?: Theme; setting?: string; interpret?: Interpret; briefs?: Brief[]; reflect?: string;
  /** Paired private practice. A path is the perspective in the case, independent of the learner’s job. */
  equityPath?: "staff" | "leadership";
  /** Limits a situation to the applications whose work it fits. Absent means both. */
  units?: ("dsd" | "dhs")[];
  /** Written on request and checked automatically; not reviewed by a person. */
  generated?: boolean;
};

export function parseLayer(value: string): Layer { return LAYERS.find(r => r.id === value)?.id ?? "staff"; }
