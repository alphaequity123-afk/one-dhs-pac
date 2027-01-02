/**
 * Owner rule, January 1, 2027, for both applications: a page never shows the date of a source. That covers when
 * a source was published, posted, updated, reviewed, checked or accessed, and the date after its name in a citation.
 *
 * Dates that are the subject stay: events, laws, when a rule takes effect, and the year a figure describes.
 * Written content is corrected at its source; this is the one place that removes the dates from text the
 * application did not write itself, such as library records, downloads and Ask's answers.
 */

import { WITHOUT_ITS_DATE } from "./source-date-wording";

const MONTH = "(?:January|February|March|April|May|June|July|August|September|October|November|December|(?:Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)\\.?)";
const YEAR = "(?:19|20)\\d\\d";
const FULL = `(?:${MONTH} \\d{1,2}(?:[-–]\\d{1,2})?,? ${YEAR}|\\d{1,2} ${MONTH} ${YEAR}|${YEAR}-\\d\\d-\\d\\d|\\d{1,2}/\\d{1,2}/(?:${YEAR}|\\d\\d))`;
const DATE = `(?:${FULL}|(?:(?:early|late|mid|spring|summer|fall|autumn|winter)[ -])?(?:${MONTH} )?${YEAR}[a-c]?)(?![\\d/-])`;
const DONE = "(?:(?:last|first|most recently|originally|initially|page|article|story) )?(?:last )?(?:reviewed and updated|updated|reviewed|revised|checked|verified|confirmed|accessed|retrieved|modified|published|posted|issued|dated|issue date|publication date|revision date)";
/** "last modified Jan. 14, 2026", "dated November 27, 2023 and accepted January 17, 2024" */
const NOTE = `${DONE}:? (?:(?:on|in) )?${DATE}(?: and (?:accepted|updated|revised|reviewed|modified) (?:(?:on|in) )?${DATE})?`;
/** Text may be read inside a stored file, where a new line is written as a backslash and an n. */
const LINE = "\\n|\\\\n";

const ONLY_NOTES = new RegExp(`\\s?\\((?:${NOTE})(?:[;,] (?:${NOTE}))*\\)`, "gi");
const SENTENCE = new RegExp(`(^|[.!?]["”’]? |· |${LINE})${NOTE}(?:\\. ?| · |(?=${LINE}|$))`, "gi");
const VERB_THEN_PLACE = new RegExp(`(^|[.!?]["”’]? |${LINE})(${DONE}) (?:(?:on|in) )?${DATE}(?= (?:in|by|at) )`, "gi");
const ASIDE = new RegExp(`, ${NOTE}(?:(, )(?=(?:and|or|but|with|https?:))|,(?= [a-z])|(?!\\w))`, "gi");
const AFTER_NOUN = new RegExp(`\\b(page|site|report|FAQ|FAQs|regulation|listing|record|guide|manual|article|plan|study|policy|version|document|memo|notice|survey|brief|story|sources) ${NOTE}(?:,(?= [a-z]))?`, "gi");
/**
 * A reference list entry, "Flynn, F. J. (2007). What breaks a leader" or "Kim and Van Dyne (2012). Applied
 * Psychology". Only a list of authors counts, so "the Triumph of the Cuban Revolution (1959)." keeps its year.
 */
