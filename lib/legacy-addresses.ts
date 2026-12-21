/**
 * Old addresses from the original One DSD application for content this application already holds (one-codebase plan,
 * step 4). Each old course, lesson, reading, library, resource, policy and share address opens the published library
 * record that came from it (/r/<slug>), found by the record's stored old address (`legacy_href`) the same way the
 * source links are (lib/kb/source-link-paths.ts). A few addresses open a fixed page of this application. An old
 * address with no record opens Learn or the Library with a short note (components/moved-note.tsx), never a dead end.
 *
 * This file only reads an address and chooses among records; lib/legacy-redirect.ts asks the database and answers.
 */
import sourceReadings from "../data/legacy/source-readings.json" with { type: "json" };
import { COURSES_NOT_YET_IMPORTED } from "./dsd-zone.ts";

/** Where a reader lands when an old address has no record: Learn for courses and lessons, the Library otherwise. */
export type MovedKind = "course" | "reading" | "resource" | "policy" | "podcast";

export type LegacyPlan =
  /** Open the first published record whose stored old address is one of these, in order; otherwise `missing`. */
  | { kind: "record"; candidates: string[]; missing: string }
  /** Open this address of this application (or, for a publication, the publisher's own page). */
  | { kind: "fixed"; href: string };

/**
 * Courses the original application did not publish and sent to the Tribal referral page, which points to the person or
 * area responsible (owner, 2026-11-29; the original's next.config.ts and lib/program/retired-features.ts).
 */
export const TRIBAL_REFERRAL_COURSES: ReadonlySet<string> = new Set([
  "dc-l27-geographic-equity-rural-suburban-urban-and-triba", "dc-l41-government-to-government-relations-with-tribal-n",
  "dc-l42-leading-timely-and-meaningful-tribal-consultatio", "dc-s41-the-11-tribal-nations-in-minnesota",
  "dc-s49-tribal-data-sovereignty", "dc-s50-partnering-with-tribal-service-providers",
  "dc-t84-collaborating-with-tribal-nations-as-partners",
  "cultural-intelligence-tribal", "cultural-intelligence-native-american", "cultural-intelligence-alaska-native", "ipe-20-tribal-sovereignty",
]);

/**
 * Courses whose current version is a page of this application other than their library record. The original rebuilt
 * the Equity Analysis Toolkit course after the export; the owner's toolkit player (/learn/equity-toolkit, 2026-12-20)
 * holds that version, while the library record holds the earlier one (wording check of 2026-12-21).
 */
const COURSE_PAGES: Readonly<Record<string, string>> = {
  "dhs-equity-analysis-toolkit": "/learn/equity-toolkit",
  "equity-analysis-toolkit": "/learn/equity-toolkit",
};

/** The retired cultural intelligence workshop: the original opened the cultural values course instead. */
const RETIRED_WORKSHOPS: ReadonlySet<string> = new Set(["drive-cultural-intelligence-workshop", "cultural-intelligence-workshop", "cultural-intelligence-workshop-cohort-1", "verona-mitchell-training"]);
const WORKSHOP_REPLACEMENT = "/courses/cv-understanding-your-lens";

/** Retired planning and evidence references: the original opened the program's logic model instead. */
const RETIRED_REFERENCES: ReadonlySet<string> = new Set(["ref-one-dsd-three-year-plan", "guide-one-dsd-implementation-plan", "ref-dhs-equity-landscape", "ref-minnesota-equity-research"]);
export const LOGIC_MODEL = "/program/model";

/** The two conversations the original published at /podcasts/<id>; both are in the Audio library under the same id. */
const PODCASTS: ReadonlySet<string> = new Set(["equity-toolkit", "anti-racism-public-service"]);

/** The Library collection that holds the 304 readings of "Books and ideas for your work". */
export const READINGS_COLLECTION = "reading-collection";
/** The Library collection that holds the policy summaries. */
export const POLICIES_COLLECTION = "disability-services-policies";

const ID = /^[a-z0-9][a-z0-9._~-]{0,199}$/i;

