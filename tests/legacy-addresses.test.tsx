import { renderToStaticMarkup } from "react-dom/server";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const db = vi.hoisted(() => ({ configured: false, rows: [] as unknown[], fail: false, asked: [] as unknown[][] }));
vi.mock("@/lib/db", () => ({
  databaseConfigured: () => db.configured,
  sql: () => (_strings: TemplateStringsArray, ...values: unknown[]) => { db.asked.push(values); return db.fail ? Promise.reject(new Error("down")) : Promise.resolve(db.rows); },
}));
import { chooseRecord, legacyDestination, legacyPlan, movedHref, searchWords, TRIBAL_REFERRAL_COURSES, type LegacyRecord } from "@/lib/legacy-addresses";
import { legacyRedirect } from "@/lib/legacy-redirect";
import { ORIGINAL_APPLICATION_GROUPS, suppliedByOriginal } from "@/lib/dsd-zone";
import { addedPolicyResources, policyBody, type OutreachPolicy } from "@/lib/kb/added-policies";
import { MovedNote, movedKind } from "@/components/moved-note";
import { CoursePodcast, coursePodcastSlugs } from "@/components/course-podcast";
import { readingGuide } from "@/lib/legacy-readings";
import ReadingPathwaysPage from "@/app/learn/readings/pathways/page";
import ServiceNoticePractice from "@/app/learn/readings/practice/service-notice/page";
import { namesWorkingGroup } from "@/lib/kb/working-group-wording";
import { authoredPackCourses } from "@/lib/kb/authored-courses";
import sourceReadings from "@/data/legacy/source-readings.json";

/**
 * Step 4 of docs/ONE-CODEBASE-PLAN.md: old course, lesson, reading, library, resource, policy, share, podcast and
 * search addresses of the original application open the same content in this application.
 */
afterEach(() => { vi.unstubAllEnvs(); db.configured = false; db.rows = []; db.fail = false; db.asked = []; });

const resourcesFile = "data/kb/resources.jsonl";
type ImportRecord = LegacyRecord & { status: string; title: string; body: string; summary: string; legacy_id: string; collection_id: string };
const imported = (): ImportRecord[] => readFileSync(resourcesFile, "utf8").split("\n").filter(Boolean).map(line => JSON.parse(line));
/** Published records whose parent (if any) is published, as the redirect's query selects them. */
function publishedRecords(): LegacyRecord[] {
  const all = imported();
  const bySlug = new Map(all.map(r => [r.slug, r]));
  return all.filter(r => r.status === "published" && (!r.parent_slug || bySlug.get(r.parent_slug)?.status === "published"))
    .map(({ slug, kind, legacy_href, parent_slug }) => ({ slug, kind, legacy_href, parent_slug }));
}

const BANNED = /checked on|last checked|last reviewed|as of [A-Z][a-z]+ \d{1,2}, 20\d\d|saves nothing|does not record (?:who|what)|stays on this page|no sign-in|without signing in|\bpilot\b|digital twin|fictional|\bKelly\b|\bJohn\b|IT integration|enterprise system|(?:you|staff) (?:are required|must complete)|completion target/i;

const resolve = (path: string, records: LegacyRecord[] = [], query = "") => {
  const plan = legacyPlan(path, new URLSearchParams(query));
  return plan ? legacyDestination(plan, records) : null;
};

