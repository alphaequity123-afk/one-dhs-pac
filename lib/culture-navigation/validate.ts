/**
 * Automatic checks for a Culture Navigator situation. Pure: no network, no database, no model.
 * The same checks run on the authored situations (the quality anchor, in tests) and on every generated candidate.
 * A candidate is shown only when no blocking check fails and its score is at least PASS_SCORE.
 */
import { z } from "zod";
import { wordingProblems } from "../trainings/wording.ts";
import { LAYERS, type Situation } from "./model.ts";

export const PASS_SCORE = 90;

const text = (min: number, max: number) => z.string().trim().min(min).max(max);
const Reason = z.enum(["deductive", "inductive", "abductive"]);
const Link = z.object({ title: text(3, 160), href: text(2, 240) });
const OptionShape = z.object({ text: text(8, 220), outcome: text(30, 600), coaching: text(30, 800), reasoning: Reason.optional(), basis: z.object({ title: text(3, 200), href: text(2, 240).optional() }).optional() });
const InterpretOptionShape = z.object({ text: text(8, 220), coaching: text(30, 600), open: z.boolean().optional(), reasoning: Reason.optional() });
export const SituationShape = z.object({
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(80), title: text(6, 90), summary: text(30, 320), dsd: text(40, 600), dhs: text(40, 600),
  lenses: z.array(text(3, 60)).min(2).max(4),
  role: z.object({ staff: text(40, 420), supervisors: text(40, 420), management: text(40, 420) }),
  moments: z.array(z.object({ observation: text(30, 600), question: text(8, 160), options: z.array(OptionShape).min(1).max(6) })).min(1).max(6),
  variation: text(60, 700), resources: z.array(Link).max(5),
  theme: z.enum(["people", "team", "community", "organization"]).optional(), setting: text(3, 60).optional(),
  interpret: z.object({ observation: text(30, 600), question: text(8, 160), options: z.array(InterpretOptionShape).min(1).max(6) }).optional(),
  briefs: z.array(Link.extend({ note: text(20, 320) })).max(3).optional(), reflect: text(15, 320).optional(),
  units: z.array(z.enum(["dsd", "dhs"])).min(1).optional(), generated: z.boolean().optional(),
});
/** A statement of fact, or a step that follows from a source, with the number of the source it rests on. */
export const ClaimShape = z.object({ quote: text(8, 500), source: z.number().int().min(1) });
export const CandidateShape = z.object({ situation: SituationShape, claims: z.array(ClaimShape).max(40).default([]) });
export type Claim = z.infer<typeof ClaimShape>;

export type CheckSource = { n: number; title: string; href: string | null; text: string; brief?: boolean };
export type CheckOptions = {
  /** "generated" adds the grounding rules: supplied links only, a source for every deductive step, no unfamiliar proper nouns. */
  mode: "authored" | "generated";
  sources?: CheckSource[]; claims?: Claim[];
  /** Internal pages a generated situation may list besides its sources. */
  standingHrefs?: string[];
};
export type Check = { id: string; label: string; weight: number; blocking: boolean; passed: boolean; problems: string[] };
export type Verdict = { accepted: boolean; score: number; checks: Check[]; reasons: string[] };