const AUTHOR = "(?:[A-Z][\\w'’.-]*|and|colleagues|et|al\\.|de|del|la|van|der|von|&)";
const REFERENCE = new RegExp(`((?:\\b[A-Z]\\.|\\bet al\\.|\\band colleagues)|(?:^|["“]|${LINE})${AUTHOR}(?:,? ${AUTHOR}){0,11}) \\(${DATE}(?:, ${MONTH}(?: \\d{1,2})?)?\\)\\.(?= ?["“A-Z]| ?$)`, "g");
/** "Nov. 3, 2026" is one date, never a name with a year after it. */
const NOT_A_DAY = `(?<!${MONTH} \\d{1,2}(?:[-–]\\d{1,2})?)`;
/** Names before a comma that are not sources: a place or a court, and the novels whose years are literary history. */
const SUBJECT = "(?!(?:(?:19|20)\\d\\d|Minneapolis|St\\. Paul|Shakopee|Duluth|Rochester|AIM in Minneapolis|\\d+(?:st|nd|rd|th) Cir\\.|The Souls of Black Folk|Their Eyes Were Watching God|Cane|Native Son|Invisible Man|The Fire Next Time|Go Tell It on the Mountain|A Raisin in the Sun),)";
/** A citation in parentheses or a link: the name of a source first, its date after a comma. */
const CITED = new RegExp(`([(\\[;] ?)(${SUBJECT}(?:(?!(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day,)[A-Z"“'‘\\d][^()\\[\\];]{1,150}?))${NOT_A_DAY}, (?:${NOTE}|${DATE})(?=[)\\];])`, "g");
const TRAILING = new RegExp(`(?:${NOT_A_DAY}, (?:${NOTE}|${DATE})| \\((?:${NOTE}|${FULL}|${DATE})\\))\\.?$`, "i");

/** "The Star Tribune (July 31, 2025) places": an outlet with the day it ran the story, and nothing else, in parentheses. */
const OUTLET = new RegExp(`\\b(Journal|Tribune|News|Times|Compass|Press|Magazine|Reporter|Recorder|Northeaster|Radio|MinnPost|MNopedia|Axios|WCCO|KSTP|KARE 11|FOX 9|CNN|NPR|MPR|PBS|STAT) \\((?:${NOTE}|${FULL})\\)`, "g");
/** A line that ends with a day in parentheses is an entry in a list of sources. A sentence about an event ends with a full stop. */
const LIST_LINE = new RegExp(`(?<=[\\w"”’)?!.]) \\((?:${FULL})\\)(?= ?(?:${LINE}))`, "g");
const SUMMARY_TITLE = new RegExp(` \\(${FULL}\\)(?= \\(policy summary\\))`, "g");
const TWO_DAYS = new RegExp(`(\\([^()]{2,80}), ${MONTH} \\d{1,2}(?:,| and) ${MONTH} \\d{1,2}, ${YEAR}(?=[);])`, "g");
/** "As of Oct. 31, 2026, no schedule had been posted": the day someone looked, not the day something took effect. */
const LOOKED = new RegExp(`\\bAs (?:of|reviewed on|checked on) ${MONTH} (?:\\d{1,2}, )?${YEAR}, (?=(?:no|its|their|neither|none|the (?:office|page|site|website))\\b)(\\w)`, "g");
const WE_CHECKED = new RegExp(`, which we checked (?:on|in) ${DATE}(?=[.,;])`, "g");
const WHEN_CHECKED = new RegExp(`\\bchecked(?: as of| on| in) ${DATE}`, "g");
const DIRECTORY = new RegExp(`\\b(directory|block|brochure|schedule|website|roster|list|menu)(,?) ${NOTE}(?:,(?= [a-z]))?`, "gi");
const ROSTER = new RegExp(` \\((?:[a-z]+ )${NOTE}\\)`, "g");

/** Inside the name of a source any day in parentheses is its own date: "Korean corn dogs are here (Aug. 19, 2024). Sahan Journal". */
const IN_LABEL = new RegExp(` \\((?:${FULL})(?:; (?:${FULL}))*\\)`, "g");

/**
 * Library records carry their own forms: a day alone on a line, a day after the name of a source, and notes such as
 * "Published 2009; read with current statutes". Each pair is what to find and what to put in its place.
 */
