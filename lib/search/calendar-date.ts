/**
 * A date in a search ("March 9 observance", "holidays in March 2027") opens that day or month in the full culture
 * calendar. The Library's own ranking matches the number and the month's name separately, so a search for a day listed
 * other days first (search walk, 2026-12-22). Plain functions with no database or server imports.
 */
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const NAMES = MONTHS.map(name => name === "may" ? "may" : name === "september" ? "september|sept|sep" : `${name}|${name.slice(0, 3)}`);
const ANY = NAMES.join("|");
/** The years the full calendar page shows (CALENDAR_YEARS in lib/communities/cultural-calendar.ts; a test keeps them equal). */
export const SEARCH_CALENDAR_YEARS: readonly number[] = [2026, 2027, 2028];
/** A month without a day counts only beside one of these words. */
const OCCASION = /\b(calendar|observances?|observed|holidays?|celebrations?|celebrated|festivals?|heritage|events?)\b/;

export type CalendarDateMatch = { year: number; month: number; day?: number; label: string; href: string };

const monthNumber = (name: string) => NAMES.findIndex(names => names.split("|").includes(name)) + 1;
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago" }).format(new Date());

/** The day or month a search names: the year typed, or else the next time that date comes round. Null when it names none. */
export function calendarDate(query: string, now = today()): CalendarDateMatch | null {
  const q = query.toLowerCase().replace(/[.,]/g, " ").replace(/\s+/g, " ").trim();
  const dayMatch = q.match(new RegExp(`\\b(${ANY}) (\\d{1,2})(?:st|nd|rd|th)?(?: (20\\d\\d))?(?![\\w/-])`))
    ?? q.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)? (?:of )?(${ANY})(?: (20\\d\\d))?(?![\\w/-])`));
  const monthMatch = dayMatch || !OCCASION.test(q) ? null : q.match(new RegExp(`\\b(${ANY})(?: (20\\d\\d))?\\b`));
  const found = dayMatch ?? monthMatch;
  if (!found) return null;
  const nameFirst = /^[a-z]/.test(found[1]);
  const month = monthNumber(nameFirst ? found[1] : found[2]);
  const day = dayMatch ? Number(nameFirst ? found[2] : found[1]) : undefined;
  const typed = dayMatch ? found[3] : found[2];
  // "March" and "may" are ordinary words too ("step 1 may apply"), so beside other words they need an occasion or a year.
  if ((month === 3 || month === 5) && !typed && !OCCASION.test(q) && found[0] !== q) return null;
  const pad = (n: number) => String(n).padStart(2, "0");
  const exists = (year: number) => day === undefined || (day >= 1 && day <= new Date(Date.UTC(year, month, 0)).getUTCDate());
  const year = typed
    ? SEARCH_CALENDAR_YEARS.find(y => y === Number(typed))
    : SEARCH_CALENDAR_YEARS.find(y => (day === undefined ? `${y}-${pad(month)}` >= now.slice(0, 7) : `${y}-${pad(month)}-${pad(day)}` >= now) && exists(y));
  if (!year || !exists(year)) return null;
  const name = MONTHS[month - 1][0].toUpperCase() + MONTHS[month - 1].slice(1);
  return {
    year, month, day,
    label: day === undefined ? `${name} ${year}` : `${name} ${day}, ${year}`,
    href: `/minnesota-communities/calendar?year=${year}&month=${month}${day === undefined ? "" : `&day=${day}`}`,
  };
}
