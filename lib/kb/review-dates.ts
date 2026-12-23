/**
 * Owner rule, December 23, 2026, for both applications: no resource says when it, or a source it uses, was last
 * reviewed, checked, looked at or "current as of". The fact stays; only the date of the check goes, with the
 * words that depend on it. Text this program writes is corrected at its source; this file removes the same
 * dates from imported library text, where the source is a fixed export (scripts/kb/build-import.ts and
 * scripts/kb/build-rise.ts apply it last). tests/no-review-dates.test.ts checks what readers get.
 *
 * Left alone, because they are facts of the content: when a law took effect or a source was published, a
 * statistic or a legal status "as of" a date, and the dates other organizations print on their own pages.
 */
const MONTH = "(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\\.?";
/** A calendar date or a month and year: "November 5, 2026", "Oct. 31, 2026", "October 2026", "2026-10-30". */
const DATE = `(?:${MONTH} (?:\\d{1,2}, )?20\\d\\d|20\\d\\d-\\d\\d-\\d\\d)`;
const re = (source: string, flags = "g") => new RegExp(source.replaceAll("DATE", DATE), flags);
const capital = (_match: string, letter: string) => letter.toUpperCase();

/** A line that holds nothing but a date: the day a community record's source was opened. */
const DATE_LINE = /(?:^|\n)[ \t]*20\d\d-\d\d-\d\d[ \t]*(?=\n|$)/g;
/** The same line where a summary was cut off in the middle of it. */
const CUT_DATE_LINE = /\n20\d\d(?:-\d{0,2}(?:-\d?)?)?$/;

