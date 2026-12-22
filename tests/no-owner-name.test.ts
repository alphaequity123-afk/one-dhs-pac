/**
 * Owner rule, December 20, 2026, for both applications: "My name is not to appear anywhere in either
 * application." The same goes for the term "digital twin". This fails if the program owner's name, his
 * initial and surname, his email address or that term is in anything either application serves or sends to
 * Ask: pages and components, library code, public files, the data the pages and Ask read (compressed
 * snapshots included) and the built knowledge base (data/kb/resources.jsonl, written by `npm run kb:build`
 * before the tests run).
 *
 * Other people and places who share a word with him stay: Gary Locke, Gary Yia Lee, Gary Fisher, Gary
 * Latham, the city of Gary, Indiana, and banks as institutions ("Black banks", "Sunrise Banks").
 *
 * Metadata that once carried his name (the blocks' "owner" field, the maintenance policy, kept scripts'
 * audit lines) now says "Program owner". One file is excluded, and only for the records listed below: the
 * raw legacy export the knowledge base is built from. It is never served; scripts/kb/build-import.ts reads
 * it and, as its last step, removes the name from every field of every resource (lib/owner-name.ts). The
 * export is kept byte for byte because the editorial integrity checks replay it against recorded hashes.
 * The only other files left out are the authoring tool's own scripts in the course's web copy; the reason is
 * beside COURSE_TOOL_FILES below.
 */
import { describe, expect, it, vi } from "vitest";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { renderToStaticMarkup } from "react-dom/server";
import { withoutOwnerName, carriesOwnerName } from "@/lib/owner-name";

vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ owner: vi.fn(), query: vi.fn() }));
vi.mock("@/lib/auth", () => ({ currentOwner: mocks.owner }));
vi.mock("@/lib/db", () => ({ sql: () => mocks.query, databaseConfigured: () => true }));
const ai = vi.hoisted(() => ({ write: vi.fn(), retrieve: vi.fn() }));
vi.mock("@/lib/ask/openai", () => ({ MODELS: { answer: () => "test", rerank: () => "test" }, aiConfigured: () => true, respond: vi.fn(), respondStream: ai.write }));
vi.mock("@/lib/ask/retrieve", () => ({ retrieve: ai.retrieve, graphContext: vi.fn(async () => []), relatedFor: vi.fn(async () => []) }));
vi.mock("@/lib/ask/web-search", async original => ({ ...(await original<typeof import("@/lib/ask/web-search")>()), searchWeb: vi.fn(async () => []) }));
vi.mock("next/navigation", () => ({ redirect: (url: string) => { throw new Error("REDIRECT " + url); }, notFound: () => { throw new Error("NOT FOUND"); } }));

/** Spelled in pieces so the test that searches for the name is not itself a match when the guard is copied. */
const FIRST = "Ga" + "ry", LAST = "Ba" + "nks";
const FORBIDDEN: RegExp[] = [
  new RegExp(`${FIRST}\\s*\\.?\\s*${LAST}`, "i"),          // full name, any case, and the email form
  new RegExp(`\\bG\\.\\s?${LAST}\\b`),                     // initial and surname
  new RegExp(`\\b${FIRST}\\b`),                            // first name alone
  new RegExp(`\\b${FIRST.toUpperCase()}\\b`),
  new RegExp(`\\b${LAST}\\b`),                             // capitalized surname (lower-case "banks" are institutions)
  new RegExp(`\\b${LAST.toUpperCase()}\\b`),
  /digital[\s_-]?twins?/i,
];
/** Unrelated people, a city and a book title that share a word with him; removed before the search. */
const UNRELATED = [
  new RegExp(`${FIRST} (?:Locke|Yia Lee|Fisher|Latham|Faye|Klein)\\b`, "g"),
  new RegExp(`Locke, ${FIRST}\\b`, "g"),
  new RegExp(`Detroit and ${FIRST}\\b`, "g"),
  new RegExp(`(?:Black|Sunrise) ${LAST}\\b`, "g"),
  new RegExp(`${LAST} take deposits`, "g"),
];
/** The raw export, and the only records in it that carry the name (checked below, so a new one is noticed). */
const RAW_EXPORT = "data/kb/source/one-dsd-export.jsonl.gz";
const RAW_EXPORT_RECORDS = [
  "asset-program-ded7d5489f58bf438e308aac", // /courses/the-record: the export's page text; readers get the reviewed course reading instead
  "asset-program-17a8019122ef1d6132d83bd0", // /learn/equity-toolkit#podcast-equity-toolkit: a site page, never imported
];
/**
 * The course's web copy (docs/EQUITY-ANALYSIS-TOOLKIT-WEB-COPY.md). Its page, header, downloads and course text are
 * searched like every other served file, and the course's words, which runtime-data.js holds packed as one long
 * base64 string, are unpacked and searched too. Only the authoring tool's own scripts and style sheets under lib/ are
 * left out: they are the same for every course, are megabytes of packed code in which a first name or a capitalized
 * word alone would be a chance match, and must stay byte for byte as approved, so a match could not be corrected.
 * tests/toolkit-web-copy.test.ts searches those files for his full name, his email address and the retired term.
 */