const START = `(^|[.!?)]["”’]? |${LINE})`;
const capital = (before: string, next: string) => before + next.toUpperCase();
const EDITION = "((?:second|third|fourth|fifth|sixth|revised|expanded|updated|paperback|anniversary|new)(?: and (?:expanded|updated))?(?: [a-z]+)? edition)";
const BOOK = "(It|The book|This book|The primer)";
const IN_RECORDS: [RegExp, string | ((...found: string[]) => string)][] = [
  [new RegExp(`(?:${LINE})${YEAR}-\\d\\d-\\d\\d(?=${LINE}|$)`, "g"), ""],
  [new RegExp(`([.!?)]["”’]?) ${YEAR}-\\d\\d-\\d\\d(?=\\s|$)`, "g"), "$1"],
  [new RegExp(`(?: \\((?:issue date|initial effective date) [^()]*\\))?, ${YEAR}-\\d\\d-\\d\\d(?=\\.(?: |${LINE}|$))`, "g"), ""],
  [new RegExp(`(^|[.!?] |${LINE})(?:Last updated|Effective): ${YEAR}-\\d\\d\\.(?: |${LINE}|$)`, "g"), "$1"],
  [new RegExp(`(^|${LINE}| )Checked as up to date as of ${DATE}\\. ?`, "g"), "$1"],
  [new RegExp(` \\(${DONE} ${DATE} on its face(?:; read for this course)?\\)`, "g"), ""],
  [new RegExp(`${START}(?:File metadata )?(?:Last |First )?(?:dated|published|issued|revised|updated|posted|(?:checked|text) as current) (?:in )?${DATE}(?:;|,(?= it )| and(?= [a-z])) ([a-z])`, "gi"), (_all, before, next) => capital(before, next)],
  [new RegExp(`${START}Posted ${DATE}, not refreshed\\. ?`, "g"), "$1"],
  [new RegExp(`\\b(guidance|opinion) dated ${DATE}(?:,(?= [a-z]))?`, "gi"), "$1"],
  [new RegExp(`\\bThe (?:[a-z]+ )?page (?:is|was) (?:last )?(?:dated|updated|reviewed|revised) (?:in )?${DATE}(?:;|, so) ([a-z])`, "g"), (_all, next) => next.toUpperCase()],
  [new RegExp(`\\bThe ((?:[a-z]+ )?page) (?:is|was) (?:last )?(?:dated|updated|reviewed|revised) (?:in )?${DATE} and (?=[a-z]+s )`, "g"), "The $1 "],
  [new RegExp(`\\bnew articles dated ${DATE}(?:,? when (?:we )?(?:checked|looked))?`, "g"), "new articles"],
  [new RegExp(`\\b(stories|features) dated ${DATE}(?:,? when (?:we )?(?:checked|looked))?`, "g"), "recent $1"],
  [new RegExp(`\\bBecause (?:it|the book) was published in ${YEAR}, (it|the book) `, "g"), "The book is older, so it "],
  [new RegExp(`\\b${BOOK} (?:was|is) (?:also |first |originally )?(?:published|issued) in ${YEAR}, and it `, "g"), "$1 "],
  [new RegExp(`\\b${BOOK} (?:was|is) (?:also |first |originally )?(?:published|issued) in ${YEAR}(?:, so it|\\. So it) `, "g"), "$1 is older, so it "],
  [new RegExp(`\\b${BOOK} was (?:also |first |originally )?(?:published|issued) in ${YEAR} and (?=(?:does|has|focuses|covers|predates|remains|says|draws) )`, "g"), "$1 "],
  [new RegExp(`\\b${BOOK} (?:was first (?:published|issued)|first (?:appeared|circulated)) in ${YEAR} and (?:was )?(?=(?:revised|reissued|updated) )`, "g"), "$1 was "],
  [new RegExp(`\\b${BOOK} was (?:also |first |originally )?published in ${YEAR}, (?=(?:before|during) )`, "g"), "$1 was written "],
  [new RegExp(`\\b(reissued by [^.]{3,60}?) in ${YEAR}(?=\\.)`, "g"), "$1"],
  [new RegExp(`\\b(published|issued)( in English)? in ${YEAR} (?=(?:by|with|as) )`, "g"), "$1$2 "],
  [new RegExp(`\\b((?:is|are) [^.]{3,60}?) and was published in ${YEAR}(?=\\.)`, "g"), "$1"],
  [new RegExp(`\\b${EDITION}, (?:published|issued) in ${YEAR},`, "gi"), "$1"],
  [new RegExp(`\\b(edition, written with [^.,]{3,60}?) and published in ${YEAR}(?=,)`, "gi"), "$1"],
  [new RegExp(`\\b${EDITION} (?:appeared|came out|was published) in ${YEAR}(?:,)? and `, "gi"), "$1 "],
  [new RegExp(`\\b${EDITION} (appeared|came out) in ${YEAR}(?= with )`, "gi"), "$1 $2"],
  [new RegExp(`\\b${EDITION} appeared in ${YEAR}(?=[.)])`, "gi"), "$1 followed"],
  [new RegExp(`\\bA ${YEAR} ((?:paperback )?edition)(?= added)`, "g"), "A later $1"],
  [new RegExp(`\\bhad been posted as of ${DATE}`, "g"), "had been posted"],
  [new RegExp(`([.!?]) ${YEAR}\\. (?=\\([A-Z])`, "g"), "$1 "],
  [new RegExp(`(^|${LINE})Last updated ${DATE} *(?=${LINE}|$)`, "g"), "$1"],
  [new RegExp(`\\b${EDITION} (?:published )?in ${YEAR}\\b`, "gi"), "$1"],
];
/** What a page said on the day we looked at it. A statement about the law keeps its date, because the law changes. */
const SEEN = new RegExp(`(^|[.!?)]["”’]? |${LINE})As of (?:October|November|December) (?:\\d{1,2}, )?2026,? ([^.]{3,400})`, "g");
const ABOUT_LAW = /\b(?:court|law|laws|lawful|[Ss]tatutes?|United States v|Title|Act|federal|Federal|TPS|Status|EEOC|HHS|DOJ|Department|Order|suits?|sues|suing|suit|lawsuits?|Stat|rules?|cases?|protected|guidance|duties|duty|disability duties|Supreme|Circuit|v\.|which|MPR News|reported|injuries)\b/;

