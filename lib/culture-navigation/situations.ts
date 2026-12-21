import { DSD_RESISTANCE } from "./resistance-dsd.ts";
import { DHS_RESISTANCE } from "./resistance-dhs.ts";
import type { Situation } from "./model.ts";
import { CORE_SITUATIONS } from "./core.ts";
import { FOLDED_SITUATIONS } from "./folded.ts";

/** Every authored situation. These are the quality anchor for generated ones: the same checks run on both. */
export const SITUATIONS: Situation[] = [...CORE_SITUATIONS, ...FOLDED_SITUATIONS, ...DSD_RESISTANCE, ...DHS_RESISTANCE];
export function situationById(id: string) { return SITUATIONS.find(s => s.id === id); }
/** The situations that fit an application's work. */
export function situationsFor(unit: "dsd" | "dhs"): Situation[] { return SITUATIONS.filter(s => !s.units || s.units.includes(unit)); }