const COURSE_TOOL_FILES = "public/equity-analysis-toolkit/lib/";
const COURSE_TEXT = "public/equity-analysis-toolkit/runtime-data.js";
const unpacked = (text: string) => [...text.matchAll(/[A-Za-z0-9+/]{2000,}={0,2}/g)].map(([run]) => Buffer.from(run, "base64").toString("utf8")).join("\n");
const offending = (text: string) => {
  let rest = text;
  for (const pattern of UNRELATED) rest = rest.replace(pattern, " ");
  const hits: string[] = [];
  for (const pattern of FORBIDDEN) {
    const global = new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : pattern.flags + "g");
    for (const m of rest.matchAll(global)) hits.push(rest.slice(Math.max(0, m.index! - 40), m.index! + m[0].length + 40).replace(/\s+/g, " "));
  }
  return hits;
};

const TEXT = /\.(?:json|jsonl|ts|tsx|js|mjs|cjs|txt|vtt|srt|css|svg|md|mmd|html|xml|csv|webmanifest)$/i;
const SKIP_DIRS = new Set(["node_modules", ".next", ".git"]);
function* files(dir: string): Generator<string> {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* files(path);
    else yield path;
  }
}
const has = (command: string) => { try { execFileSync("which", [command], { stdio: "ignore" }); return true; } catch { return false; } };
function readable(path: string): string | null {
  if (TEXT.test(path)) return readFileSync(path, "utf8");
  if (/\.gz$/i.test(path)) return gunzipSync(readFileSync(path)).toString("utf8");
  // Served documents: the words inside Word and PowerPoint files, and PDFs where pdftotext is installed.
  if (path.startsWith("public") && /\.(?:docx|pptx|xlsx)$/i.test(path) && has("unzip")) return execFileSync("unzip", ["-p", path], { maxBuffer: 256 * 1024 * 1024 }).toString("utf8");
  if (path.startsWith("public") && /\.pdf$/i.test(path) && has("pdftotext")) return execFileSync("pdftotext", [path, "-"], { maxBuffer: 256 * 1024 * 1024 }).toString("utf8");
  return null;
}