/** The day we looked at a person's page, a roster or a listing. A case, a count and the law keep their day. */
const LOOK = "(?:September |October |November |December )(?:\\d{1,2}, )?2026";
const LISTED = /^[^.]{0,110}?\b(?:lists|website|site|staff page|describes|is open|teaches)\b(?![^.]*\b(?:injuries|ruling|suing|lawsuit)\b)/;
const PAGE_SEEN: [RegExp, string | ((...found: string[]) => string)][] = [
  [new RegExp(`(^|[.!?)]["”’]? |${LINE}|")As of ${LOOK},? ([^.]{3,400})`, "g"), (all, before, rest) => LISTED.test(rest) ? capital(before, rest[0]) + rest.slice(1) : all],
  [new RegExp(`(; |, and )as of ${LOOK},? (?=(?:the county|the center|the Carlson|its staff|KOM|she|he|von Ahn)\\b)`, "g"), "$1"],
  [new RegExp(`( and| where),? as of (?:${LOOK}|2026), (?=(?:is listed|has no|he is|she is) )`, "g"), "$1 "],
  [new RegExp(`(\\b(?:lists|shows)) as of ${LOOK}(?=\\.)`, "g"), "$1"],
  [new RegExp(`(\\bDepartment of [A-Z][A-Za-z ]+), as of ${LOOK}(?=\\.)`, "g"), "$1"],
  [new RegExp(`(\\bIn (?:her|his) \\d0s) as of ${LOOK}`, "g"), "$1"],
  [new RegExp(`(\\b(?:summary|report|survey|brief|plan)), ${MONTH} ${YEAR}(?=, pages? \\d)`, "g"), "$1"],
];
/** A source's name that ends with its date and no comma: "DHS Waiver Reimagine update July 6 2026". */
const ENDS_WITH_DATE = new RegExp(`(\\b(?:update|proposal|summary|report|notice|memo|bulletin|FAQ)) (?:${FULL}|${MONTH} ${YEAR})$`, "i");
const EDITION_YEAR = new RegExp(`, ${YEAR} (?=[a-z]+-edition )`, "g");

