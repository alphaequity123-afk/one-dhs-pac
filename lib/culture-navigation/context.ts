import type { Layer, Situation } from "./model.ts";

const perspectives: Record<Layer, string> = {
  staff: "a staff member",
  supervisors: "a supervisor or team lead",
  management: "a manager or director",
};

export const briefInvitation = "A community brief can help you think of questions. Ask the person what matters to them and how they’d like to take part.";
export const generatedNotice = "This fictional example was created for you from program materials. It passed automated checks, but no one has reviewed it yet.";

/** This is also the learner's preview. Include only the scene so far and choices they actually made. */
export function reachedContext(s: Situation, layer: Layer | null, background: string, path: number[], current: number, interpret: number | null = null) {
  const first = s.interpret && interpret !== null ? s.interpret.options[interpret] : undefined;
  const quote = (value: string) => /^[“"]/.test(value) ? value : `“${value}”`;
  const reading = s.interpret && (current < 0 || first)
    ? [s.interpret.observation, ...(first ? [`My first thought was ${quote(first.text)}`] : [])]
    : [];
  const reached = s.moments.slice(0, Math.max(0, current + 1)).map((m, i) => {
    const choice = m.options[path[i]];
    return choice ? `${m.observation}\nI chose ${quote(choice.text)}\n${choice.outcome}` : m.observation;
  });
  return [
    ...(s.generated ? [generatedNotice] : []),
    background,
    ...(layer ? [`I’m considering this as ${perspectives[layer]}. ${s.role[layer]}`] : []),
    ...reading, ...reached,
    "Please treat this as a fictional example. Help me separate what I know from what I’m assuming, without drawing conclusions about a community or DHS.",
  ].join("\n\n");
}

export type PlanInput = {
  situation: Situation; unit?: "dsd" | "dhs"; layer: Layer | null; workArea?: string;
  path: number[]; interpret?: number | null; reflection: string; nextStep: string; origin: string;
};

/** A private text download. A skipped question has no response or outcome to include. */
export function practicePlan({ situation: s, unit = s.units?.[0], layer, workArea, path, interpret = null, reflection, nextStep, origin }: PlanInput): string {
  const first = s.interpret && interpret !== null ? s.interpret.options[interpret] : undefined;
  const link = (r: { title: string; href?: string }) => r.href ? `${r.title} — ${origin}${r.href}` : r.title;
  const responses = path.flatMap((p, i) => {
    const m = s.moments[i], choice = m?.options[p];
    if (!choice) return [];
    return [m.observation, m.question, choice.text, choice.outcome, choice.coaching,
      ...(choice.basis ? [link(choice.basis)] : []), ""];
  });
  return [
    s.title, "",
    ...(reflection.trim() ? ["What I noticed", reflection, ""] : []),
    ...(nextStep.trim() ? ["What I’ll try next", nextStep, ""] : []),
    ...(s.generated ? [generatedNotice, ""] : []),
    unit ? s[unit] : s.summary,
    ...(!s.equityPath && layer ? [`I considered this as ${perspectives[layer]}.`, ...(workArea ? [`I chose “${workArea}” as my work area.`] : [])] : []), "",
    ...(s.interpret && first ? [s.interpret.observation, s.interpret.question, first.text, first.coaching, ""] : []),
    ...responses,
    s.variation, "",
    ...(s.reflect ? [s.reflect, ""] : []),
    ...(!s.equityPath ? [
      "Before you try this at work, check the facts, any guidance that applies and who can make the decision. Whose help would you like? When could you check back to see how it went?", "",
    ] : []),
    ...(s.briefs?.length ? [briefInvitation, ...s.briefs.map(link), ""] : []),
    ...s.resources.map(link), "",
  ].join("\n");
}