/** Words from an old identifier for a search, without codes such as "dc-l94" or "reading-068". */
export function searchWords(id: string): string {
  const words = id.toLowerCase().split(/[^a-z0-9]+/).filter(word => word.length > 1 && !/\d/.test(word) && !["dc", "ja", "pn", "lm", "cq", "sm", "ext", "tool", "course", "reading"].includes(word));
  return words.length >= 2 ? words.join(" ") : "";
}

/** The page a reader opens when an old address has no record, with the note that says so. */
export function movedHref(kind: MovedKind, id = ""): string {
  const q = searchWords(id);
  if (kind === "course") return `/learn?${new URLSearchParams({ browse: "all", ...(q ? { q } : {}), moved: kind })}`;
  if (kind === "podcast") return "/audio-library";
  const collection = kind === "reading" ? READINGS_COLLECTION : kind === "policy" ? POLICIES_COLLECTION : "";
  return `/library?${new URLSearchParams({ ...(q ? { q } : collection ? { collection } : {}), moved: kind })}`;
}

const record = (candidates: string[], missing: string): LegacyPlan => ({ kind: "record", candidates, missing });
const fixed = (href: string): LegacyPlan => ({ kind: "fixed", href });

const NOT_YET_IMPORTED: ReadonlySet<string> = new Set(COURSES_NOT_YET_IMPORTED);

/**
 * A course or lesson address: the lesson's record, then its course's record, then Learn. `alias` is true for the
 * other old forms of a course address (/c/, /share/courses/, /library/course-), which open /courses/<id> for a course
 * the original application still supplies (lib/dsd-zone.ts sends that address to it).
 */
function course(id: string | undefined, lesson?: string, alias = false): LegacyPlan {
  if (!id || !ID.test(id)) return fixed(movedHref("course"));
  if (TRIBAL_REFERRAL_COURSES.has(id)) return fixed("/learn/tribal-referral");
  if (Object.hasOwn(COURSE_PAGES, id)) return fixed(COURSE_PAGES[id]);
  if (NOT_YET_IMPORTED.has(id)) return fixed(alias ? `/courses/${id}${lesson && ID.test(lesson) ? `/${lesson}` : ""}` : movedHref("course", id));
  if (RETIRED_WORKSHOPS.has(id)) return record([WORKSHOP_REPLACEMENT], movedHref("course"));
  const selfDirected = /^self-directed-([FIA](?:0[1-9]|1[0-9]|2[0-4]))$/.exec(id);
  if (selfDirected) return fixed(`/learning/self-directed/index.html?course=${selfDirected[1]}`);
  const courseHref = `/courses/${id}`;
  if (lesson && ID.test(lesson)) return record([`${courseHref}/${lesson}`, courseHref], movedHref("course", id));
  return record([courseHref], movedHref("course", id));
}

/** A library resource address (the original also answered /resources/<id> with it). */
function library(id: string | undefined): LegacyPlan {
  if (!id || !ID.test(id)) return fixed(movedHref("resource"));
  const selfDirected = /^self-directed-([FIA](?:0[1-9]|1[0-9]|2[0-4]))$/.exec(id);
  if (selfDirected) return fixed(`/learning/self-directed/index.html?course=${selfDirected[1]}`);
  if (id.startsWith("course-")) return course(id.slice("course-".length), undefined, true);
  if (RETIRED_WORKSHOPS.has(id)) return record([WORKSHOP_REPLACEMENT], movedHref("course"));
  if (RETIRED_REFERENCES.has(id)) return fixed(LOGIC_MODEL);
  return record([`/library/${id}`, `/resources/${id}`], movedHref("resource", id));
}

type SourceReading = { title: string; href?: string };
const SOURCE_READINGS = sourceReadings as Record<string, SourceReading>;

/** A copy of an outside publication the original application kept: the publisher's own page, or the Library. */
function sourceReading(id: string | undefined): LegacyPlan {
  const reading = id && Object.hasOwn(SOURCE_READINGS, id) ? SOURCE_READINGS[id] : undefined;
  if (reading?.href) return fixed(reading.href);
  return fixed(`/library?${new URLSearchParams({ ...(reading ? { q: reading.title } : {}), moved: "reading" })}`);
}