type Rule = [RegExp, string | ((match: string, ...groups: string[]) => string)];
const RULES: Rule[] = [
  // The record of a provider directory: "Record: <title>, 2026-11-05. https://…"
  [re("(\\nRecord: [^\\n]*?), 2026-1[0-2]-\\d\\d(?=\\. https?:)"), "$1"],

  // Notes under a source.
  [re("\\bCurrent HHS regulation checked DATE\\."), "Current HHS regulation."],
  [re("\\bChecked as up to date as of DATE\\. ?"), ""],
  [re("\\bChecked as current in DATE; ([a-z])"), capital],
  [re("\\bText as current in DATE; ([a-z])"), capital],
  [re(", as reviewed (?:in|on) DATE(?=[.,;])"), ""],
  [re("\\bAs (?:reviewed|checked) (?:in|on) (?:DATE|November 16), (\\w)"), capital],
  [re("\\bAs of the docket summary viewed DATE, "), "According to the docket summary, "],
  [re(" \\(viewed DATE\\)"), ""],
  [re(",? viewed DATE(?=[.,:;])"), ""],
  [re("\\bRead DATE, in the 2025 statutes\\."), "Read in the 2025 statutes."],
  [re("\\b(as the eCFR) showed (it|the regulation) in DATE", "gi"), "$1 shows $2"],

  // What a course says about its own currency.
  [re(" ?\\bReview again (?:by|on|in) DATE[^.\\n]*\\."), ""],
  [re("\\b([Gg]eneral information) as of DATE"), "$1"],
  [re("\\bSave this course's date\\. Legal facts here are as of DATE\\."), "Legal facts can change."],
  [re("\\bLegal facts as of DATE\\."), "Legal facts can change."],
  [re("\\bDated DATE\\. (?=Check before relying on it\\.)"), ""],
  [re("(They come from the research for this course), dated DATE"), "$1"],
  [re("\\bAs read in DATE, (P)(?=olicies)"), capital],
  [re(", as read in DATE,"), ""],
  [re(" as read in DATE"), ""],
  [re("(touch a supervisor's everyday decisions), as of DATE"), "$1"],
  [re("(All of these are from federal or state sources) as of DATE"), "$1"],
  [re("(The research for this course found no amendment after 2023 and no repeal) as of DATE"), "$1"],
  [re("(as far as the research for this course could find) as of DATE"), "$1"],
  [re("\\bAs of DATE, (t)(?=he Eighth Circuit's application of these cases to public employers has not been confirmed in the research)"), capital],
  [re("\\b(accurate) as of DATE(?=\\?)"), "$1"],
  [re("(^|\\n)(What the law says|What the rules say|The facts you need|Why this matters|The legal setting|What is going on|Where things stand|What the setting says), as of DATE(?=\\n|$)"), "$1$2"],

  // Whether a business, an outlet or a web page was found open or up to date.
  [re("\\b(Confirmed open) as of DATE"), "$1"],
  [re("(Other named businesses, with their status) as of DATE"), "$1"],
  [re("(home care listing) current to DATE"), "$1"],
  [re("(11 a\\.m\\. to 5 p\\.m)\\., as of DATE(?=\\.)"), "$1"],
  [re("\\bPublishing as of DATE"), "Currently publishing"],
  [re("\\bpublishing as of DATE"), "currently publishing"],
  [re("\\b[Ww]hen checked in DATE (?=the directory)"), "When checked, "],
  [re("\\b(when (?:we )?(?:last )?(?:checked|looked)) (?:on|in) DATE"), "$1"],
  [re(", checked (?:on |in )?DATE,"), ""],
  [re("(online calendar), opened DATE,"), "$1"],
  [re("\\bwhen opened (?:on )?DATE"), "when we looked"],
  [re("\\bLatest (dated )?post( on its website)? when checked: "), (_match, dated, where) => `Latest ${dated ?? ""}post found${where ?? ""}: `],
  [re("\\bnewest edition when we checked was dated"), "newest edition was dated"],
  [re("(\\bdated DATE),? when (?:we )?(?:checked|looked)"), "$1"],

  // What a page, a site or a calendar showed on the day it was opened.
  [re("\\bAs of DATE,? (i)(?=ts (?:redesigned |own )?(?:web)?(?:site|(?:home |staff |leadership |GiveMN |Diwali )?page)\\b)"), capital],
  [re("\\bAs of DATE,? (i)(?=ts? (?:site )?lists\\b)"), capital],
  [re("\\bAs of DATE,? (t)(?=he restaurant's own site still calls)"), capital],
  [re("\\bas of DATE (?=ECM still lists)"), ""],
  [re("\\bas of (DATE) its Lao page again shows items dated that month"), "its Lao page again shows items dated $1"],
  [re("\\bAs of DATE, (n)(?=o 2026 schedule had been posted)"), capital],
  [re(", as (?:downloaded on|listed in) DATE,(?= (?:only one of 291|is led by))"), (match: string) => match.startsWith(", as downloaded") ? "," : ""],
  [re("(posted by the parishes checked) as of DATE"), "$1"],
  [re("(No 2026 schedule had been posted|2026 date not announced|2026 not yet listed on the diocesan calendar) as of DATE"), "$1 when we looked"],
  [re("(calendar showed no 2026 listing) on DATE"), "$1 when we looked"],
];

/** The text without the date it, or a source it uses, was last checked. `cut` also clears a date line a summary ends in the middle of. */
export function withoutReviewDates(text: string, options: { cut?: boolean } = {}): string {
  if (!text) return text;
  let out = text.replace(DATE_LINE, "");
  if (options.cut) out = out.replace(CUT_DATE_LINE, "");
  if (out !== text) out = out.replace(/^\n+/, "");
  for (const [pattern, replacement] of RULES) out = out.replace(pattern, replacement as string);
  return out;
}

/** True when text still says when it, or a source it uses, was last checked. */
export function carriesReviewDate(text: string): boolean {
  return Boolean(text) && (withoutReviewDates(text) !== text || STAMP.test(text));
}
/** Wording that only ever dates a check of our own; other organizations' "last verified" and "page reviewed" are not matched. */
const STAMP = re("\\b(?:(?:sources?|links?|resources?|facts?|figures?|content|policy|data|regulation|page|site|website|listing|and|legal|legally|last|next|as|was|were|when|is) (?:re-?)?(?:checked|validated)|(?:content|legally|sources?|links?|facts?|as) (?:reviewed|verified|confirmed)|(?:accurate|correct|up to date|up-to-date|information|legal facts) as of|when (?:we )?(?:looked|opened|viewed)|\\(?viewed|as read|as downloaded|eCFR showed (?:it|the regulation)|review(?: is)? due|next review(?: date)?:?|review date:?) (?:on |in |by )?DATE", "i");
