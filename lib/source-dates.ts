/**
 * Owner rule, January 1, 2027, for both applications: a page never shows the date of a source. That covers when
 * a source was published, posted, updated, reviewed, checked or accessed, and the date after its name in a citation.
 *
 * Dates that are the subject stay: events, laws, when a rule takes effect, and the year a figure describes.
 * Written content is corrected at its source; this is the one place that removes the dates from text the
 * application did not write itself, such as library records, downloads and Ask's answers.
 */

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
  let out = text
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
  return withoutSourceDates(label).replace(IN_LABEL, "").replace(TRAILING, "");
}

/**
 * Remove source dates from a whole stored file: its running text, and the names it keeps beside a web address,
 * as `["Sahan Journal, July 2025", "https://…"]` or `<a href="https://…">WCCO, May 9, 2025</a>`.
 */
export function withoutSourceDatesInFile(file: string): string {
  return withoutSourceDates(file)
    .replace(/"((?:[^"\\\n]|\\.){2,240})"(?=\s*,\s*(?:"[^"\n]{0,80}"\s*,\s*)?(?:"(?:href|url|link|sourceUrl)"\s*:\s*)?"https?:)/g, (_match, label: string) => `"${withoutSourceDate(label)}"`)
    .replace(/(<a\b[^>]*\bhref=\\?"https?:[^>]*>)([^<>]{2,240})(?=<\/a>)/g, (_match, open: string, label: string) => open + withoutSourceDate(label));
}

/** Whether text still gives the date of a source. */
export function carriesSourceDate(text: string): boolean {
  return withoutSourceDates(text) !== text;
}