describe("the program owner's name appears nowhere either application serves", () => {
  it("is in no served file, data file, compressed snapshot or built knowledge base", () => {
    expect(existsSync("data/kb/resources.jsonl"), "run npm run kb:build first").toBe(true);
    const found: string[] = [];
    let checked = 0;
    for (const root of ["app", "components", "lib", "public", "data"]) for (const path of files(root)) {
      if (path === RAW_EXPORT || path.startsWith(COURSE_TOOL_FILES)) continue;
      const text = readable(path);
      if (text === null) continue;
      checked++;
      for (const hit of offending(path === COURSE_TEXT ? `${text}\n${unpacked(text)}` : text)) found.push(`${path}: …${hit}…`);
    }
    expect(checked).toBeGreaterThan(1000);
    expect(found).toEqual([]);
  });

  it("reaches no reader from the raw export: only the listed records carry it, and none of them is served with it", () => {
    const carrying = gunzipSync(readFileSync(RAW_EXPORT)).toString("utf8").split("\n").filter(Boolean)
      .map(line => JSON.parse(line) as { id: string }).filter(record => offending(JSON.stringify(record)).length).map(record => record.id);
    expect(carrying.sort()).toEqual([...RAW_EXPORT_RECORDS].sort());
    const built = readFileSync("data/kb/resources.jsonl", "utf8").split("\n").filter(Boolean).map(line => JSON.parse(line) as { legacy_id: string });
    for (const id of RAW_EXPORT_RECORDS) for (const resource of built.filter(r => r.legacy_id === id)) expect(offending(JSON.stringify(resource))).toEqual([]);
  });

  it("is not on a retired walkthrough file that media storage could still hand out", async () => {
    const { mediaKey } = await import("@/lib/media/bucket");
    for (const file of ["video.mp4", "poster.png", "captions.vtt", "transcript.txt", "chapters.json"]) expect(mediaKey(["program-walkthrough-dsd", "v1", file]), file).toBeNull();
    expect(mediaKey(["program-walkthrough-dsd", "v1", "audio.mp3"])).toBe("program-walkthrough-dsd/v1/audio.mp3");
    // The retired welcome video presents the owner as an avatar; its words carry no name, so only its audio may be served.
    for (const file of ["video.mp4", "poster.png", "captions.vtt", "transcript.txt", "chapters.json"]) expect(mediaKey(["one-dsd-welcome", "v1", file]), file).toBeNull();
    expect(mediaKey(["one-dsd-welcome", "v1", "audio.mp3"])).toBe("one-dsd-welcome/v1/audio.mp3");
    expect(mediaKey(["psychological-safety", "v4", "captions.vtt"])).toBe("psychological-safety/v4/captions.vtt");
    expect(existsSync("public/images/home/one-dsd-walkthrough-title.png")).toBe(false);
    expect(existsSync("public/images/video-posters/walkthrough-dsd.upscaled-4k.webp")).toBe(false);
    expect(readFileSync("lib/image-4k-map.json", "utf8")).not.toContain("program-walkthrough-dsd");
  });

  it("is not in the redirects or page metadata", () => {
    expect(offending(readFileSync("next.config.ts", "utf8"))).toEqual([]);
  });

  it("still lets unrelated people, places and institutions through", () => {
    expect(offending(`Edwin Locke and ${FIRST} Latham; ${FIRST} Locke; migrants from Chicago, Detroit and ${FIRST}; Black ${LAST}; food banks; riverbanks`)).toEqual([]);
    expect(offending(`Ask ${FIRST} ${LAST}.`)).not.toEqual([]);
    expect(offending(`Pull up a chair with ${FIRST}.`)).not.toEqual([]);
    expect(offending("A digital twin of the team.")).not.toEqual([]);
  });
});

