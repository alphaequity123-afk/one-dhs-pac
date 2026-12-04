/**
 * Culture Simulator: practice scenarios built on the branching training engine and the community briefs.
 * Each scenario opens with an interpretation step (what do you think is happening?), plays out as a branching
 * simulation with coaching, connects to community briefs as questions to prepare (never predictions about a
 * person), shows the same moment with a different person, and ends with reflection. Nothing is scored or kept.
 */
import { z } from "zod";
import { CheckSchema, SimulationSchema } from "../trainings/schema.ts";
import data from "../../data/simulator/scenarios.json" with { type: "json" };

const id = z.string().regex(/^[a-z0-9][a-z0-9-]*$/).max(120);
const text = z.string().min(1).max(2000);

export const ScenarioSchema = z.object({
  id,
  /** The applications that list this scenario, first one leading. */
  units: z.array(z.enum(["dhs", "dsd"])).min(1),
  skills: z.array(z.string().min(1).max(80)).min(1).max(4),
  setting: z.string().min(1).max(80),
  minutes: z.number().int().min(5).max(30),
  interpret: CheckSchema.omit({ id: true }).extend({ situation: text }),
  simulation: SimulationSchema,
  briefs: z.array(z.object({ href: z.string().regex(/^\/r\/[a-z0-9-]+$/), title: z.string().min(1).max(160), note: text }).strict()).min(1).max(4),
  another_person: z.object({ intro: z.string().min(1).max(160), text }).strict(),
  reflect: text,
}).strict();

export type Scenario = z.infer<typeof ScenarioSchema>;

export const SCENARIOS: Scenario[] = z.array(ScenarioSchema).parse(data);

export function scenario(slug: string): Scenario | undefined {
  return SCENARIOS.find(s => s.id === slug);
}

/** Scenarios for an application: those it leads first, then the rest it lists. */
export function scenariosFor(unit: "dhs" | "dsd"): Scenario[] {
  const listed = SCENARIOS.filter(s => s.units.includes(unit));
  return [...listed.filter(s => s.units[0] === unit), ...listed.filter(s => s.units[0] !== unit)];
}

export const SKILLS = [...new Set(SCENARIOS.flatMap(s => s.skills))].sort();
