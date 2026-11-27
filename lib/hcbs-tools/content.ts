import core from '@/data/hcbs-tools/hcbs-core.json';
import context from '@/data/hcbs-tools/hcbs-context.json';

export type Rating = { id: string; label: string; options: string[] };
export type Field = { id: string; label: string; hint: string };
export type HcbsTool = {
  id: string; number: string; title: string; subtitle: string; frameworkBadge: string;
  scenarioTitle: string; scenarioText: string; steps: string[]; ratingsLabel: string; ratings: Rating[];
  fields: Field[]; sample: Record<string, unknown> & { ratings: Record<string, string> };
  equityClasBridge: string; reflections: string[]; scopeClarity: string[];
  askDrafts: { label: string; draft: string }[]; sources: { title: string; url: string; note: string }[];
};
export type Finder = { id: string; label: string; situation: string; aim: string; title: string; toolKey: string; why: string; pairing: string };

export const HCBS_TOOLS = core.tools as unknown as HcbsTool[];
export const FINDER = core.finder as unknown as Finder[];
export const ROLES = core.roles as { id: string; label: string; guidance: string }[];
export const SAMPLES = core.samples as unknown as Record<'statute' | 'jargon', { audience: string; constraints: string; text: string; human: string }>;
export const CONTEXT = context;

/** Short names used in navigation. */
export const SHORT: Record<string, string> = {
  options: 'Options and scope', continuity: 'Continuity safeguards', burden: 'Administrative burden',
  funnel: 'Service pathway funnel', readiness: 'Partner readiness', accountability: 'Models and accountability',
};

/** The default stages of the service pathway in Tool 4. */
export const FUNNEL_STAGES = ['Enrolled', 'Plan includes goal', 'Service authorized', 'Service used 90 days', 'Outcome reached'];

/** An Ask link with an editable draft. Ask shows the draft for review before anything is sent. */
export const askHref = (draft: string) => `/ask?draft=${encodeURIComponent(draft.slice(0, 3800))}`;
