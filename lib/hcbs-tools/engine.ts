/**
 * The HCBS brief workbench and the calculations behind the six HCBS policy and program tools.
 * Everything here is deterministic and runs in the browser: nothing is sent or stored.
 */
import { wilson } from '@/lib/manual-companion/analysis';

export const TASK_MODES = [
  ['legislative', 'Legislative and regulatory text: scope, obligations and gaps'],
  ['synthesis', 'Evidence synthesis: what is known and what is contested'],
  ['brief', 'Five-part policy brief'],
  ['stakeholder', 'Stakeholder and delivery-model response map'],
  ['ria', 'Regulatory and operational impact assessment'],
  ['comparative', 'Comparison with other jurisdictions'],
  ['consultation', 'Public consultation and comment summary'],
  ['comms', 'Briefing note for a specific audience'],
  ['testimony', 'Committee testimony and likely questions'],
  ['plain', 'Plain-language public explainer'],
  ['grant', 'Grant or RFP program narrative'],
  ['meeting', 'Meeting agenda, background memo and talking points'],
] as const;

export const AUDIENCES = [
  ['executive', 'Division and ADSA decision-makers: concise and focused on tradeoffs'],
  ['leadagency', 'County, Tribal and MCO implementation partners: operational and clear about roles'],
  ['legislative', 'Legislative committee and fiscal staff: statutory authority and strength of evidence'],
  ['public', 'People receiving services, families and caregivers: warm plain language, ready for translation'],
] as const;

export const MATERIAL = [
  ['public', 'Public statute, rule, bill, report or blank template'],
  ['deidentified', 'De-identified policy or program draft with no case facts or personal details'],
  ['protected', 'Contains private client, case, health or personnel information (Minn. Stat. § 13.46)'],
] as const;

export const SOURCE_SCOPES = [
  ['mn', 'Minnesota Statutes, DHS and Olmstead', 'site:revisor.mn.gov OR site:mn.gov/dhs OR site:mn.gov/olmstead OR site:auditor.leg.state.mn.us'],
  ['federal', 'Federal Medicaid, eCFR, MACPAC and GAO', 'site:medicaid.gov OR site:ecfr.gov OR site:macpac.gov OR site:gao.gov'],
  ['academic', 'Peer-reviewed and federal evaluations', 'site:pmc.ncbi.nlm.nih.gov OR site:aspe.hhs.gov OR site:acl.gov OR site:norc.org'],
  ['peerstates', 'Other states’ HCBS waiver evaluations', 'site:.gov "1915(c)" "home and community-based" evaluation'],
] as const;

export const REVIEW_CRITERIA = [
  ['security', 'Security and data handling', ['Inputs are not retained or reused; storage location is documented', 'Public or de-identified material only', 'Unknown, or inputs are retained or reused']],
  ['compliance', 'Compliance (Minn. Stat. ch. 13, § 13.46, HIPAA where it applies)', ['Reviewed and meets the agency’s requirements', 'Cleared for public or learning material only', 'Not yet reviewed by the records or data practices contact']],
  ['verifiable', 'Verifiability', ['Links every factual claim to a primary source', 'Partial citations: needs a manual source check', 'No sources, or sources cannot be checked']],
  ['access', 'Integration and accessibility', ['Editable open or Office formats that meet WCAG 2.1 AA', 'Needs manual copying or remediation', 'Flat images or inaccessible output']],
  ['admin', 'Administration', ['Single sign-on, role permissions and audit logs', 'Browser-only, no accounts', 'Shared credentials or unlogged team access']],
  ['cost', 'Cost model', ['Included in an existing license or a capped budget', 'Bounded pilot cost, reviewed before scaling', 'Uncapped usage fees or hidden seat increases']],
  ['portable', 'Portability', ['Clean export to Word, Markdown, CSV and PDF', 'Partial text export only', 'Proprietary format that locks in institutional memory']],
  ['judgment', 'Human judgment and equity accountability', ['A named owner reviews assumptions and disparities', 'Informal peer review only', 'Output is published without a person checking it']],
] as const;

