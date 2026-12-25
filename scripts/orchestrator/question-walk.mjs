#!/usr/bin/env node
/**
 * The monthly question walk: the same ten fixed test questions, walked on both live applications the way a staff
 * member would (search, open the page, look for what finishes the question), with a before and after. Read-only, no
 * packages, no sign-in, and no question is sent to Ask. It measures pages and waits, never a person, and reads
 * nothing about what anyone searched or asked. The questions are in question-walk.json beside this file; the habit
 * is described in docs/QUALITY-IMPROVEMENT.md.
 *
 *   node scripts/orchestrator/question-walk.mjs --out output/walk-before
 *   node scripts/orchestrator/question-walk.mjs --out output/walk-after --before output/walk-before.json
 *
 * Writes <out>.md and <out>.json. --base https://… (repeatable) walks other sites than the two below. Exits 1 when a
 * question that finished before no longer does, or when a site could not be walked at all.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const SITES = ["https://dsd.peopleaccessculture.com", "https://one-dhs-2027-production.up.railway.app"];
const TOP_RESULTS = 3;

const matches = (href, wanted) => wanted.endsWith("*") ? href.startsWith(wanted.slice(0, -1)) : href === wanted;

/** Where search lists the wanted address: among the site's own pages, or in the first three results. */
export function offered(body, wanted) {
  const page = (body.pages ?? []).findIndex(entry => matches(String(entry.href), wanted));
  if (page >= 0) return { href: body.pages[page].href, where: `suggested page ${page + 1}` };
  const result = (body.results ?? []).slice(0, TOP_RESULTS).findIndex(entry => matches(String(entry.href), wanted));
  return result >= 0 ? { href: body.results[result].href, where: `result ${result + 1}` } : null;
}

/** What the page still lacks, as its own list, so a gap says exactly what is missing. */
export const missing = (html, shows) => shows.filter(text => !html.includes(text));

/** Before and after, question by question on each site. Questions or sites in only one of the runs are left out. */
export function compare(before, after) {
  const rows = [];
  for (const site of after.sites) {
    const earlier = before.sites.find(entry => entry.site === site.site);
    for (const row of site.questions) {
      const was = earlier?.questions.find(entry => entry.id === row.id);
      if (was) rows.push({ site: site.site, id: row.id, before: was.finished, after: row.finished });
    }
  }
  return { rows, gained: rows.filter(row => !row.before && row.after), lost: rows.filter(row => row.before && !row.after) };
}

export async function walkQuestion(base, question, get = fetch) {
  const row = { id: question.id, question: question.question, finished: false, found: "", opened: "", gap: "", searchMs: 0, pageMs: 0 };
  const read = async path => {
    const started = Date.now();
    const response = await get(base + path, { headers: { "user-agent": "one-pac-question-walk", accept: "text/html,application/json;q=0.9,*/*;q=0.8" }, redirect: "follow", signal: AbortSignal.timeout(60_000) });
    if (!response.ok) throw new Error(`${path} answered ${response.status}`);
    const text = await response.text();
    return { text, ms: Date.now() - started };
  };
  try {
    const search = await read(`/api/search?q=${encodeURIComponent(question.search)}`);
    row.searchMs = search.ms;
    const offer = offered(JSON.parse(search.text), question.offers);
    row.found = offer?.where ?? "";
    row.opened = question.open ?? offer?.href ?? "";
    if (row.opened) {
      const page = await read(row.opened);
      row.pageMs = page.ms;
      const lacks = missing(page.text, question.shows);
      if (lacks.length) row.gap = `the page does not show: ${lacks.join(", ")}`;
    }
    if (!offer) row.gap = [`search does not offer ${question.offers}`, row.gap].filter(Boolean).join("; ");
    row.finished = Boolean(offer) && !row.gap;
  } catch (error) {
    row.gap = error instanceof Error ? error.message : String(error);
    row.failed = true;
  }
  return row;
}

const cell = text => String(text).replace(/\|/g, "/").replace(/\s+/g, " ");

export function report(run, before) {
  const change = before ? compare(before, run) : null;
  const lines = ["# Ten staff questions, before and after", "", `Walked ${run.at.slice(0, 10)}${before ? `, compared with ${before.at.slice(0, 10)}` : ""}.`, ""];
  for (const site of run.sites) {
    const earlier = before?.sites.find(entry => entry.site === site.site);
    const count = entry => `${entry.questions.filter(row => row.finished).length} of ${entry.questions.length}`;
    lines.push(`## ${new URL(site.site).host}`, "", earlier ? `Finished: ${count(earlier)} before, ${count(site)} now.` : `Finished: ${count(site)}.`, "",
      `| Question | ${earlier ? "Before | Now" : "Finished"} | Search offers it | What is missing | Search wait | Page wait |`, `|---|${earlier ? "---|---" : "---"}|---|---|---|---|`,
      ...site.questions.map(row => {
        const was = earlier?.questions.find(entry => entry.id === row.id);
        const yes = value => value ? "yes" : "no";
        return `| ${cell(row.question)} | ${earlier ? `${was ? yes(was.finished) : "not walked"} | ` : ""}${yes(row.finished)} | ${row.found || "no"} | ${cell(row.gap)} | ${row.searchMs} ms | ${row.pageMs} ms |`;
      }), "");
  }
  if (change) {
    const name = row => `${row.id} (${new URL(row.site).host})`;
    lines.push("## What changed", "", `Now finish: ${change.gained.map(name).join(", ") || "none"}.`, "", `No longer finish: ${change.lost.map(name).join(", ") || "none"}.`, "");
  }
  return lines.join("\n");
}

async function main() {
  const args = process.argv.slice(2);
  const values = name => args.flatMap((arg, i) => arg === `--${name}` && args[i + 1] ? [args[i + 1]] : []);
  const bases = (values("base").length ? values("base") : SITES).map(base => base.replace(/\/+$/, ""));
  if (bases.some(base => !/^https:\/\/[^/]+$/.test(base) && !/^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/.test(base))) { console.error("Give each site as --base https://…"); process.exit(2); }
  const out = (values("out")[0] ?? "output/question-walk").replace(/\.(md|json)$/, "");
  const before = values("before")[0] ? JSON.parse(readFileSync(values("before")[0], "utf8")) : null;
  const { questions } = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), "question-walk.json"), "utf8"));
  const run = { at: new Date().toISOString(), sites: [] };
  for (const site of bases) {
    const rows = [];
    for (const question of questions) rows.push(await walkQuestion(site, question));
    run.sites.push({ site, questions: rows });
  }
  const text = report(run, before);
  mkdirSync(dirname(resolve(out)), { recursive: true });
  writeFileSync(`${out}.md`, text);
  writeFileSync(`${out}.json`, JSON.stringify(run, null, 1));
  console.log(text);
  const unreachable = run.sites.some(site => site.questions.every(row => row.failed));
  process.exit(unreachable || (before && compare(before, run).lost.length) ? 1 : 0);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