const inAddress = (all: string, offset: number) => /https?:\/\/[^\s"')\]]*$/.test(all.slice(Math.max(0, offset - 300), offset));

/** Remove source dates from running text. Taking one date out can bring another to the end of its line, so it repeats. */
export function withoutSourceDates(text: string): string {
  let out = text;
  for (let pass = 0; pass < 4; pass++) {
    const next = onePass(out);
    if (next === out) break;
    out = next;
  }
  return out;
}

function onePass(text: string): string {
  if (!text || !/(?:19|20)\d\d|\d\/\d\d?\/\d\d/.test(text)) return text;
  let out = text;
  for (const [dated, plain] of WITHOUT_ITS_DATE) if (out.includes(dated)) out = out.replaceAll(dated, plain);
  out = out
    .replace(/(,)(\\?["”])( last modified [A-Z][a-z.]+ \d{1,2}, \d{4})/g, (_match, comma: string, quote: string, note: string) => quote + comma + note)
    .replace(ONLY_NOTES, "")
    .replace(ROSTER, "")
    .replace(SUMMARY_TITLE, "")
    .replace(OUTLET, (_match, name: string) => name)
    .replace(TWO_DAYS, (_match, name: string) => name)
    .replace(WE_CHECKED, "")
    .replace(LOOKED, (_match, first: string) => first.toUpperCase())
    .replace(DIRECTORY, (_match, noun: string) => noun)
    .replace(LIST_LINE, "")
    .replace(SENTENCE, (_match, before: string) => before)
    .replace(VERB_THEN_PLACE, (_match, before: string, verb: string) => before + verb);
  for (const [find, put] of IN_RECORDS) out = typeof put === "string" ? out.replace(find, put) : out.replace(find, (...found) => put(...(found as string[])));
  out = out.replace(SEEN, (match: string, before: string, rest: string) => ABOUT_LAW.test(rest) ? match : capital(before, rest[0]) + rest.slice(1));
  for (const [find, put] of PAGE_SEEN) out = typeof put === "string" ? out.replace(find, put) : out.replace(find, (...found) => put(...(found as string[])));
  for (let last = ""; last !== out;) {
    last = out;
    out = out.replace(CITED, (match: string, open: string, name: string, offset: number, all: string) => inAddress(all, offset) ? match : open + name);
  }
  return out
    .replace(ASIDE, (_match, keep: string | undefined) => keep ?? "")
    .replace(AFTER_NOUN, (_match, noun: string) => noun)
    .replace(WHEN_CHECKED, "checked")
    .replace(REFERENCE, (_match, author: string) => author.endsWith(".") ? author : `${author}.`)
    .replace(/[ \t]+$/, text.match(/[ \t]+$/)?.[0] ?? "");
}

/** Remove the date from the name of a source, such as the text of its link. */
export function withoutSourceDate(label: string): string {
  return withoutSourceDates(label).replace(IN_LABEL, "").replace(TRAILING, "").replace(ENDS_WITH_DATE, "$1").replace(EDITION_YEAR, ", ");
}

/**
 * Remove source dates from a whole stored file: its running text, and the names it keeps beside a web address,
 * as `["Sahan Journal, July 2025", "https://…"]` or `<a href="https://…">WCCO, May 9, 2025</a>`.
 */
export function withoutSourceDatesInFile(file: string): string {
  return withoutSourceDates(file)
    .replace(new RegExp(`\\\\n${YEAR}-\\d\\d-\\d\\d(?=\\\\?")`, "g"), "")
    .replace(/"((?:[^"\\\n]|\\.){2,240})"(?=\s*,\s*(?:"[^"\n]{0,80}"\s*,\s*)?(?:"(?:href|url|link|sourceUrl)"\s*:\s*)?"https?:)/g, (_match, label: string) => `"${withoutSourceDate(label)}"`)
    .replace(/(<a\b[^>]*\bhref=\\?"https?:[^>]*>)([^<>]{2,240})(?=<\/a>)/g, (_match, open: string, label: string) => open + withoutSourceDate(label));
}

/** Whether text still gives the date of a source. */
export function carriesSourceDate(text: string): boolean {
  return withoutSourceDates(text) !== text;
}

/** A library record as a page, a list or an answer shows it: without when its source was updated or checked. */
export function undated<T extends object>(row: T): T {
  const shown = { ...row } as Record<string, unknown>;
  for (const key of ["title", "summary", "content", "body", "heading"]) if (typeof shown[key] === "string") shown[key] = withoutSourceDates(shown[key] as string);
  return shown as T;
}