const words = (text: string) => text.split(/\s+/).filter(Boolean);
const sentencesOf = (text: string) => text.split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(Boolean);
function syllables(word: string) {
  const clean = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!clean) return 0;
  const groups = clean.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '').match(/[aeiouy]{1,2}/g);
  return groups ? groups.length : 1;
}

const PASSIVE = /\b(?:is|are|was|were|be|been|being|will be|shall be|must be)\s+(?:\w+ed|determined|established|shared|transmitted|adjusted|submitted|sent|required|authorized|given|made|taken|done|shown|known|paid|held|met)\b/gi;

export type Clarity = { words: number; sentences: number; grade: number | null; longest: number; passive: string[]; flags: string[] };

/** A plain-language and terminology check. The grade is the Flesch-Kincaid estimate, which is rough for short text. */
export function clarity(text: string, audience: string): Clarity {
  const list = words(text), sentences = sentencesOf(text);
  const count = list.length, sentenceCount = Math.max(1, sentences.length);
  const grade = count ? Math.max(1, Math.round((0.39 * (count / sentenceCount) + 11.8 * (list.reduce((sum, w) => sum + syllables(w), 0) / count) - 15.59) * 10) / 10) : null;
  const passive = text.match(PASSIVE) ?? [];
  const lower = text.toLowerCase(), flags: string[] = [];
  if (/\bregulation/.test(lower) && /\bstatute/.test(lower)) flags.push('Uses both “statute” and “regulation.” Check whether each means Minnesota Statutes, federal rule (42 CFR) or CBSM policy.');
  if (/\brules?\b/.test(lower) && /\bguidance\b/.test(lower)) flags.push('Mixes binding “rule” with advisory “guidance.” Separate what is required from what is recommended.');
  if (/\bpolicy\b/.test(lower) && /\b(statute|law)\b/.test(lower)) flags.push('Uses “policy” near “statute” or “law.” Say which one sets the requirement.');
  const over = text.match(/\b(clearly|obviously|everyone|guarantees?|always|never|all participants)\b/gi);
  if (over) flags.push(`Strong certainty words (${[...new Set(over.map(w => w.toLowerCase()))].join(', ')}). Replace them with wording the evidence supports.`);
  const dashes = (text.match(/—|--/g) ?? []).length;
  if (dashes >= 2) flags.push(`${dashes} long dashes. Splitting dash-joined clauses into short sentences reads and translates more easily.`);
  const longest = sentences.reduce((max, s) => Math.max(max, words(s).length), 0);
  if (longest > 35) flags.push(`The longest sentence has ${longest} words. Aim for 25 or fewer, especially in notices.`);
  if (audience === 'public' && grade !== null && grade > 9) flags.push(`Estimated reading grade ${grade} is above the grade 8 target for material for people receiving services and their families.`);
  const acronyms = [...new Set(text.match(/\b[A-Z]{3,6}\b/g) ?? [])].filter(a => !new RegExp(`\\(${a}\\)`).test(text));
  if (audience === 'public' && acronyms.length) flags.push(`Acronyms not spelled out: ${acronyms.slice(0, 8).join(', ')}.`);
  return { words: count, sentences: sentences.length, grade, longest, passive, flags };
}

const OBLIGATION = /\b(shall|must|may not|required|effective|maximum|minimum|no later than|section|subd\.|chapter|percent|%|\$\d|by (?:January|February|March|April|May|June|July|August|September|October|November|December) \d)/i;

export type Classified = { evidence: string[]; context: string[]; gaps: string[] };

