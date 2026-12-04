/**
 * Stand-ins for the model and the knowledge base, so the generation pipeline can be exercised without credentials:
 * in unit tests, and with `node scripts/culture-navigator/sample.ts --fake`.
 */
import type { Situation } from "./model.ts";
import { SITUATIONS } from "./situations.ts";
import type { GenerateSource, Model } from "./generate.ts";
import type { Claim } from "./validate.ts";

export function fakeSources(): GenerateSource[] {
  return [
    { n: 1, title: "Using Community Briefs Well: Questions, Not Descriptions", href: "/r/gc-using-community-briefs", text: "The program's Minnesota community briefs are tools for asking better questions, not descriptions of people. Rewrite key statements as questions for the person or a partner. Use briefs to prepare questions for partners." },
    { n: 2, title: "Community Engagement With an Honest Account of Influence", href: "/r/community-engagement-with-an-honest-account-of-influence", text: "Engagement is a relationship with a purpose, not simply a meeting or a list of names. People deserve to know what they are being asked to contribute and what can change as a result. Explain how input affected the choice and what could not change." },
    { n: 3, title: "Vietnamese Minnesotans: disability and access", href: "/r/community-vietnamese--disability-and-access", brief: true, text: "The sources we read say little about who makes decisions in Vietnamese American families with disabled members. Ask the person. Who usually helps make decisions, and who do you want involved in this one?" },
  ];
}

/** A candidate that passes every check: an authored situation re-set with supplied links, one sourced deductive step and one brief. */
export function goodCandidate(sources: GenerateSource[] = fakeSources()): { situation: Situation; claims: Claim[] } {
  const base = structuredClone(SITUATIONS.find(s => s.id === "the-quiet-listening-session")!);
  const deductive = "People deserve to know what they are being asked to contribute and what can change as a result.";
  const note = "Says the sources it read say little about who makes decisions in families with disabled members, and advises asking the person.";
  const situation: Situation = {
    ...base, id: "a-quiet-room", title: "A quiet room", units: undefined,
    moments: base.moments.map(m => ({ ...m, options: m.options.map(({ basis, ...o }) => { void basis; return o.reasoning === "deductive" ? { ...o, coaching: `${deductive} Saying plainly what is still open follows from that.` } : o; }) })),
    briefs: [{ title: sources[2].title, href: sources[2].href!, note }],
    resources: [{ title: sources[0].title, href: sources[0].href! }, { title: sources[1].title, href: sources[1].href! }],
  };
  return { situation, claims: [{ quote: deductive, source: 2 }, { quote: note, source: 3 }] };
}

const isVerifier = (instructions: string) => instructions.startsWith("You check");
export const CLEAN_VERDICT = (claims: number) => ({ claims: Array.from({ length: claims }, (_, i) => ({ n: i + 1, supported: true })), unlisted: [], predictions: [] });

/**
 * A model that replies with the given candidates in order (the last one repeats) and the given verifier verdicts.
 * `calls` records which pass each call was, so tests can count spending.
 */
export function fakeModel(candidates: unknown[], verdicts: unknown[] = []): Model & { calls: Array<"generate" | "verify">; inputs: string[] } {
  let generated = 0, verified = 0;
  const model = (async request => {
    model.inputs.push(request.input);
    if (isVerifier(request.instructions)) {
      model.calls.push("verify");
      const claims = (request.input.match(/^\d+\. \(source \d+\)/gm) ?? []).length;
      const verdict = verdicts[Math.min(verified++, verdicts.length - 1)] ?? CLEAN_VERDICT(claims);
      return typeof verdict === "string" ? verdict : JSON.stringify(verdict);
    }
    model.calls.push("generate");
    const candidate = candidates[Math.min(generated++, candidates.length - 1)];
    return typeof candidate === "string" ? candidate : JSON.stringify(candidate);
  }) as Model & { calls: Array<"generate" | "verify">; inputs: string[] };
  model.calls = []; model.inputs = [];
  return model;
}
