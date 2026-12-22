/**
 * Practice conversations in the course builder: where each step leads, and the paths a learner could not finish.
 * The format makes sure every choice goes to a step that exists or ends the conversation; these checks find a step no
 * choice reaches, and steps from which no choice leads to an end, so a person would go round with no way out.
 */
import type { Block } from "@/lib/courses/schema";
import { STARTER, type Action, type Target } from "./draft";

type Conversation = Extract<Block, { kind: "conversation" }>;
export type Step = Conversation["steps"][number];

export type ConversationProblem = { step: number; message: string };

/** The steps a person can reach from the first, by any choices. */
function reachable(steps: Step[]): Set<string> {
  const seen = new Set<string>();
  const next = steps.length ? [steps[0].id] : [];
  while (next.length) {
    const id = next.pop()!;
    if (seen.has(id)) continue;
    seen.add(id);
    for (const choice of steps.find(step => step.id === id)?.choices ?? []) if (choice.next !== undefined) next.push(choice.next);
  }
  return seen;
}

/** The steps from which some choices lead to an end. */
function ending(steps: Step[]): Set<string> {
  const ends = new Set(steps.filter(step => step.choices.some(choice => choice.end !== undefined)).map(step => step.id));
  for (let grew = true; grew;) {
    grew = false;
    for (const step of steps) {
      if (!ends.has(step.id) && step.choices.some(choice => choice.next !== undefined && ends.has(choice.next))) { ends.add(step.id); grew = true; }
    }
  }
  return ends;
}

/** What could leave a person stuck or never seen: steps no choice reaches, and steps with no way on to an end. */
export function conversationProblems(steps: Step[]): ConversationProblem[] {
  const reached = reachable(steps), ends = ending(steps);
  const problems: ConversationProblem[] = [];
  steps.forEach((step, index) => {
    const name = `Step ${index + 1} (${step.role})`;
    if (!reached.has(step.id)) problems.push({ step: index, message: `${name} cannot be reached: no choice goes to it. Point a choice to it, or remove it.` });
    else if (!ends.has(step.id)) problems.push({ step: index, message: `${name} has no way out: its choices go round to steps already passed and never end the conversation. Let one choice end it.` });
  });
  return problems;
}

/** An id for a new step that no step has. */
export function newStepId(steps: Step[]): string {
  const taken = new Set(steps.map(step => step.id));
  let n = steps.length + 1;
  while (taken.has(`s${n}`)) n++;
  return `s${n}`;
}

/** A new step, with starter words, whose two choices each end the conversation until the author points them on. */
export const newStep = (steps: Step[]): Step => ({
  id: newStepId(steps), role: STARTER.role, says: STARTER.says,
  choices: [{ text: STARTER.choice, response: STARTER.response, end: STARTER.closing }, { text: STARTER.choice, response: STARTER.response, end: STARTER.closing }],
});

/** Where a choice goes: on to another step, or to the end with a closing message (kept when it had one). */
export function goTo(target: Target, steps: Step[], step: number, choice: number, to: string): Action {
  const path = ["steps", step, "choices", choice];
  const now = steps[step].choices[choice];
  if (to === "end") {
    return { type: "batch", name: "The choice now ends the conversation", actions: [
      { type: "set", target, path: [...path, "next"], value: undefined },
      { type: "set", target, path: [...path, "end"], value: now.end ?? STARTER.closing },
    ] };
  }
  return { type: "batch", name: "The choice now goes on to another step", actions: [
    { type: "set", target, path: [...path, "end"], value: undefined },
    { type: "set", target, path: [...path, "next"], value: to },
  ] };
}

/** Taking a step away: the choices that went to it end the conversation instead, as one change. */
export function removeStep(target: Target, steps: Step[], index: number): Action {
  const gone = steps[index].id;
  const actions: Action[] = [];
  steps.forEach((step, s) => step.choices.forEach((choice, c) => {
    if (s !== index && choice.next === gone) actions.push(goTo(target, steps, s, c, "end"));
  }));
  return { type: "batch", name: `Step ${index + 1} removed`, actions: [...actions, { type: "remove", target, path: ["steps"], index }] };
}