/** Sort supplied text into stated obligations and context, and list what it does not yet address. */
export function classify(text: string): Classified {
  const evidence: string[] = [], context: string[] = [];
  for (const sentence of sentencesOf(text)) (OBLIGATION.test(sentence) ? evidence : context).push(sentence);
  const gaps: string[] = [];
  if (!text.trim()) return { evidence, context, gaps };
  if (!/\b(language|lep|translat|interpret|clas|asl)/i.test(text)) gaps.push('Language access: no plan yet for vital-document translation in the 10 primary LEP languages, ASL or interpreters.');
  if (!/\b(tribal|tribe|10\.65|county|counties|lead agenc|rural|greater minnesota)/i.test(text)) gaps.push('Local delivery: does not yet distinguish county, Tribal Nation (Minn. Stat. § 10.65) and rural provider capacity.');
  if (!/\b(appeal|exception|grievance|continuity|reassess|transition)/i.test(text)) gaps.push('Continuity: does not yet explain exception routes, reassessment triggers, or appeal and grievance rights.');
  if (!/\b(measure|metric|indicator|data|report|track)/i.test(text)) gaps.push('Outcomes: no stratified outcome measure beyond activity completion.');
  if (!/\b(cost|fiscal|budget|rate|dwrs|\$)/i.test(text)) gaps.push('Fiscal: no estimate of cost, rate effect or administrative workload.');
  return { evidence, context, gaps };
}

export type BriefInput = { task: string; audience: string; constraints: string; text: string; recommendation: string };
const label = (list: readonly (readonly string[])[], id: string) => list.find(item => item[0] === id)?.[1] ?? id;

/** A structured brief. Section 4 is always the analyst's own recommendation and is never filled in for them. */
export function brief(input: BriefInput) {
  const { evidence, context, gaps } = classify(input.text);
  const count = words(input.text).length;
  const recommendation = input.recommendation.trim() || '[For the analyst to complete: the recommended option, its feasibility and the named owner.]';
  return [
    'Policy brief (working draft)',
    `Task: ${label(TASK_MODES, input.task)}`,
    `Audience: ${label(AUDIENCES, input.audience)}`,
    `Timeline and constraints: ${input.constraints.trim() || '[Confirm timeline, authority and staffing constraints]'}`,
    '',
    '1. Summary and problem statement',
    count ? `[Inference: verify against the primary authority] This draft reviews ${count} words of supplied text to separate binding obligations from operational choices, identify implementation burdens and note missing equity and continuity safeguards.` : '[Add public or de-identified text to fill this section.]',
    '',
    '2. Obligations and evidence in the supplied text',
    ...(evidence.length ? evidence.slice(0, 8).map(s => `[Evidence: stated in the text] ${s}`) : ['[Gap] No citations, dates or required thresholds were found in the supplied text.']),
    ...(context.length ? ['', 'Context', ...context.slice(0, 4).map(s => `[Context] ${s}`)] : []),
    '',
    '3. Gaps and assumptions to check before deciding',
    ...(gaps.length ? gaps.map(g => `[Gap] ${g}`) : ['[Checked] Language access, local delivery, continuity, outcomes and fiscal effects are each mentioned. Confirm they are adequate.']),
    '',
    '4. Recommendation (the analyst’s own judgment)',
    recommendation,
    '',
    '5. Implementation and next steps',
    '- Check every citation against the primary source (revisor.mn.gov, medicaid.gov, CBSM).',
    '- Run the leading option through the Equity Analysis Toolkit if effects differ across groups, and through CLAS planning for notices and translation.',
    '- Confirm the owner, the pace for lead agencies and Tribal Nations, and a 30- and 90-day check.',
  ].join('\n');
}

/** A six-slide outline that follows the brief. */
export function deck(input: BriefInput) {
  const { evidence, gaps } = classify(input.text);
  const rec = input.recommendation.trim() || '[Analyst recommendation]';
  return [
    `Six-slide briefing outline — ${label(AUDIENCES, input.audience)}`,
    '',
    'Slide 1. The decision and why it matters now',
    `- Timeline: ${input.constraints.trim() || '[timeline and constraints]'}`,
    `- Bottom line: ${rec.slice(0, 200)}`,
    '',
    'Slide 2. What law and policy fix, and what is open to us',
    `- Binding: ${evidence[0]?.slice(0, 200) ?? '[cite the statute or CMS waiver authority]'}`,
    '- Open to DSD and partners: [notice timing, sequencing, exception routes, technical assistance]',
    '',
    'Slide 3. How it lands on people, lead agencies and providers',
    '- Continuity, autonomy and administrative burden (learning, compliance and stress costs)',
    '- County, Tribal Nation (§ 10.65), rural and culturally specific provider effects',
    '',
    'Slide 4. Options and tradeoffs',
    '- Option A (current practice) compared with Option B and Option C',
    '- Fiscal, DWRS/MMIS and program integrity considerations',
    '',
    'Slide 5. Evidence gaps and how we reduce risk',
    `- ${gaps[0] ?? 'Confirm the disaggregated baseline and language access plan.'}`,
    `- ${gaps[1] ?? 'Confirm partner lead time and TA readiness.'}`,
    '',
    'Slide 6. Next step, owner and check-back date',
    `- Recommendation: ${rec}`,
    '- Named owner, approval route and a 60- or 90-day outcome check',
  ].join('\n');
}

