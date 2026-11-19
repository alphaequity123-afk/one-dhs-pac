// Builds Brief (and, for long readings, Working) versions of readings from their own sentences.
// A model chooses piece ids only; the text is assembled from the original words; a stronger model reviews the result.
// Usage: node scripts/depth/build.ts <readings.jsonl> <out-dir> [--limit N] [--slugs a,b] [--concurrency 6]
// Needs OPENAI_API_KEY in the environment (read from Railway into memory only).
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { segment, assemble, wordCount, type Block } from "../../lib/depth/segment.ts";

const CHOOSER = "gpt-5.4-mini";
const CHOOSER_STRONG = "gpt-5.4";
const REVIEWER = "gpt-5.5";
const WORKING_MIN_WORDS = 1500;
const args = process.argv.slice(2);
const [input, outDir] = args;
const opt = (name: string) => { const i = args.indexOf(`--${name}`); return i > -1 ? args[i + 1] : undefined; };
const limit = Number(opt("limit") ?? 1e9), concurrency = Number(opt("concurrency") ?? 6);
const only = opt("slugs")?.split(",");
mkdirSync(outDir, { recursive: true });

type Reading = { slug: string; kind: string; title: string; summary: string; body: string; sha256: string };
type Review = { pass: boolean; problems: { kind: string; quote: string; why: string }[] };

async function chat(model: string, system: string, user: string, schema: object): Promise<any> {
  for (let attempt = 1; ; attempt++) {
    let res: Response;
    try {
      res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "content-type": "application/json" },
        body: JSON.stringify({ model, messages: [{ role: "system", content: system }, { role: "user", content: user }],
          response_format: { type: "json_schema", json_schema: { name: "result", strict: true, schema } } }),
        signal: AbortSignal.timeout(300_000),
      });
    } catch (e) {
      // A dropped connection or timeout: wait and try again.
      if (attempt >= 4) throw e;
      await new Promise(r => setTimeout(r, 5000 * attempt));
      continue;
    }
    if (res.ok) return JSON.parse((await res.json()).choices[0].message.content);
    if (attempt >= 4 || (res.status < 500 && res.status !== 429)) throw Error(`${model} ${res.status} ${(await res.text()).slice(0, 200)}`);
    await new Promise(r => setTimeout(r, 4000 * attempt));
  }
}

const CHOOSE_RULES = `You make shorter versions of a reading for DHS colleagues by CHOOSING pieces. You never write, change or reorder words: you return piece ids only, and the text is rebuilt from the original pieces in their original order.

Each line is one piece: [id | word count] text. Ids like b4 are headings; b4.2 are sentences or list items.

Your job: RANK the pieces from most essential to least, and return that ranking as a list of ids. The shorter versions are cut from the top of your list: the Brief takes roughly the first fifth of the reading's words, the Working version roughly the first half. So:
- Put first what a colleague most needs: the opening point, what this is, why it matters, what to do or ask.
- Next, the supporting reasoning, key examples and steps.
- Last, background, repetition and detail.
- Pieces that must stay together sit next to each other in your list, so a cut never separates them.
- You may leave out ids that should never appear in a shorter version; list at least 60 percent of the reading's words.

Keeping things together:
- Keep a claim together with its attribution: who found or said it, the source, the year, the study. Never keep a finding and drop its source.
- A piece that refers back ("This", "These", "That", "It", "Such", "They", "As a result") must come with the piece it refers to.
- A sentence that names or describes a group of people (a race, culture, disability, religion, community) is kept only with the sentences that qualify it, so it never reads as a general statement about the group.
- Questions to reflect on stay questions; never keep only the answer of a question-and-answer pair, or a checklist item without its lead-in.
- In lists, keep the lead-in sentence with any items you keep. Prefer whole short paragraphs to scattered fragments.
- Do not choose headings; they are added automatically over any section you keep from.`;

const CHOOSE_SCHEMA = { type: "object", additionalProperties: false, required: ["ranked"],
  properties: { ranked: { type: "array", items: { type: "string" } } } };

const REVIEW_RULES = `You review a SHORT version of a reading against the FULL reading. The short version contains only the reading's own sentences, in order, with some left out. Find real problems a careful editor would refuse to publish:
- meaning_changed: leaving pieces out changes what the reading says (a caution, limit, condition or "not" was dropped; a contrast reads as agreement).
- lost_attribution: a finding, number or quotation appears without the source, author or year the full reading gives it.
- identity_out_of_context: a statement about a group of people reads as more general or stronger than in the full reading.
- fragment: a sentence depends on something left out ("This", "These steps", "the second option") and no longer makes sense.
- question_as_fact: a question, prompt or checklist item now reads as a statement of fact.
- missing_core_point: the short version leaves out the reading's main point.
Practice sections (questions, answer options, feedback, practice situations) are left out on purpose and stay in the full reading; their absence is never a problem.
Minor loss of detail is expected and is NOT a problem. pass = true only when there are no problems of these kinds.`;