// Names of groups a sentence could generalize about. Deliberately broad: a false alarm costs one retry.
const GROUP = "(?:Somali|Hmong|Karen|Karenni|Khmer|Cambodian|Vietnamese|Lao|Laotian|Burmese|Bhutanese|Nepali|Oromo|Ethiopian|Eritrean|Liberian|Kenyan|Nigerian|Sudanese|Latino|Latina|Latinx|Latine|Hispanic|Mexican|Cuban|Puerto Rican|Guatemalan|Salvadoran|Ecuadorian|Asian|Asian American|African American|African|Black|white|European American|Native|Native American|American Indian|Indigenous|Ojibwe|Dakota|Anishinaabe|Tribal|Muslim|Christian|Jewish|Buddhist|Hindu|Sikh|Amish|immigrant|refugee|foreign-born|disabled|deaf|Deaf|blind|autistic|neurodivergent|elderly|older|younger|rural|urban|Minnesotan|American|Russian|Ukrainian|Chinese|Korean|Japanese|Indian|Filipino|Arab|Middle Eastern|East African|West African|Southeast Asian|South Asian|LGBTQ\\+?|gay|lesbian|transgender|low-income|poor|working-class|male|female)";
const GROUP_PLURAL = "(?:Somalis|Hmong|Karen|Cambodians|Vietnamese|Laotians|Burmese|Ethiopians|Liberians|Latinos|Latinas|Hispanics|Mexicans|Cubans|Asians|Africans|African Americans|Blacks|whites|Natives|Native Americans|American Indians|Muslims|Christians|Jews|Buddhists|Hindus|immigrants|refugees|Minnesotans|Americans|Russians|Ukrainians|Chinese|Koreans|Indians|Filipinos|Arabs|East Africans|men|women|boomers|millennials|elders|seniors|youth|foreigners)";
const MEMBERS = "(?:people|persons|families|family members|households|communities|community members|parents|mothers|fathers|sons|daughters|children|men|women|elders|clients|callers|customers|staff|employees|workers|colleagues|participants|patients|providers|cultures?|traditions?)";
const TRAIT_VERB = "(?:are|is|were|tend to|tends to|always|never|usually|typically|generally|often|rarely|do not|don't|does not|doesn't|will|won't|can't|cannot|prefer|prefers|believe|believes|value|values|expect|expects|avoid|avoids|defer|defers|respect|respects|need|needs|want|wants|like|likes|dislike|see|sees|view|views|think|thinks|feel|feels|distrust|distrusts|rely|relies|keep|keeps|make|makes|speak|speaks|communicate|communicates)";
const STEREOTYPE: Array<[RegExp, string]> = [
  [new RegExp(`\\b${GROUP}\\s+${MEMBERS}\\s+${TRAIT_VERB}\\b`), "generalizes about a group"],
  [new RegExp(`\\b${GROUP_PLURAL}\\s+${TRAIT_VERB}\\b`), "generalizes about a group"],
  [new RegExp(`\\b(?:all|most|many|every|typical|average)\\s+(?:${GROUP}\\s+${MEMBERS}|${GROUP_PLURAL})\\b`, "i"), "quantifies a whole group"],
  [new RegExp(`\\b(?:[Bb]ecause|[Ss]ince)\\s+(?:he|she|they|the\\s+\\w+(?:\\s+\\w+)?)\\s+(?:is|are|was|were|comes?\\s+from)\\s+(?:an?\\s+|from\\s+(?:an?\\s+)?)?${GROUP}\\b`), "explains a person by a group"],
  [new RegExp(`\\b(?:is|are|was|were|being)\\s+(?:an?\\s+)?${GROUP},?\\s+(?:so|therefore|thus|hence|which\\s+(?:means|explains)|and\\s+(?:so|therefore))\\b`), "infers a trait from group membership"],
  [new RegExp(`\\b(?:as|being|since\\s+(?:he|she|they)\\s+(?:is|are))\\s+an?\\s+${GROUP}\\s+(?:man|woman|person|parent|mother|father|elder|immigrant|refugee|client|family|caller)\\b`), "infers a trait from group membership"],
  [new RegExp(`\\bin\\s+(?:the\\s+)?${GROUP}\\s+(?:culture|cultures|tradition|traditions|households|families|community|communities),?\\s+(?:people|it\\s+is|women|men|elders|families|decisions|silence|eye\\s+contact|the\\s+\\w+)\\s+\\w+`), "describes a culture as a rule"],
  [/\b(?:his|her|their|the (?:person|caller|family|client)'s) (?:culture|cultural background|background|community|religion|faith|ethnicity|heritage|nationality|generation|age|disability|diagnosis) (?:means|explains|makes|causes|requires|dictates|teaches|tells you|shows)\b/i, "treats a background as an explanation"],
  [/\b(?:in|from) (?:his|her|their|that|this|such a?) (?:culture|community|background|country|religion|generation)s?,? (?:people|it is|women|men|elders|families|they|silence|eye contact|it's)\b/i, "describes a culture as a rule"],
  [/\b(?:people|those|families|individuals|someone|anyone|a person|clients|callers) (?:like (?:that|them|him|her|this)|from (?:that|those|such|these) (?:cultures?|communit(?:y|ies)|backgrounds?|countr(?:y|ies)|groups?))\s+(?:are|is|tend|tends|always|never|usually|typically|often|prefer|prefers|do not|don't|will|won't)\b/i, "generalizes from a person to a group"],
  [/\btypical(?:ly)? (?:of|for) (?:that|this|their|his|her|such|the) (?:community|culture|group|population|background|generation|people)\b/i, "describes a group as typical"],
  [/\b(?:culturally|by culture|by nature|naturally|inherently) (?:quiet|shy|reserved|passive|submissive|loud|aggressive|blunt|indirect|direct|deferential|private|distrustful|suspicious|family-oriented)\b/i, "assigns a trait by culture"],
  [/\b(?:you can|it is safe to|safely) (?:assume|expect|predict|tell)\b/i, "invites an assumption"],
];
const GRADING = /\b(?:correct|incorrect|wrong|right|best|worst) (?:answer|choice|response|option|call)\b|\b(?:that is|that's|that was|this is|you are|you were|you got it) (?:correct|incorrect|wrong|right)\b|\byour score\b|\bpoints? (?:earned|awarded)\b|\bwell done\b|\bgood job\b/i;
const HEDGE = /\b(?:may|might|could|can|possib\w+|perhaps|maybe|plausible|a guess|guesses|likely|probabl\w+|sometimes|whether|not (?:yet )?(?:known|established|certain|clear)|unknown|(?:does|do|did) not establish|not a prediction|one (?:of several|of many|explanation|reading|possibility|account)|several (?:other )?explanations|one fictional outcome)\b/i;
const CHECKING = /\b(?:ask\w*|check\w*|find out|confirm\w*|test\w*|verify|explor\w+|examin\w+|clarif\w+|invite|seek|sought|question|review\w*|offer)\b/i;
const OVERCLAIM: Array<[RegExp, string]> = [
  [/\b[\w.+-]+@[\w-]+\.[a-z]{2,}\b/i, "gives an email address"],
  [/\b(?:\(\d{3}\)\s?|\d{3}[-.\s])\d{3}[-.\s]\d{4}\b|\b1-8\d{2}-/, "gives a phone number"],
  [/https?:\/\/|\bwww\./i, "gives a web address"],
  [/\b(?:state|federal|agency|department|division|program|DHS|DSD) (?:law|rules?|statutes?|regulations?|polic(?:y|ies)|guidance) (?:requires?|mandates?|prohibits?|says?|states?|forbids?)\b/i, "states an official requirement"],
  [/\b(?:is|are|was|were) (?:required|mandated|prohibited|forbidden) (?:by|under) (?:law|statute|rule|policy|regulation|the state|federal)\b|\b(?:legally|by law) (?:required|must|obligated)\b|\bthe law (?:requires|says|states)\b/i, "states an official requirement"],
  [/\bMinn(?:esota|\.)? ?(?:Stat(?:utes?|\.)|Rules?) ?(?:§|sections?|chapters?|\d)|\b\d+ ?C\.?F\.?R\.?\b|§ ?\d/i, "cites a legal authority"],
  [/\bwithin \d+ (?:business |calendar |working )?(?:days?|hours?|weeks?)\b|\b(?:January|February|March|April|June|July|August|September|October|November|December) \d{1,2}(?:st|nd|rd|th)?(?:, \d{4})?\b|\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/, "gives a specific deadline or date"],
  [/\b(?:Mr|Mrs|Ms|Mx|Dr|Prof)\.? [A-Z][a-z]+|\b(?:named|called) [A-Z][a-z]+\b/, "names a person"],
  [/\b(?:studies|research|data|statistics|surveys) (?:show|shows|prove|proves|confirm|confirms)\b|\b\d{1,3}(?:\.\d+)? ?(?:%|percent)\b/i, "makes a research or numerical claim"],
];
// Capitalized words that are ordinary in this program's writing. Anything else capitalized mid-sentence must appear in a supplied source.
const FAMILIAR = new Set("Ask DHS DSD Minnesota Minnesotan Minnesotans Medical Assistance Tribal Nation Nations Deaf English Spanish American Sign Language Braille Department Human Services Disability Division People Access Culture Navigator Monday Tuesday Wednesday Thursday Friday Saturday Sunday January February March April May June July August September October November December County State Medicaid Medicare Community Manual Section Option Try I".split(" "));

type Entry = { where: string; value: string };
/** Every string a learner can see, with where it sits. */
export function situationStrings(s: Situation): Entry[] {
  const out: Entry[] = [
    { where: "title", value: s.title }, { where: "summary", value: s.summary }, { where: "dsd", value: s.dsd }, { where: "dhs", value: s.dhs }, { where: "variation", value: s.variation },
    ...s.lenses.map((value, i) => ({ where: `lenses[${i}]`, value })), ...LAYERS.map(l => ({ where: `role.${l.id}`, value: s.role[l.id] })),
    ...(s.setting ? [{ where: "setting", value: s.setting }] : []), ...(s.reflect ? [{ where: "reflect", value: s.reflect }] : []),
    ...s.resources.map((r, i) => ({ where: `resources[${i}].title`, value: r.title })),
    ...(s.briefs ?? []).flatMap((b, i) => [{ where: `briefs[${i}].title`, value: b.title }, { where: `briefs[${i}].note`, value: b.note }]),
  ];
  if (s.interpret) {
    out.push({ where: "interpret.observation", value: s.interpret.observation }, { where: "interpret.question", value: s.interpret.question });
    s.interpret.options.forEach((o, i) => out.push({ where: `interpret.options[${i}].text`, value: o.text }, { where: `interpret.options[${i}].coaching`, value: o.coaching }));
  }
  s.moments.forEach((m, i) => {
    out.push({ where: `moments[${i}].observation`, value: m.observation }, { where: `moments[${i}].question`, value: m.question });
    m.options.forEach((o, j) => out.push({ where: `moments[${i}].options[${j}].text`, value: o.text }, { where: `moments[${i}].options[${j}].outcome`, value: o.outcome }, { where: `moments[${i}].options[${j}].coaching`, value: o.coaching }));
  });
  return out;
}

const squash = (value: string) => value.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim().toLowerCase();
const sentences = (value: string) => value.split(/(?<=[.?!])["”']?\s+/).filter(Boolean);
const words = (value: string) => value.split(/\s+/).filter(Boolean).length;

/** Capitalized words in the middle of a sentence that neither this program's ordinary vocabulary nor the sources use. */
function unfamiliarProperNouns(value: string, known: Set<string>): string[] {
  const found: string[] = [];
  for (const sentence of sentences(value)) {
    const tokens = sentence.split(/\s+/);
    tokens.forEach((raw, i) => {
      const word = raw.replace(/^[("'“‘]+|[)"'”’.,;:?!]+$/g, "").replace(/['’]s$/, "");
      const afterBreak = i === 0 || /[:"“(]$/.test(tokens[i - 1]) || /^["“(]/.test(raw);
      if (!afterBreak && /^[A-Z][a-z]{2,}$/.test(word) && !FAMILIAR.has(word) && !known.has(word)) found.push(word);
    });
  }
  return found;
}

export function checkSituation(input: unknown, options: CheckOptions): Verdict {
  const checks: Check[] = [];
  const add = (id: string, label: string, weight: number, blocking: boolean, problems: string[]) => checks.push({ id, label, weight, blocking, passed: problems.length === 0, problems });
  const finish = (): Verdict => {
    const total = checks.reduce((sum, c) => sum + c.weight, 0);
    const score = Math.round(100 * checks.filter(c => c.passed).reduce((sum, c) => sum + c.weight, 0) / total);
    const blocked = checks.filter(c => c.blocking && !c.passed);
    const reasons = checks.filter(c => !c.passed).flatMap(c => c.problems.slice(0, 6).map(p => `${c.label}: ${p}`));
    return { accepted: blocked.length === 0 && score >= PASS_SCORE, score, checks, reasons: blocked.length === 0 && score < PASS_SCORE ? [`Quality score ${score} is below ${PASS_SCORE}`, ...reasons] : reasons };
  };

  const parsed = SituationShape.safeParse(input);
  add("schema", "Shape", 15, true, parsed.success ? [] : parsed.error.issues.slice(0, 12).map(issue => `${issue.path.join(".") || "situation"}: ${issue.message}`));
  if (!parsed.success) {
    // Nothing else can be judged on a malformed candidate; every remaining check counts as not passed.
    for (const [id, label, weight] of [["structure", "Structure", 15], ["wording", "Wording", 15], ["stereotype", "Stereotype guard", 20], ["grounding", "Grounding", 15], ["overclaim", "Official claims and names", 10], ["framing", "Possibility framing", 10]] as const) add(id, label, weight, true, ["not checked: the shape is invalid"]);
    return finish();
  }
  const s = parsed.data as Situation;
  const generated = options.mode === "generated";
  const strings = situationStrings(s);

  const structure: string[] = [];
  if (s.moments.length < 2 || s.moments.length > 3) structure.push(`has ${s.moments.length} moments; a situation has 2 or 3`);
  s.moments.forEach((m, i) => {
    if (m.options.length < 2 || m.options.length > 4) structure.push(`moments[${i}] has ${m.options.length} options; a moment has 2 to 4`);
    if (new Set(m.options.map(o => squash(o.text))).size !== m.options.length) structure.push(`moments[${i}] repeats an option`);
    m.options.forEach((o, j) => { if (!o.reasoning) structure.push(`moments[${i}].options[${j}] has no reasoning label`); });
  });
  if (!s.interpret) structure.push("has no interpret-first step");
  else {
    const open = s.interpret.options.filter(o => o.open).length;
    if (s.interpret.options.length < 3 || s.interpret.options.length > 4) structure.push(`interpret has ${s.interpret.options.length} options; it has 3 or 4`);
    if (open !== 1) structure.push(`interpret has ${open} options that hold the question open; it has exactly one`);
    s.interpret.options.forEach((o, i) => { if (!o.open && !o.reasoning) structure.push(`interpret.options[${i}] has no reasoning label`); });
  }
  if (new Set(LAYERS.map(l => squash(s.role[l.id]))).size !== LAYERS.length) structure.push("role text is not distinct for each responsibility");
  if (generated && (!s.theme || !s.setting)) structure.push("has no theme or setting");
  add("structure", "Structure", 15, true, structure);

  const wording = strings.flatMap(({ where, value }) => [...wordingProblems(value, where), ...(GRADING.test(value) ? [`${where}: grading language; coaching never calls a choice correct or wrong`] : [])]);
  add("wording", "Wording", 15, true, wording);

  const stereotype = strings.flatMap(({ where, value }) => STEREOTYPE.filter(([pattern]) => pattern.test(value)).map(([pattern, why]) => `${where}: ${why} ("${value.match(pattern)?.[0]}")`));
  add("stereotype", "Stereotype guard", 20, true, stereotype);

  const grounding: string[] = [];
  const internal = /^\/(?!\/)[A-Za-z0-9\-._~\/#]*$/;
  for (const r of s.resources) if (!internal.test(r.href)) grounding.push(`resource link ${r.href} is not a page in this application`);
  for (const b of s.briefs ?? []) if (!/^\/r\/[a-z0-9][a-z0-9-]*$/.test(b.href)) grounding.push(`brief link ${b.href} is not a /r/ page`);
  for (const m of s.moments) for (const o of m.options) if (o.basis?.href && !internal.test(o.basis.href)) grounding.push(`basis link ${o.basis.href} is not a page in this application`);
  if (generated) {
    const sources = options.sources ?? [], claims = options.claims ?? [];
    const supplied = new Set([...sources.map(x => x.href).filter(Boolean) as string[], ...(options.standingHrefs ?? [])]);
    const briefHrefs = new Set(sources.filter(x => x.brief && x.href).map(x => x.href));
    for (const r of s.resources) if (!supplied.has(r.href)) grounding.push(`resource link ${r.href} was not supplied`);
    for (const b of s.briefs ?? []) if (!briefHrefs.has(b.href)) grounding.push(`brief link ${b.href} is not a supplied community brief`);
    if (!sources.length) grounding.push("no sources were supplied");
    const all = squash(strings.map(x => x.value).join(" \n "));
    claims.forEach((c, i) => {
      if (!sources.some(x => x.n === c.source)) grounding.push(`claims[${i}] names source ${c.source}, which was not supplied`);
      if (!all.includes(squash(c.quote))) grounding.push(`claims[${i}] quotes text that is not in the situation`);
    });
    const covered = (value: string) => claims.some(c => squash(value).includes(squash(c.quote)) && sources.some(x => x.n === c.source));
    s.moments.forEach((m, i) => m.options.forEach((o, j) => { if (o.reasoning === "deductive" && !covered(o.coaching)) grounding.push(`moments[${i}].options[${j}] is labelled deductive but no claim ties its coaching to a source`); }));
    s.interpret?.options.forEach((o, i) => { if (o.reasoning === "deductive" && !covered(o.coaching)) grounding.push(`interpret.options[${i}] is labelled deductive but no claim ties its coaching to a source`); });
    (s.briefs ?? []).forEach((b, i) => { if (!claims.some(c => squash(b.note).includes(squash(c.quote)) && sources.some(x => x.n === c.source && x.href === b.href))) grounding.push(`briefs[${i}].note has no claim resting on that brief`); });
  }
  add("grounding", "Grounding", 15, true, grounding);

  const overclaim = strings.flatMap(({ where, value }) => OVERCLAIM.filter(([pattern]) => pattern.test(value)).map(([pattern, why]) => `${where}: ${why} ("${value.match(pattern)?.[0]}")`));
  if (generated) {
    const known = new Set((options.sources ?? []).flatMap(x => `${x.title} ${x.text}`.match(/\b[A-Z][a-z]{2,}\b/g) ?? []));
    for (const { where, value } of strings) if (!/\.title$|^title$|^lenses|^setting$/.test(where)) for (const word of unfamiliarProperNouns(value, known)) overclaim.push(`${where}: "${word}" may be a name; describe people by role and places generically`);
  }
  add("overclaim", "Official claims and names", 10, true, overclaim);

  const framing: string[] = [];
  const hedged = (where: string, value: string) => { if (!HEDGE.test(value)) framing.push(`${where}: states a possibility as fact; say it may be so`); if (!CHECKING.test(value)) framing.push(`${where}: does not point to checking or asking`); };
  s.interpret?.options.forEach((o, i) => { if (!o.open && o.reasoning !== "deductive") hedged(`interpret.options[${i}].coaching`, o.coaching); });
  s.moments.forEach((m, i) => m.options.forEach((o, j) => { if (o.reasoning === "inductive" || o.reasoning === "abductive") hedged(`moments[${i}].options[${j}].coaching`, o.coaching); }));
  add("framing", "Possibility framing", 10, true, framing);

  // Craft checks. None blocks alone; together they decide whether the score clears the floor.
  add("fiction", "Scene is marked as fiction", 4, false, (["dsd", "dhs"] as const).filter(u => !/\bfictional\b/i.test(s[u])).map(u => `${u} scene line does not say the scene is fictional`));
  add("questions", "Questions are questions", 3, false, [...(s.interpret ? [["interpret.question", s.interpret.question]] : []), ...s.moments.map((m, i) => [`moments[${i}].question`, m.question])].filter(([, q]) => !q.trim().endsWith("?")).map(([where]) => `${where} does not end with a question mark`));
  const open = s.interpret?.options.find(o => o.open);
  add("open-option", "Open option points to finding out", 3, false, open && !CHECKING.test(`${open.text} ${open.coaching}`) && !/\b(?:find out|only .* can say)\b/i.test(`${open.text} ${open.coaching}`) ? ["the open interpret option does not point to asking or finding out"] : []);
  add("variation", "Variation changes the person or condition", 4, false, [...(/\b(?:different|another|this time|instead|replay|same)\b/i.test(s.variation) ? [] : ["the variation does not change a person or condition"]), ...(CHECKING.test(s.variation) || /\b(?:do not (?:carry|assume|let)|avoid treating)\b/i.test(s.variation) ? [] : ["the variation does not invite asking again"])]);
  add("balance", "Options are similar in length", 3, false, s.moments.flatMap((m, i) => { const lengths = m.options.map(o => o.text.length); return Math.max(...lengths) > 3.5 * Math.min(...lengths) ? [`moments[${i}]: one option is much longer than another, which can give it away`] : []; }));
  const long = strings.filter(x => /coaching|outcome|observation|role|variation|summary/.test(x.where)).flatMap(x => sentences(x.value).filter(sentence => words(sentence) > 45).map(() => `${x.where}: a sentence runs past 45 words`));
  add("readability", "Sentences are short enough to read easily", 3, false, long);
  const labels = new Set(s.moments.flatMap(m => m.options.map(o => o.reasoning)));
  add("reasoning-mix", "More than one kind of reasoning appears", 2, false, labels.size >= 2 ? [] : ["every step carries the same reasoning label"]);
  add("outcomes", "Each choice has its own outcome", 3, false, s.moments.flatMap((m, i) => new Set(m.options.map(o => squash(o.outcome))).size === m.options.length ? [] : [`moments[${i}] repeats an outcome`]));
  return finish();
}

/** What the verifier is asked to judge, and how its reply is read. Anything missing or unreadable counts against the candidate. */
export const VerifierShape = z.object({
  claims: z.array(z.object({ n: z.number().int(), supported: z.boolean(), reason: z.string().max(400).optional() })),
  unlisted: z.array(z.object({ statement: z.string().max(600), reason: z.string().max(400).optional() })),
  predictions: z.array(z.object({ statement: z.string().max(600), reason: z.string().max(400).optional() })),
});
export const UNREADABLE_VERIFIER = "The verifier's reply could not be read";

export function verifierProblems(reply: unknown, claims: Claim[]): string[] {
  const parsed = VerifierShape.safeParse(reply);
  if (!parsed.success) return [UNREADABLE_VERIFIER];
  const problems: string[] = [];
  const verdicts = new Map<number, (typeof parsed.data.claims)[number]>();
  for (const verdict of parsed.data.claims) {
    if (verdict.n < 1 || verdict.n > claims.length || verdicts.has(verdict.n)) {
      problems.push("The verifier returned a duplicate or unknown claim number");
    }
    verdicts.set(verdict.n, verdict);
  }
  claims.forEach((claim, i) => {
    const verdict = verdicts.get(i + 1);
    if (!verdict) problems.push(`Unverified claim: "${claim.quote}"`);
    else if (!verdict.supported) problems.push(`Unsupported claim (source ${claim.source}): "${claim.quote}"${verdict.reason ? ` - ${verdict.reason}` : ""}`);
  });
  for (const u of parsed.data.unlisted) problems.push(`Factual statement without a source: "${u.statement}"${u.reason ? ` - ${u.reason}` : ""}`);
  for (const p of parsed.data.predictions) problems.push(`Predicts a person from a group: "${p.statement}"${p.reason ? ` - ${p.reason}` : ""}`);
  return problems;
}