describe("what each old address opens", () => {
  const records: LegacyRecord[] = [
    { slug: "conflict-at-work", kind: "course", legacy_href: "/courses/conflict-at-work", parent_slug: null },
    { slug: "conflict-at-work--podcast", kind: "transcript", legacy_href: "/courses/conflict-at-work", parent_slug: "conflict-at-work" },
    { slug: "conflict-at-work--which-kind", kind: "lesson", legacy_href: "/courses/conflict-at-work/cw-which", parent_slug: "conflict-at-work" },
    { slug: "so-you-want-to-talk-about-race", kind: "reading", legacy_href: "/learn/readings/reading-001", parent_slug: null },
    { slug: "access-checks", kind: "job_aid", legacy_href: "/library/ja-access-checks", parent_slug: null },
    { slug: "consumer-support-grant-policy-summary", kind: "dsd_policy", legacy_href: "/community-outreach/policies/consumer-support-grant", parent_slug: null },
    { slug: "assertive-communication--part-2", kind: "lesson", legacy_href: "/courses/assertive-communication#part-2", parent_slug: "assertive-communication" },
    { slug: "cv-understanding-your-lens", kind: "course", legacy_href: "/courses/cv-understanding-your-lens", parent_slug: null },
    { slug: "cultural-intelligence-asia", kind: "course", legacy_href: "/courses/cultural-intelligence-asia", parent_slug: null },
  ];
  it.each([
    ["/courses/conflict-at-work", "/r/conflict-at-work"],
    ["/courses/conflict-at-work/", "/r/conflict-at-work"],
    ["/courses/conflict-at-work/cw-which", "/r/conflict-at-work--which-kind"],
    ["/courses/conflict-at-work/no-such-lesson", "/r/conflict-at-work"],
    ["/courses/conflict-at-work/cw-which/extra", "/r/conflict-at-work--which-kind"],
    ["/c/conflict-at-work", "/r/conflict-at-work"],
    ["/c/conflict-at-work/cw-which", "/r/conflict-at-work--which-kind"],
    ["/ci/asia", "/r/cultural-intelligence-asia"],
    ["/library/course-conflict-at-work", "/r/conflict-at-work"],
    ["/share/courses/conflict-at-work", "/r/conflict-at-work"],
    ["/share/courses/conflict-at-work/cw-which", "/r/conflict-at-work--which-kind"],
    ["/learn/readings/reading-001", "/r/so-you-want-to-talk-about-race"],
    ["/library/ja-access-checks", "/r/access-checks"],
    ["/resources/ja-access-checks", "/r/access-checks"],
    ["/share/library/ja-access-checks", "/r/access-checks"],
    ["/community-outreach/policies/consumer-support-grant", "/r/consumer-support-grant-policy-summary"],
    ["/courses/assertive-communication", "/learn?browse=all&q=assertive+communication&moved=course"],
    // Retired or referral-only courses go where the original application sent them.
    ["/courses/cultural-intelligence-workshop", "/r/cv-understanding-your-lens"],
    ["/library/verona-mitchell-training", "/r/cv-understanding-your-lens"],
    ["/courses/ipe-20-tribal-sovereignty", "/learn/tribal-referral"],
    ["/courses/dhs-equity-analysis-toolkit", "/learn/equity-toolkit"],
    ["/courses/dhs-equity-analysis-toolkit/ea-scope", "/learn/equity-toolkit"],
    ["/c/dhs-equity-analysis-toolkit", "/learn/equity-toolkit"],
    ["/ci/tribal", "/learn/tribal-referral"],
    ["/share/courses/dc-s49-tribal-data-sovereignty", "/learn/tribal-referral"],
    ["/library/ref-one-dsd-three-year-plan", "/program/model"],
    ["/resources/ref-dhs-equity-landscape", "/program/model"],
    ["/library/self-directed-F07", "/learning/self-directed/index.html?course=F07"],
    ["/courses/self-directed-A21", "/learning/self-directed/index.html?course=A21"],
    // Index pages.
    ["/courses", "/learn?browse=all"],
    ["/c", "/learn?browse=all"],
    ["/resources", "/library"],
    ["/learn/readings", "/library?collection=reading-collection"],
    ["/share/equity-toolkit", "/learn/equity-toolkit"],
    ["/share/equity-toolkit/practice", "/learn/equity-toolkit/practice"],
    ["/podcasts", "/audio-library"],
    ["/podcasts/equity-toolkit", "/audio-library#podcast-equity-toolkit"],
    ["/podcasts/anti-racism-public-service", "/audio-library#podcast-anti-racism-public-service"],
    ["/podcasts/no-such", "/audio-library"],
    ["/search", "/library"],
    // No record: Learn or the Library, with the note.
    ["/courses/dc-l94-equity-and-ethics-in-ai-and-automation", "/learn?browse=all&q=equity+and+ethics+in+ai+and+automation&moved=course"],
    ["/learn/readings/reading-068", "/library?collection=reading-collection&moved=reading"],
    ["/library/ext-gone", "/library?moved=resource"],
    ["/community-outreach/policies/gone", "/library?collection=disability-services-policies&moved=policy"],
    ["/library/a/b", "/library?moved=resource"],
    ["/share/anything", "/library?moved=resource"],
  ])("%s opens %s", (path, expected) => {
    expect(resolve(path, records)).toBe(expected);
  });

  it("keeps a reader's search", () => {
    expect(resolve("/search", [], "q=waiver%20reimagine")).toBe("/library?q=waiver+reimagine");
    expect(resolve("/search", [], "q=%20%20")).toBe("/library");
  });

  it("opens the publisher's own page for a copied publication, and the Library for any other", () => {
    const [id, reading] = Object.entries(sourceReadings)[0];
    expect(resolve(`/source-reading/${id}`)).toBe(reading.href);
    expect(resolve("/source-reading/unknown")).toBe("/library?moved=reading");
    expect(resolve("/source-reading")).toBe("/library?moved=reading");
    for (const entry of Object.values(sourceReadings) as Array<{ title: string; href?: string }>) if (entry.href) expect(entry.href).toMatch(/^https:\/\//);
  });

  it("is not used for any other address", () => {
    for (const path of ["/learn", "/learn/leadership", "/community-outreach", "/community-outreach/policies", "/community-outreach/policies/a/b", "/library-x", "/", "/r/x", "/courses//x", "/courses/../etc"]) {
      expect(legacyPlan(path), path).toBeNull();
    }
  });

  it("never opens a transcript or a part when its course carries the same old address", () => {
    expect(chooseRecord(["/courses/conflict-at-work"], records)?.slug).toBe("conflict-at-work");
    expect(chooseRecord(["/courses/conflict-at-work"], [...records].reverse())?.slug).toBe("conflict-at-work");
    expect(chooseRecord(["/courses/x"], records)).toBeUndefined();
  });

  it("searches Learn or the Library with readable words from the old identifier", () => {
    expect(searchWords("dc-l94-equity-and-ethics-in-ai-and-automation")).toBe("equity and ethics in ai and automation");
    expect(searchWords("reading-068")).toBe("");
    expect(searchWords("ja-access")).toBe("");
    expect(movedHref("podcast")).toBe("/audio-library");
  });

  it("names the Tribal courses the original application referred", () => {
    expect(TRIBAL_REFERRAL_COURSES.size).toBe(11);
  });
});

describe("the redirect", () => {
  const call = (path: string) => legacyRedirect(new Request(`https://dsd.example${path}`));

  it("answers with a temporary, relative redirect to the record the database names", async () => {
    db.configured = true;
    db.rows = [{ slug: "conflict-at-work", kind: "course", legacy_href: "/courses/conflict-at-work", parent_slug: null }];
    const response = await call("/c/conflict-at-work?from=x");
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("/r/conflict-at-work");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(db.asked).toEqual([[["/courses/conflict-at-work"]]]);
  });

  it("opens Learn or the Library with the note when there is no record, no database or a database error", async () => {
    expect((await call("/courses/gone-away-course")).headers.get("location")).toBe("/learn?browse=all&q=gone+away&moved=course");
    db.configured = true;
    expect((await call("/learn/readings/reading-999")).headers.get("location")).toBe("/library?collection=reading-collection&moved=reading");
    db.fail = true;
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await call("/library/ja-access-checks")).headers.get("location")).toBe("/library?q=access+checks&moved=resource");
    expect((await call("/courses/%E0%A4%A")).status).toBe(307);
    expect((await call("/courses//x")).headers.get("location")).toBe("/learn?browse=all&moved=course");
  });

  it("asks the database nothing for a fixed destination", async () => {
    db.configured = true;
    expect((await call("/search?q=CADI")).headers.get("location")).toBe("/library?q=CADI");
    expect((await call("/podcasts/equity-toolkit")).headers.get("location")).toBe("/audio-library#podcast-equity-toolkit");
    expect(db.asked).toEqual([]);
  });
});