const REVIEW_SCHEMA = { type: "object", additionalProperties: false, required: ["pass", "problems"],
  properties: { pass: { type: "boolean" }, problems: { type: "array", items: { type: "object", additionalProperties: false, required: ["kind", "quote", "why"],
    properties: { kind: { type: "string" }, quote: { type: "string" }, why: { type: "string" } } } } } };

const REFERS_BACK = /^(["“(]?)(This|These|That|Those|It|Its|Such|They|Their|Them|He|She|His|Her|As a result|In that case|Instead|However|But|Also|Then|So)\b/;
// A pointer to something earlier anywhere in the opening words: "In this example", "the job aid", "The next case".
const POINTS_BACK = /\b(this|that|these|those|the next|the previous|the above|the following|the same)\s+(examples?|cases?|phrases?|steps?|items?|lists?|options?|routes?|records?|offers?|sections?|activit(y|ies)|exercises?|scenarios?|situations?|questions?|points?|answers?|approach(es)?|requirements?|counts?|gaps?)\b|\bthe (job aid|example|worked example)\b/i;
const refersBack = (text: string) => REFERS_BACK.test(text) || POINTS_BACK.test(text.split(/\s+/).slice(0, 8).join(" "));

/** Adds the earlier piece in the same block for any kept sentence that refers back to it, until nothing changes. */
function repairDependencies(blocks: Block[], keep: Set<string>): Set<string> {
  let changed = true;
  while (changed) {
    changed = false;
    for (const b of blocks) for (let i = 1; i < b.pieces.length; i++) {
      const p = b.pieces[i];
      if (keep.has(p.id) && p.kind === "sentence" && refersBack(p.text) && !keep.has(b.pieces[i - 1].id)) { keep.add(b.pieces[i - 1].id); changed = true; }
    }
    // A block that opens by referring back ("That last one", "Neither example") comes with the end of the block before it
    // (the whole block when that is a list).
    const textBlocks = blocks.filter(b => b.kind !== "heading");
    for (let i = 1; i < textBlocks.length; i++) {
      const first = textBlocks[i].pieces[0];
      if (!keep.has(first.id) || !(refersBack(first.text) || /\b(neither|both|either|each|the last one|the first one|the second|these examples?|those examples?)\b/i.test(first.text.split(/\s+/).slice(0, 6).join(" ")))) continue;
      const prev = textBlocks[i - 1];
      for (const p of prev.kind === "list" ? prev.pieces : prev.pieces.slice(-1)) if (!keep.has(p.id)) { keep.add(p.id); changed = true; }
    }
    // A list item comes with its block's lead-in sentence (the first piece when it is not itself an item).
    for (const b of blocks) if (b.kind === "list" && b.pieces.some(p => keep.has(p.id)) && !/^(\s*)([-*•]|\d+[.)])\s/.test(b.pieces[0].text) && !keep.has(b.pieces[0].id)) { keep.add(b.pieces[0].id); changed = true; }
  }
  return keep;
}

/** Takes pieces from the top of the ranking (with what they depend on) until the word budget is reached. */
function version(blocks: Block[], ranked: string[], budget: number) {
  const pieces = new Map(blocks.flatMap(b => b.pieces.filter(p => p.kind !== "heading").map(p => [p.id, p] as const)));
  let keep = new Set<string>();
  const words = (ids: Set<string>) => [...ids].reduce((n, id) => n + wordCount(pieces.get(id)?.text ?? ""), 0);
  for (const id of ranked) {
    if (!pieces.has(id) || keep.has(id)) continue;
    const next = repairDependencies(blocks, new Set([...keep, id]));
    if (keep.size && words(next) > budget * 1.15) continue; // this group would overshoot; try smaller pieces further down
    keep = next;
    if (words(keep) >= budget) break;
  }
  const text = assemble(blocks, keep);
  return { ids: [...keep], text, words: wordCount(text), verbatim: [...keep].every(id => blocks.some(b => b.pieces.some(p => p.id === id))) };
}

// Practice and question sections work only whole (a question, its options, the feedback on each). They stay in the
// Full reading and are never cut into a shorter version.
const PRACTICE_HEADING = /^(check your understanding|review your reasoning|answer review|feedback for|response to this choice|practice situation|practice and reflection|available categories|items to categorize|prompt|knowledge check|quiz|try it|your turn|scenario|option \d)/i;

/** Drops practice sections (from a practice heading up to the next ordinary heading) and stray "Option N" lines. */
function readingOnly(blocks: Block[]): Block[] {
  let practice = false;
  const kept: Block[] = [];
  for (const b of blocks) {
    if (b.kind === "heading") {
      const text = b.pieces[0].text;
      if (PRACTICE_HEADING.test(text)) { practice = true; continue; }
      if (practice && /\?$/.test(text)) continue; // a practice question heading inside the same section
      practice = false;
    }
    if (practice) continue;
    const pieces = b.pieces.filter(p => !/^(option \d|category:|correct response:|item \d+:|your answer:)/i.test(p.text));
    if (pieces.length) kept.push({ ...b, pieces });
  }
  return kept;
}

// Native and Tribal material stays exactly as written (owner rule): it is never shortened.
const AS_WRITTEN = /(^|-)(alaska-native|american-indian|native-american|tribal|tribes|ojibwe|anishinaabe|dakota|lakota|ho-chunk|indigenous)(-|$)/;

async function build(r: Reading) {
  if (AS_WRITTEN.test(r.slug)) return { slug: r.slug, status: "skipped", reason: "Native and Tribal material stays as written" };
  const blocks = readingOnly(segment(r.body));
  const pieces = blocks.flatMap(b => b.pieces);
  if (wordCount(pieces.map(p => p.text).join(" ")) < 400) return { slug: r.slug, status: "skipped", reason: "mostly practice; too little reading text for a shorter version" };
  const total = wordCount(r.body);
  if (pieces.some(p => wordCount(p.text) > 90)) return { slug: r.slug, status: "skipped", reason: "unstructured text (a piece over 90 words)" };
  const base = wordCount(pieces.map(p => p.text).join(" ")); // the reading text a shorter version is cut from (practice sections excluded)
  const wantWorking = base >= WORKING_MIN_WORDS;
  const listing = pieces.map(p => `[${p.id} | ${wordCount(p.text)}w] ${p.text}`).join("\n");
  let feedback = "";
  let lastLength = "";
  for (let round = 1; round <= 2; round++) {
    const ask = `Reading: ${r.title}\nTotal words: ${total}${feedback}\n\n${listing}`;
    const chosen = await chat(round === 1 && !args.includes("--strong") ? CHOOSER : CHOOSER_STRONG, CHOOSE_RULES, ask, CHOOSE_SCHEMA);
    const brief = version(blocks, chosen.ranked, base * 0.22);
    const working = wantWorking ? version(blocks, [...brief.ids, ...chosen.ranked], base * 0.5) : null;
    const ratioOk = brief.words >= base * 0.1 && brief.words <= base * 0.4 && (!working || (working.words > brief.words * 1.4 && working.words <= base * 0.7));
    const exact = brief.verbatim && (!working || working.verbatim);
    lastLength = `ranked ${chosen.ranked.length} pieces; brief ${brief.words} of ${total} words${working ? `, working ${working.words}` : ""}`;
    if (!ratioOk || !exact) { feedback = `\n\nYour last ranking listed too little of the reading (${lastLength}). Rank at least 60 percent of its words.`; continue; }
    const reviews: Record<string, Review> = {};
    for (const [name, v] of Object.entries({ brief, ...(working ? { working } : {}) })) {
      reviews[name] = await chat(REVIEWER, REVIEW_RULES, `FULL READING (${r.title}):\n${r.body}\n\n---\n\nSHORT VERSION:\n${v.text}`, REVIEW_SCHEMA);
    }
    const failed = Object.entries(reviews).filter(([, v]) => !v.pass);
    if (!failed.length) {
      const out = { slug: r.slug, sha256: r.sha256, words: total, brief: { text: brief.text, words: brief.words }, ...(working ? { working: { text: working.text, words: working.words } } : {}) };
      writeFileSync(join(outDir, `${r.slug}.json`), JSON.stringify(out, null, 1) + "\n");
      return { slug: r.slug, status: "built", round, brief: brief.words, working: working?.words, total };
    }
    feedback = "\n\nA reviewer found these problems in your last choice; fix them:\n" + failed.flatMap(([name, v]) => v.problems.map(p => `- ${name}: ${p.kind}: "${p.quote}" (${p.why})`)).join("\n");
    if (round === 2) return { slug: r.slug, status: "failed", problems: failed.flatMap(([name, v]) => v.problems.map(p => ({ version: name, ...p }))) };
  }
  return { slug: r.slug, status: "failed", problems: [{ kind: "length", quote: "", why: `could not reach the target length: ${lastLength}` }] };
}

const readings: Reading[] = readFileSync(input, "utf8").trim().split("\n").map(l => JSON.parse(l))
  .filter((r: Reading) => !only || only.includes(r.slug))
  .filter((r: Reading) => { const f = join(outDir, `${r.slug}.json`); return !existsSync(f) || JSON.parse(readFileSync(f, "utf8")).sha256 !== r.sha256; })
  .slice(0, limit);
const results: any[] = [];
let next = 0;
await Promise.all(Array.from({ length: concurrency }, async () => {
  while (next < readings.length) {
    const r = readings[next++];
    try { results.push(await build(r)); } catch (e) { results.push({ slug: r.slug, status: "error", error: String(e).slice(0, 300) }); }
    const last = results[results.length - 1];
    console.log(results.length, "/", readings.length, last.status, last.slug, last.brief ? `${last.brief}/${last.working ?? "-"}/${last.total}` : "");
  }
}));
writeFileSync(join(outDir, `_report-${Date.now()}.json`), JSON.stringify(results, null, 1));
const count = (s: string) => results.filter(r => r.status === s).length;
console.log(`built ${count("built")} | failed ${count("failed")} | skipped ${count("skipped")} | errors ${count("error")}`);