/** A primary-source search string and the checks to apply to what it finds. */
export function sourceProtocol(topic: string, scope: string) {
  const subject = topic.trim() || 'HCBS disability waiver policy';
  const filter = SOURCE_SCOPES.find(s => s[0] === scope)?.[2] ?? SOURCE_SCOPES[0][2];
  return [
    `Source check: ${subject}`,
    '',
    '1. Search string (paste into a web search):',
    `   (${filter}) ${subject}`,
    '',
    '2. Primary sources',
    '- Link every figure to the enacting statute, Federal Register notice, CMS technical guide or official agency dataset.',
    '- Prefer the agency’s own filing to a secondary summary, and check publication and effective dates.',
    '',
    '3. Studies and evaluations',
    '- Design: experimental, quasi-experimental, mixed methods or observational administrative data?',
    '- Fit: does the study include disabled people with more than one marginalized identity, rural regions and people who do not speak English?',
    '- Agreement: say plainly whether findings agree across studies, are mixed or have not been studied.',
    '- Pair scholarly evidence with Minnesota reports such as HEARD Phase II, Office of the Legislative Auditor reports and DSD disparity tables.',
  ].join('\n');
}

export function review(values: Record<string, string>) {
  let total = 0; const blockers: string[] = []; const lines: string[] = [];
  for (const [id, name, choices] of REVIEW_CRITERIA) {
    const index = choices.indexOf(values[id] as never);
    const points = index < 0 ? null : 2 - index;
    if (points !== null) total += points;
    if (points === 0) blockers.push(name);
    lines.push(`- ${name}: ${index < 0 ? 'Not yet rated' : `${values[id]} (${points} of 2)`}`);
  }
  const rated = REVIEW_CRITERIA.filter(([id, , choices]) => choices.includes(values[id] as never)).length;
  const decision = rated < REVIEW_CRITERIA.length ? 'Incomplete: rate every criterion before deciding.'
    : blockers.length ? `Hold: resolve ${blockers.join(', ')} before using it for agency work.`
    : total < 14 ? 'Limited use: public or de-identified material only, with a review before wider use.'
    : 'Ready for use, with named owners and a review date.';
  return { total, rated, blockers, decision, lines };
}

/** Rows typed into the funnel table: one row per group, one count per stage. */
export type FunnelRow = Record<string, string>;
export type FunnelCell = { count: number | null; share: number | null; step: number | null; ratio: number | null; low: number | null; high: number | null; suppressed: boolean };
export type FunnelResult = { stages: string[]; groups: { group: string; cells: FunnelCell[]; flag: boolean }[]; reference: string; problems: string[] };

const SMALL = 11;
const toCount = (value: string | undefined) => { const n = Number(String(value ?? '').replace(/,/g, '').trim()); return value?.trim() && Number.isInteger(n) && n >= 0 ? n : null; };

/**
 * Share of each group's starting count that reaches each stage, the step-to-step rate, and the ratio
 * of each group's share to the reference group's share. Counts under 11 are suppressed, and so is any
 * share whose base is under 11. Ratios below 0.8 are flagged (the four-fifths screen).
 */
