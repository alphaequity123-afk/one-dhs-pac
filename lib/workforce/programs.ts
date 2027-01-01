import inventory from "../../data/workforce/programs-services.json" with { type: "json" };
import { AREAS } from "./areas.ts";

/**
 * DHS programs and services by area (data/workforce/programs-services.json): a working inventory built from public
 * DHS pages to route staff to learning. It is not an official program list or organization chart. Programs that
 * moved out of DHS are listed in the file's notInDhs and never offered here.
 */
export type Program = {
  id: string;
  name: string;
  areaId: string;
  description: string;
  sourceUrl: string;
  decisions: string[];
  decisionKinds: string[];
  resources: string[];
  hcbs?: boolean;
  areaInferred?: boolean;
  note?: string;
};

export const PROGRAMS = inventory.programs as Program[];
export const programById = (id: string | null | undefined): Program | undefined => (id ? PROGRAMS.find(p => p.id === id) : undefined);

/** Areas in their usual order, each with its programs; areas named in `first` come first. */
export function programsByArea(first: string[] = []): { id: string; title: string; programs: Program[] }[] {
  const rank = (id: string) => (first.includes(id) ? first.indexOf(id) : first.length);
  return AREAS.map((a, i) => ({ id: a.id as string, title: a.title as string, i, programs: PROGRAMS.filter(p => p.areaId === a.id) }))
    .filter(a => a.programs.length)
    .sort((a, b) => rank(a.id) - rank(b.id) || a.i - b.i)
    .map(({ id, title, programs }) => ({ id, title, programs }));
}

/**
 * Short names people use for a program, matched as whole words in a question. Names in brackets in the inventory
 * (CADI, CFSS…) are added automatically; these are the ones the inventory does not spell out.
 */
const EXTRA_ALIASES: Record<string, string[]> = {
  'strategy-performance':['office of strategy and solutions','office of strategy and performance','office of strategy and strategic performance','business solutions office','oss'],
  "hcbs-disability-waivers": ["disability waiver", "disability waivers", "hcbs waiver", "hcbs waivers"],
  "cadi-waiver": ["cadi"],
  "bi-waiver": ["brain injury waiver", "bi waiver"],
  "cac-waiver": ["community alternative care"],
  "dd-waiver": ["dd waiver", "developmental disabilities waiver"],
  "waiver-reimagine": ["waiver reimagine", "disability waiver program"],
  "person-centered-practices": ["person centered planning", "person centered practice", "person centered practices"],
  "informed-choice": ["informed choice"],
  "mnchoices": ["mnchoices"],
  "community-based-services-manual": ["community based services manual", "cbsm"],
  "employment-services": ["employment first"],
  "elderly-waiver": ["elderly waiver"],
  "alternative-care": ["alternative care program"],
  "housing-support": ["housing support"],
  "minnesotacare": ["minnesotacare"],
  "medical-assistance": ["medical assistance", "medicaid"],
  "evv": ["electronic visit verification"],
  "cfss": ["pca", "personal care assistance"],
  "dwrs": ["rate system", "waiver rates"],
};

const words = (text: string) => ` ${text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;
const bracketed = (name: string) => [...name.matchAll(/\(([^)]+)\)/g)].flatMap(m => m[1].split(/\s*(?:,| and | or )\s*/)).filter(a => /^[A-Z][A-Za-z/-]{2,}$/.test(a.trim()));

export const PROGRAM_ALIASES: Record<string, string[]> = Object.fromEntries(PROGRAMS.map(p => [p.id, [
  ...new Set([...bracketed(p.name), ...(EXTRA_ALIASES[p.id] ?? [])].map(a => words(a).trim()).filter(a => a.length > 1)),
]]));

/** Programs a question names, at most two. A program tied to the page the person is on is preferred. */
export function matchPrograms(question: string, preferred: string[] = []): Program[] {
  const haystack = words(question);
  const named = PROGRAMS.filter(p => PROGRAM_ALIASES[p.id].some(alias => haystack.includes(` ${alias} `)));
  return [...named].sort((a, b) => Number(preferred.includes(b.id)) - Number(preferred.includes(a.id))).slice(0, 2);
}