/**
 * What an old address opens, or null when the address is not one of the old addresses this step answers.
 * `pathname` is the decoded path without its query; `query` is the request's query (only /search reads it).
 */
export function legacyPlan(pathname: string, query: URLSearchParams = new URLSearchParams()): LegacyPlan | null {
  const parts = pathname.replace(/\/+$/, "").split("/").slice(1).map(part => part.trim());
  if (!parts.length || parts.some(part => !part || part === "." || part === "..")) return null;
  const [head, a, b, c] = parts;
  switch (head) {
    case "courses":
    case "c":
      // The course index was the list of every course; Learn holds that list now.
      return a ? course(a, b, head === "c") : fixed("/learn?browse=all");
    case "ci":
      // The original's short form of a cultural intelligence course address.
      return a && ID.test(a) ? course(`cultural-intelligence-${a}`, b, true) : fixed(movedHref("course"));
    case "library":
    case "resources":
      if (!a) return fixed("/library");
      return parts.length === 2 ? library(a) : fixed(movedHref("resource"));
    case "share":
      if (a === "courses") return course(b, c, true);
      if (a === "library") return library(b);
      if (a === "equity-toolkit") return fixed(b === "practice" ? "/learn/equity-toolkit/practice" : "/learn/equity-toolkit");
      return fixed(movedHref("resource"));
    case "podcasts":
      return fixed(a && PODCASTS.has(a) ? `/audio-library#podcast-${a}` : "/audio-library");
    case "source-reading":
      return sourceReading(a);
    case "search": {
      const q = query.get("q")?.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 200);
      return fixed(q ? `/library?${new URLSearchParams({ q })}` : "/library");
    }
    case "learn":
      if (a !== "readings") return null;
      if (!b) return fixed(`/library?${new URLSearchParams({ collection: READINGS_COLLECTION })}`);
      return parts.length === 3 && ID.test(b) ? record([`/learn/readings/${b}`], movedHref("reading", b)) : fixed(movedHref("reading"));
    case "community-outreach":
      if (a !== "policies" || !b || parts.length !== 3) return null;
      return ID.test(b) ? record([`/community-outreach/policies/${b}`], movedHref("policy", b)) : fixed(movedHref("policy"));
    default:
      return null;
  }
}

/** A published record as the redirect sees it. */
export type LegacyRecord = { slug: string; kind: string; legacy_href: string | null; parent_slug: string | null };

/** Kinds in the order an old address should open them when several published records share it. */
const KIND_ORDER = ["course", "culture_profile", "lesson", "reading", "dsd_policy"];
const kindRank = (kind: string) => { const i = KIND_ORDER.indexOf(kind); return i >= 0 ? i : kind === "transcript" ? 99 : KIND_ORDER.length; };

/**
 * The record an old address opens: the first candidate address that any published record carries, and among the
 * records carrying it, a course before a lesson before anything else, a transcript last, a top-level record before a
 * part, then the shortest slug. A part stored as "<course address>#part-2" does not answer the course address.
 */
export function chooseRecord(candidates: string[], records: LegacyRecord[]): LegacyRecord | undefined {
  for (const candidate of candidates) {
    const matches = records.filter(item => item.legacy_href === candidate);
    if (!matches.length) continue;
    return [...matches].sort((x, y) => kindRank(x.kind) - kindRank(y.kind)
      || Number(Boolean(x.parent_slug)) - Number(Boolean(y.parent_slug))
      || x.slug.length - y.slug.length || x.slug.localeCompare(y.slug))[0];
  }
  return undefined;
}

/** The address an old address opens, given the published records that carry any of its candidate addresses. */
export function legacyDestination(plan: LegacyPlan, records: LegacyRecord[]): string {
  if (plan.kind === "fixed") return plan.href;
  const chosen = chooseRecord(plan.candidates, records);
  return chosen ? `/r/${encodeURIComponent(chosen.slug)}` : plan.missing;
}