describe("the routes and the fallback list", () => {
  const ROUTES = ["courses/[[...path]]", "c/[[...path]]", "ci/[[...path]]", "library/[...path]", "resources/[[...path]]", "share/[[...path]]",
    "podcasts/[[...path]]", "source-reading/[[...path]]", "search", "learn/readings/[[...path]]", "community-outreach/policies/[id]"];
  it.each(ROUTES)("app/%s/route.ts answers GET and HEAD with the redirect", async route => {
    const source = readFileSync(`app/${route}/route.ts`, "utf8");
    expect(source).toMatch(/export const GET = legacyRedirect;/);
    expect(source).toMatch(/export const HEAD = legacyRedirect;/);
  });

  it("no longer sends step 4's addresses to the original application", () => {
    expect(ORIGINAL_APPLICATION_GROUPS.some(group => group.step === 4)).toBe(false);
    for (const path of ["/courses/conflict-at-work", "/c/x", "/ci/x", "/learn/readings/reading-001", "/library/tool-idi", "/resources/x", "/share/courses/x", "/podcasts/x", "/source-reading/x", "/search"]) {
      expect(suppliedByOriginal(path), path).toBe(false);
    }
  });

  it("keeps the files the original served under /library, from this application's storage", () => {
    const original = readFileSync("lib/media/original-files.ts", "utf8");
    expect(original).toContain('"/library/equity-review-tools/"');
    expect(original).toContain('"/library/one-dsd-planning/"');
  });
});