export function funnel(rows: FunnelRow[], stages: string[], reference: string): FunnelResult {
  const problems: string[] = [];
  const named = stages.map(s => s.trim()).filter(Boolean);
  const data = rows.filter(r => r.group?.trim()).map(r => ({ group: r.group.trim(), counts: named.map((_, i) => toCount(r[`s${i}`])) }));
  for (const row of data) row.counts.forEach((c, i) => {
    if (c === null && row.counts.some(x => x !== null)) problems.push(`${row.group}: ${named[i]} is missing or not a whole number.`);
    if (i && c !== null && row.counts[i - 1] !== null && c > row.counts[i - 1]!) problems.push(`${row.group}: ${named[i]} is larger than ${named[i - 1]}. Check that each stage counts a subset of the one before it.`);
  });
  const ref = data.find(r => r.group === reference) ?? data[0];
  const share = (row: typeof data[number], i: number) => { const base = row.counts[0], c = row.counts[i]; return base && c !== null && base >= SMALL ? c / base : null; };
  const groups = data.map(row => {
    const cells = row.counts.map((count, i): FunnelCell => {
      const suppressed = count !== null && count > 0 && count < SMALL;
      const s = share(row, i), refShare = ref ? share(ref, i) : null;
      const prev = i ? row.counts[i - 1] : null;
      const step = i && prev && prev >= SMALL && count !== null ? count / prev : null;
      const ci = row.counts[0] && count !== null && !suppressed ? wilson(count, row.counts[0]) : null;
      const ratio = s !== null && refShare ? s / refShare : null;
      return { count: suppressed ? null : count, share: suppressed ? null : s, step: suppressed ? null : step, ratio: suppressed || row === ref ? (row === ref && s !== null ? 1 : null) : ratio, low: ci && s !== null ? ci[1] : null, high: ci && s !== null ? ci[2] : null, suppressed };
    });
    return { group: row.group, cells, flag: row !== ref && cells.some((c, i) => i > 0 && c.ratio !== null && c.ratio < 0.8) };
  });
  return { stages: named, groups, reference: ref?.group ?? '', problems };
}

export type OptionRow = Record<string, string>;
export const OPTION_CRITERIA = [
  ['wellbeing', 'Well-being and autonomy of people served'],
  ['equity', 'Equity across disability, language, race and geography'],
  ['feasibility', 'Lead agency, Tribal and provider feasibility'],
  ['fiscal', 'Fiscal stewardship and program integrity'],
  ['burden', 'Low burden on families and case managers'],
] as const;

/**
 * Weighted comparison of options rated 1 to 5 on each criterion, with a sensitivity check: whether the
 * leading option changes when any one criterion's weight is doubled or set to zero.
 */
export function compareOptions(rows: OptionRow[], weights: Record<string, string>) {
  const w = Object.fromEntries(OPTION_CRITERIA.map(([id]) => { const n = Number(weights[id]); return [id, Number.isFinite(n) && n >= 0 ? n : 1]; }));
  const options = rows.filter(r => r.option?.trim()).map(r => ({ option: r.option.trim(), scores: Object.fromEntries(OPTION_CRITERIA.map(([id]) => { const n = Number(r[id]); return [id, n >= 1 && n <= 5 ? n : null]; })) as Record<string, number | null> }));
  const score = (o: typeof options[number], weight: Record<string, number>) => {
    let sum = 0, total = 0;
    for (const [id] of OPTION_CRITERIA) if (o.scores[id] !== null) { sum += o.scores[id]! * weight[id]; total += weight[id]; }
    return total ? sum / total : null;
  };
  const rank = (weight: Record<string, number>) => options.map(o => ({ option: o.option, score: score(o, weight) })).filter(r => r.score !== null).sort((a, b) => b.score! - a.score!);
  const ranked = rank(w);
  const leader = ranked[0]?.option ?? null;
  const sensitive: string[] = [];
  if (leader) for (const [id, name] of OPTION_CRITERIA) for (const factor of [2, 0]) {
    const top = rank({ ...w, [id]: w[id] * factor })[0]?.option;
    if (top && top !== leader) sensitive.push(`${factor ? 'Doubling' : 'Removing'} “${name}” makes ${top} the leading option.`);
  }
  const incomplete = options.filter(o => Object.values(o.scores).some(v => v === null)).map(o => o.option);
  const close = ranked.length > 1 && ranked[0].score! - ranked[1].score! < 0.25;
  return { ranked, leader, sensitive, incomplete, close };
}
