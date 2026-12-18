import { LAYERS, REASONING, type Layer, type Situation } from "./model.ts";

/**
 * What Ask is told about the practice so far: the scene, the role, the first reading if one was chosen, and only the
 * moments and outcomes the person has reached. Future moments and unchosen outcomes are never included.
 * `current` is the index of the moment on screen; -1 while the person is still on the interpret-first step.
 */
export function reachedContext(s: Situation, layer: Layer, background: string, path: number[], current: number, interpret: number | null = null) {
  const first = s.interpret && interpret !== null ? s.interpret.options[interpret] : undefined;
  const reading = s.interpret && (current < 0 || first)
    ? [`Before the scene: ${s.interpret.observation}${first ? ` My first reading: ${first.text}${first.open ? " (holding the question open)" : first.reasoning ? ` (${REASONING[first.reasoning].label.toLowerCase()})` : ""}` : ""}`]
    : [];
  const reached = s.moments.slice(0, Math.max(0, Math.min(current + 1, s.moments.length))).map((m, i) => {
    const choice = m.options[path[i]];
    return `${m.observation}${choice ? ` My choice: ${choice.text} Fictional result: ${choice.outcome}${choice.reasoning ? ` Kind of reasoning in the coaching: ${REASONING[choice.reasoning].label.toLowerCase()}.` : ""}` : ""}`;
  });
  return `Fictional learning exercise: ${s.title}. ${s.generated ? "This situation was generated for practice and has not been reviewed by a person. " : ""}${background} My role: ${LAYERS.find(r => r.id === layer)?.title}. ${s.role[layer]}\n${[...reading, ...reached].join("\n")}\nHelp me think through the current moment, distinguish observations from interpretations, and identify a useful next step within my role. Treat the scene as fiction, not evidence about DHS or a community.`;
}

export type PlanInput = { situation: Situation; layer: Layer; workArea?: string; path: number[]; interpret?: number | null; reflection: string; nextStep: string; origin: string };

/** The downloadable practice plan, as plain text the person keeps wherever they choose. */
export function practicePlan({ situation: s, layer, workArea, path, interpret = null, reflection, nextStep, origin }: PlanInput): string {
  const first = s.interpret && interpret !== null ? s.interpret.options[interpret] : undefined;
  if (s.equityPath) {
    const responses = path.flatMap((p, i) => {
      const m = s.moments[i], choice = m.options[p];
      return choice ? [m.observation, m.question, choice.text, choice.outcome, choice.coaching, ""] : [];
    });
    return [
      s.title, "", s[s.units?.[0] ?? "dhs"], "",
      ...(s.interpret && first ? [s.interpret.observation, s.interpret.question, first.text, first.coaching, ""] : []),
      ...responses, s.variation, "", s.reflect, "",
      ...(reflection ? ["What I noticed", reflection, ""] : []),
      ...(nextStep ? ["What I’ll try next", nextStep, ""] : []),
      ...s.resources.map(r => r.title + " — " + origin + r.href), "",
    ].join("\n");
  }
  const kind = (reasoning?: keyof typeof REASONING) => reasoning ? `\nKind of reasoning: ${REASONING[reasoning].label}. ${REASONING[reasoning].explanation}` : "";
  const lines = [
    "My practice plan", s.title, `Role: ${LAYERS.find(l => l.id === layer)?.title}`, ...(workArea ? [`Work area: ${workArea}`] : []), "",
    s.generated ? "Generated fictional practice, not reviewed by a person. Not an assessment or account of an actual event." : "Fictional practice, not an assessment or account of an actual event.", "",
    ...(s.interpret && first ? [`${s.interpret.question}\nMy first reading: ${first.text}\nThink it through: ${first.coaching}${first.open ? "" : kind(first.reasoning)}`, ""] : []),
    path.map((p, i) => { const m = s.moments[i], o = m.options[p]; return `${m.question}\nMy choice: ${o.text}\nWhat happened in the scene: ${o.outcome}\nThink it through: ${o.coaching}${kind(o.reasoning)}`; }).join("\n\n"), "",
    "The same moment, a different person or condition", s.variation, "",
    "What I noticed", reflection, "", "My next step", nextStep, "",
    "Before acting: confirm the facts, the decision owner, any applicable requirements, and needed support. Choose when to review what happened.", "",
    ...(s.briefs?.length ? ["Community briefs to prepare questions with", "A brief helps you prepare questions. It does not predict what a person believes, needs or prefers.", ...s.briefs.map(b => `${b.title}: ${origin}${b.href}`), ""] : []),
    "Related resources", ...s.resources.map(r => `${r.title}: ${origin}${r.href}`), "",
  ];
  return lines.join("\n");
}