describe("pages that carried the name render without it", () => {
  const clean = (html: string) => { expect(offending(html)).toEqual([]); expect(html).not.toContain("Operations Consultant</p>"); return html; };

  it("the footer on every page", async () => {
    const { SiteFooter } = await import("@/components/site-footer");
    for (const unit of ["dsd", "dhs"] as const) {
      const html = clean(renderToStaticMarkup(SiteFooter({ unit, name: "One DSD People, Access and Culture", description: "A place to learn." })));
      expect(html).toContain("One DSD People, Access and Culture");
      expect(html).not.toContain("pac-footer-base");
    }
  });

  it("the welcome page", async () => {
    const { default: WelcomePage } = await import("@/app/welcome/page");
    const html = clean(renderToStaticMarkup(WelcomePage()));
    expect(html).toContain('href="/?enter=1"');
    expect(html).not.toContain("pac-welcome-owner");
  });

  it("the program introduction and the tour", async () => {
    vi.stubEnv("PAC_UNIT", "dsd");
    const { default: Introduction } = await import("@/app/program-introduction/page");
    const { default: Walkthrough } = await import("@/app/walkthrough/page");
    expect(clean(renderToStaticMarkup(Introduction()))).toContain("An introduction to the program");
    expect(clean(renderToStaticMarkup(Walkthrough()))).toContain("A tour of One DSD");
    vi.unstubAllEnvs();
  });

  it("the quality page, including decisions recorded under his name before this rule", async () => {
    mocks.owner.mockResolvedValue("owner@example.org");
    mocks.query.mockImplementation(async (strings: TemplateStringsArray) => strings.join("?").includes("from quality_decisions")
      ? [{ action: "noise_archival_applied", actor: `${FIRST} ${LAST} via authorized implementation`, note: "Owner authorized archival.", created_at: new Date("2026-12-01T00:00:00Z") }]
      : []);
    const { default: QualityPage } = await import("@/app/manage/quality/page");
    const html = clean(renderToStaticMarkup(await QualityPage({ searchParams: Promise.resolve({}) })));
    expect(html).toContain("The program owner maintains content and leads the quarterly review.");
    expect(html).toContain("The program owner via authorized implementation");
  });
});

describe("Ask never names the program owner", () => {
  it("is told so, and its instructions carry no name", async () => {
    const { ANSWER_INSTRUCTIONS, GENERAL_ANSWER_INSTRUCTIONS } = await import("@/lib/ask/compose");
    const live = readFileSync("lib/ask/live-setup.ts", "utf8");
    for (const text of [ANSWER_INSTRUCTIONS, GENERAL_ANSWER_INSTRUCTIONS, live]) {
      expect(offending(text)).toEqual([]);
      expect(text).toMatch(/Never (?:name|say) the program owner/);
    }
  });

  it("removes the name and the retired term if a model writes them", () => {
    expect(withoutOwnerName(`${FIRST} ${LAST} built this program. It reflects ${FIRST} ${LAST}'s approach.`))
      .toBe("The program owner built this program. It reflects the program owner's approach.");
    expect(withoutOwnerName(`Write to ${FIRST.toLowerCase()}.${LAST.toLowerCase()}@state.mn.us or G. ${LAST}.`)).toBe("Write to the program owner or the program owner.");
    expect(withoutOwnerName("Think of it as a digital twin. Digital twins are models.")).toBe("Think of it as a digital model. Digital models are models.");
    expect(withoutOwnerName(`${FIRST} ${LAST} via authorized implementation`, { midSentence: true })).toBe("the program owner via authorized implementation");
    // Other people, a city and ordinary words are left alone.
    const unrelated = `${FIRST} Locke served as governor; e.g. banks and food banks; Detroit and ${FIRST}.`;
    expect(withoutOwnerName(unrelated)).toBe(unrelated);
    expect(carriesOwnerName(unrelated)).toBe(false);
    expect(carriesOwnerName(`ask ${FIRST.toUpperCase()} ${LAST.toUpperCase()}`)).toBe(true);
  });

  it("takes the name out of a written answer and its suggested questions", async () => {
    const { ask } = await import("@/lib/ask/ask");
    const passage = { passageId: 11, resourceId: 7, slug: "inclusive-meetings", title: "Inclusive meetings", parentTitle: null, heading: "", content: "Send materials ahead.", sourceUrl: null };
    ai.retrieve.mockResolvedValue({ passages: [passage], timings: {} });
    ai.write.mockResolvedValue(`${FIRST} ${LAST} built this program, so send materials ahead [1].\n\nQuestions to explore next:\n- How would ${FIRST} ${LAST} open the meeting?\n- What should I send first?`);
    const result = await ask("Who built this program, and what should I send ahead?");
    expect(offending(result.answer)).toEqual([]);
    expect(result.answer).toContain("The program owner built this program");
    expect(result.followUps.join(" ")).not.toMatch(new RegExp(LAST));
    expect(result.timings.guard_owner_name).toBe(1);
  });
});
