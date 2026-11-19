// Local tools for the Brief / Working readings. NO network calls and NO paid API: the choosing and the review are
// done by Claude in the session (owner rule, 2026-11-19); this file only splits readings into numbered pieces and
// rebuilds the chosen pieces word for word.
//   node scripts/depth/local.ts prepare <readings.jsonl> <work-dir> <have-dir>   -> <slug>.listing.txt for readings without a version
//   node scripts/depth/local.ts apply <readings.jsonl> <work-dir>                -> <slug>.candidate.json from <slug>.ranked.json
//   node scripts/depth/local.ts finalize <readings.jsonl> <work-dir> <out-dir>   -> data files for candidates whose <slug>.review.json passed
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { segment, assemble, wordCount, type Block } from "../../lib/depth/segment.ts";

const WORKING_MIN_WORDS = 1500;
type Reading = { slug: string; kind: string; title: string; summary: string; body: string; sha256: string };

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

const [mode, input, work, third] = process.argv.slice(2);
const readings: Reading[] = readFileSync(input, "utf8").trim().split("\n").map(l => JSON.parse(l));
mkdirSync(work, { recursive: true });
const prepared = (r: Reading) => { const blocks = readingOnly(segment(r.body)); const pieces = blocks.flatMap(b => b.pieces); return { blocks, pieces, base: wordCount(pieces.map(p => p.text).join(" ")) }; };

if (mode === "prepare") {
  let n = 0;
  for (const r of readings) {
    if (existsSync(join(third, `${r.slug}.json`)) || AS_WRITTEN.test(r.slug)) continue;
    const { pieces, base } = prepared(r);
    if (base < 400 || pieces.some(p => wordCount(p.text) > 90)) continue;
    writeFileSync(join(work, `${r.slug}.listing.txt`), `READING: ${r.title}
WORDS TO RANK: ${base}

` + pieces.map(p => `[${p.id} | ${wordCount(p.text)}w] ${p.text}`).join("\n") + "\n");
    n++;
  }
  console.log("listings written", n);
} else if (mode === "apply") {
  let n = 0, bad = 0;
  for (const r of readings) {
    const f = join(work, `${r.slug}.ranked.json`); if (!existsSync(f)) continue;
    const ranked: string[] = JSON.parse(readFileSync(f, "utf8")).ranked;
    const { blocks, base } = prepared(r);
    const brief = version(blocks, ranked, base * 0.22);
    const working = base >= WORKING_MIN_WORDS ? version(blocks, [...brief.ids, ...ranked], base * 0.5) : null;
    const ok = brief.words >= base * 0.1 && brief.words <= base * 0.4 && (!working || (working.words > brief.words * 1.4 && working.words <= base * 0.7));
    if (!ok) { bad++; console.log("length problem", r.slug, brief.words, working?.words, base); continue; }
    writeFileSync(join(work, `${r.slug}.candidate.json`), JSON.stringify({ slug: r.slug, sha256: r.sha256, words: wordCount(r.body), brief: { text: brief.text, words: brief.words }, ...(working ? { working: { text: working.text, words: working.words } } : {}) }, null, 1) + "\n");
    n++;
  }
  console.log("candidates written", n, "| length problems", bad);
} else if (mode === "finalize") {
  let n = 0;
  for (const f of readdirSync(work).filter(x => x.endsWith(".review.json"))) {
    const slug = f.replace(".review.json", ""); const review = JSON.parse(readFileSync(join(work, f), "utf8"));
    if (review.pass !== true || !existsSync(join(work, `${slug}.candidate.json`))) continue;
    writeFileSync(join(third, `${slug}.json`), readFileSync(join(work, `${slug}.candidate.json`), "utf8")); n++;
  }
  console.log("finalized", n);
} else console.log("mode must be prepare, apply or finalize");