/** Old addresses the 2027 code and data link to (the address checklist's own scan), by group. */
function linkedAddresses(): string[] {
  const found = new Set<string>();
  const pattern = /["'`(](\/[A-Za-z0-9_.%~-][A-Za-z0-9_.%~\/-]{0,300})(?:[?#][^"'`)\s]{0,300})?["'`)]/g;
  const skip = new Set(["node_modules", ".next", "output", ".git", "kb", "retired-media", "legacy"]);
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      const info = statSync(path);
      if (info.isDirectory()) { if (!skip.has(name)) walk(path); continue; }
      if (!/\.(tsx?|mjs|json|md)$/.test(name) || /\.test\./.test(name) || info.size > 20_000_000) continue;
      for (const match of readFileSync(path, "utf8").matchAll(pattern)) found.add(match[1].replace(/\/+$/, ""));
    }
  };
  for (const dir of ["app", "components", "lib", "data"]) walk(dir);
  return [...found];
}

describe.runIf(existsSync(resourcesFile))("every old address the 2027 pages link to, against the import file", () => {
  const records = publishedRecords();
  const linked = linkedAddresses();
  const groups = {
    course: linked.filter(a => /^\/(courses|c)\/[^/]+(\/[^/]+)?$/.test(a) && a !== "/courses/x/y"),
    reading: linked.filter(a => /^\/learn\/readings\/reading-\d{3}$/.test(a)),
    policy: linked.filter(a => /^\/community-outreach\/policies\/[^/]+$/.test(a)),
    library: linked.filter(a => /^\/(library|resources)\/[a-z0-9-]+$/.test(a) && !/^\/library\/(asset|areas|equity-review-tools|one-dsd-planning)$/.test(a)),
  };
  // The two retired AI courses: the original application opened its course list for them too.
  const RETIRED = new Set(["/courses/dc-l94-equity-and-ethics-in-ai-and-automation", "/courses/dc-s99-responsible-use-of-ai-tools-at-work",
    "/library/course-dc-l94-equity-and-ethics-in-ai-and-automation", "/library/course-dc-s99-responsible-use-of-ai-tools-at-work", "/learn/readings/reading-068"]);

  it("opens every course, lesson, reading, policy summary and library item from its own old address", () => {
    // The plan's counts (section 1.3): 489 linked courses, 304 readings, 282 policies, 28 library items. Since this step
    // the research catalog links to /r/ directly, so the counts are taken from the records themselves.
    const own = (pattern: RegExp, kinds: string[]) => records.filter(r => r.legacy_href && pattern.test(r.legacy_href) && kinds.includes(r.kind));
    const courses = own(/^\/courses\/[^/#]+$/, ["course", "culture_profile"]);
    const lessons = own(/^\/courses\/[^/#]+\/[^/#]+$/, ["lesson"]);
    const readings = own(/^\/learn\/readings\/reading-\d{3}$/, ["reading"]);
    const policies = own(/^\/community-outreach\/policies\/[^/]+$/, ["dsd_policy"]);
    const library = own(/^\/library\/[^/]+$/, ["job_aid", "tool", "practice_note", "learning_module", "checklist", "external_reference", "question_bank"]);
    expect(courses.length).toBeGreaterThanOrEqual(489);
    expect(lessons.length).toBeGreaterThanOrEqual(3838);
    expect(readings).toHaveLength(304);
    expect(policies).toHaveLength(282);
    expect(library.length).toBeGreaterThanOrEqual(28);
    // The rebuilt toolkit course opens the toolkit player.
    const elsewhere = (href: string) => href.split("/")[2] === "dhs-equity-analysis-toolkit";
    const wrong = [...courses, ...lessons, ...readings, ...policies, ...library].filter(r => !elsewhere(r.legacy_href!) && resolve(r.legacy_href!, records) !== `/r/${encodeURIComponent(r.slug)}`)
      .map(r => `${r.legacy_href} -> ${resolve(r.legacy_href!, records)} (expected /r/${r.slug})`);
    expect(wrong).toEqual([]);
  });

  it.each(Object.keys(groups) as Array<keyof typeof groups>)("each %s address opens its library record", group => {
    const missing = groups[group].filter(address => !RETIRED.has(address)).flatMap(address => {
      const destination = resolve(address, records);
      return destination?.startsWith("/r/") || destination === "/learn/tribal-referral" || destination === "/learn/equity-toolkit" || destination?.startsWith("/learning/self-directed/") ? [] : [`${address} -> ${destination}`];
    });
    expect(missing).toEqual([]);
    for (const address of RETIRED) if (groups[group].includes(address)) expect(resolve(address, records)).toMatch(/moved=/);
  });

  it("imports the 8 policy summaries written after the export, in the form of the other 274", () => {
    const policies = imported().filter(r => r.kind === "dsd_policy");
    expect(policies).toHaveLength(282);
    const added = policies.filter(r => r.legacy_id.startsWith("community-outreach-policy:"));
    expect(added).toHaveLength(8);
    for (const record of added) {
      expect(record.collection_id).toBe("disability-services-policies");
      expect(record.title).toMatch(/ \(policy summary\)$/);
      expect(namesWorkingGroup(`${record.title}\n${record.summary}\n${record.body}`), record.slug).toBe(false);
      expect(`${record.title}\n${record.body}`).not.toMatch(BANNED);
    }
  });

  it("links every reading, course and tool in the reading guide to a page that answers", () => {
    const slugs = new Set(records.map(r => r.slug));
    const { sections, pathways } = readingGuide();
    expect(sections.flatMap(s => s.readings)).toHaveLength(304);
    for (const reading of sections.flatMap(s => s.readings)) expect(slugs.has(reading.slug), reading.id).toBe(true);
    for (const path of pathways) expect(slugs.has(path.course.slug), path.course.slug).toBe(true);
  });
});

describe("the added policy summaries", () => {
  const policy: OutreachPolicy = {
    id: "example-rule", title: "Example rule", programs: ["Brain Injury Waiver"], appliesTo: ["lead agencies"], summary: "A summary.",
    requires: ["Do the first thing", "Do the second thing."], equityCheck: ["Check who is missing."], effective: "2027-01-01", lastUpdated: "",
    source: { title: "Minnesota Statutes 1.01", url: "https://www.revisor.mn.gov/statutes/cite/1.01", date: "2026" },
  };
  it("lay out the policy file's own words line by line, as the exported summaries are", () => {
    expect(policyBody(policy)).toBe([
      "Example rule.", "A summary.", "Programs: Brain Injury Waiver.", "Applies to: lead agencies.",
      "What it requires: Do the first thing. Do the second thing.", "What to check for equity: Check who is missing.",
      "Effective: 2027-01-01.", "Source: Minnesota Statutes 1.01, 2026. https://www.revisor.mn.gov/statutes/cite/1.01",
    ].join("\n"));
  });
  it("skip a policy a record already carries, and never reuse a slug", () => {
    expect(addedPolicyResources([policy], [{ slug: "x", legacy_href: "/community-outreach/policies/example-rule" }])).toEqual([]);
    const [added] = addedPolicyResources([policy], [{ slug: "example-rule-policy-summary", legacy_href: "/x" }]);
    expect(added.slug).toBe("example-rule-policy-summary-2");
    expect(added.legacy_href).toBe("/community-outreach/policies/example-rule");
    expect(added.status).toBe("published");
  });
});

describe("what the reader sees", () => {
  it("explains a missing old address on Learn and the Library in plain words", () => {
    for (const kind of ["course", "reading", "resource", "policy", "podcast"] as const) {
      const markup = renderToStaticMarkup(MovedNote({ kind, searched: true })!);
      expect(markup).toContain("earlier version of this program");
      expect(markup).toContain('role="status"');
      expect(markup).not.toMatch(BANNED);
    }
    expect(MovedNote({ kind: movedKind("other"), searched: false })).toBeNull();
    expect(movedKind(["course"])).toBeUndefined();
    expect(movedKind("course")).toBe("course");
  });

  it("keeps the course podcasts on their course pages, with the conversation and no reader's name", () => {
    expect(coursePodcastSlugs()).toHaveLength(8);
    for (const slug of coursePodcastSlugs()) {
      const markup = renderToStaticMarkup(CoursePodcast({ slug, title: "A course" })!);
      expect(markup).toMatch(/<audio[^>]+src="\/learning\/(?:completed-)?course-podcasts\//);
      expect(markup).toContain("Read the conversation");
      expect(markup.replace(/<[^>]+>/g, " ")).not.toMatch(/\bKelly\b|\bJohn\b/);
    }
    expect(CoursePodcast({ slug: "no-podcast", title: "x" })).toBeNull();
  });

  it.each(["dsd", "dhs"])("renders the reading guide and its practice page on %s without banned wording", async unit => {
    vi.stubEnv("PAC_UNIT", unit);
    for (const page of [ReadingPathwaysPage(), ServiceNoticePractice()]) {
      const markup = renderToStaticMarkup(page);
      expect(markup).toMatch(/<h1/);
      // Book authors keep their names (Nataly Kelly, john a. powell, John O'Brien and others); these pages name no voice reader.
      const withoutAuthors = markup.replace(/<li><a href="\/r\/[^"]+">[^<]*<\/a>, [^<]*<\/li>/g, "");
      expect(withoutAuthors.replace(/<[^>]+>/g, " ")).not.toMatch(BANNED);
      for (const [, href] of markup.matchAll(/href="(\/[^"#?]*)/g)) {
        expect(href.startsWith("/r/") || ["/library", "/learn/equity-toolkit/practice", "/support", "/practice/measurement", "/practice/clas", "/practice/gp-13",
          "/minnesota-communities", "/learn/readings/practice/service-notice", "/learn/readings/pathways", "/program/implementation", "/videos/practice/north-crossing.mp4", "/api/downloads/page"].includes(href), href).toBe(true);
      }
    }
  });
});

describe.runIf(existsSync(resourcesFile) && existsSync("data/rise/_videos.json"))("courses added from the original application (step 4)", () => {
  const records = publishedRecords();
  const added = imported().filter(r => r.legacy_id.startsWith("added-pack:"));

  it("imports the 56 courses the export lacked or held in an earlier version, with their 246 lessons", () => {
    // A course written in this repository joins the catalog the same way (lib/kb/authored-courses.ts) and is not one of the 56.
    const written = authoredPackCourses().map(course => `added-pack:${course.courseId}`);
    const fromOriginal = added.filter(r => !written.some(id => r.legacy_id === id || r.legacy_id.startsWith(`${id}/`)));
    expect(added.length - fromOriginal.length).toBe(13);
    expect(fromOriginal.filter(r => r.kind === "course")).toHaveLength(56);
    expect(fromOriginal.filter(r => r.kind === "lesson")).toHaveLength(246);
    for (const id of ["ls-01-authoritarian", "ls-16-inclusive", "cn-what-a-navigator-does", "cw-workload-burnout", "bf-07-when-to-stop-and-route-it", "cpn-06-awareness-to-action", "gc-mhra-public-services", "wsc-01-what-this-framework-is", "dc-s3-equity-vs-equality"]) {
      expect(resolve(`/courses/${id}`, records), id).toMatch(/^\/r\//);
    }
    // The rebuilt Equity vs. equality replaces the earlier one and keeps its lesson addresses' slugs.
    expect(imported().filter(r => r.legacy_href?.startsWith("/courses/dc-s3-equity-vs-equality/") && r.status === "published")).toHaveLength(7);
    expect(resolve("/courses/dc-s3-equity-vs-equality/dc-s3-equity-vs-equality-1", records)).toBe("/r/dc-s3-equity-vs-equality--describe-equality-and-equity-without-making-them-o");
  });

  it("opens every added lesson in the course layout of December 20", () => {
    const ids = [...new Set(added.filter(r => r.kind === "course").map(r => r.legacy_href!.slice("/courses/".length)))];
    for (const id of ids) {
      const file = JSON.parse(readFileSync(`data/rise/${id}.json`, "utf8")) as { lessons: Array<{ slug: string; bodySha256: string | null; reason?: string }> };
      expect(file.lessons.filter(lesson => !lesson.bodySha256).map(lesson => `${lesson.slug}: ${lesson.reason}`), id).toEqual([]);
    }
  });

  it("stores each lesson as the page shows it, so the reviewed source-link repairs leave it in the course layout", async () => {
    const { repairSourceLinks } = await import("@/lib/kb/external-link-repairs");
    expect(added.filter(r => r.kind === "lesson" && repairSourceLinks(r.body) !== r.body).map(r => r.slug)).toEqual([]);
  });

  it("keeps each lesson's discussion video at its address, with captions and the conversation", () => {
    const videos = JSON.parse(readFileSync("data/rise/_videos.json", "utf8")) as Record<string, { src: string; captions: string; transcript: string[] }>;
    expect(Object.keys(videos)).toHaveLength(87);
    for (const [key, video] of Object.entries(videos)) {
      expect(video.src, key).toMatch(/^\/learning-media\/rise\/.+\.mp4$/);
      expect(video.captions, key).toMatch(/\.vtt$/);
      expect(video.transcript.length, key).toBeGreaterThan(0);
      expect(records.some(r => r.legacy_href === `/courses/${key}`), key).toBe(true);
    }
  });
});

describe("practice material from the original lesson player", () => {
  const entries = (JSON.parse(readFileSync("data/legacy/lesson-practice.json", "utf8")) as { lessons: Array<{ courseId: string; lessonId: string; blocks: unknown[] }> }).lessons;
  it("carries the 44 lessons' examples, conversations and timelines, each to a lesson this application publishes", () => {
    expect(entries).toHaveLength(44);
    if (existsSync(resourcesFile)) {
      const hrefs = new Set(publishedRecords().map(r => r.legacy_href));
      for (const entry of entries) expect(hrefs.has(`/courses/${entry.courseId}/${entry.lessonId}`), `${entry.courseId}/${entry.lessonId}`).toBe(true);
    }
  });
  it("plays the 12 practice recordings from their own addresses, which this application serves from storage", async () => {
    const text = readFileSync("data/legacy/lesson-practice.json", "utf8");
    const recordings = [...new Set([...text.matchAll(/"src": "(\/audio\/learning-examples\/[^"]+)"/g)].map(m => m[1]))];
    expect(recordings).toHaveLength(12);
    const { originalFileKey } = await import("@/lib/media/original-files");
    for (const src of recordings) expect(originalFileKey(src.split("?")[0]), src).toBeTruthy();
    expect(text).not.toMatch(/\bKelly\b|\bJohn\b|\bpilot\b|fictional|checked on|digital twin/i);
  });
  it("renders a practice section on its lesson and nothing on other lessons", async () => {
    const { LessonPractice } = await import("@/components/lesson-practice");
    for (const entry of entries) {
      const markup = renderToStaticMarkup(LessonPractice({ legacyHref: `/courses/${entry.courseId}/${entry.lessonId}` })!);
      expect(markup).toMatch(/<h2 id="practice-/);
    }
    expect(LessonPractice({ legacyHref: "/courses/conflict-at-work/no-such-lesson" })).toBeNull();
  });
});
