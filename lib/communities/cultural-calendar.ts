import "server-only";
import data from "@/data/calendar/cultural-calendar.json";
import { NATIVE_DEFERENCE_COMMUNITY_IDS, publishedCommunities } from "@/lib/communities/briefs";
import { repairedSourceUrl } from "@/lib/kb/external-link-repairs";
import { foldIcsLine } from "@/lib/ics";

export type CalendarDate = { year: number; date: string | null; endDate: string | null; confirmed: boolean };
export type CalendarEntry = {
  id: string;
  name: string;
  alsoKnownAs: string[];
  communities: string[];
  kind: string;
  capsule: string;
  dateRule: string;
  dateCertainty: string;
  dates: CalendarDate[];
  whatItMarks: string;
  howCelebrated: string;
  events: Array<{ name: string; place: string; href: string | null; dates: string }>;
  workplaceNote: string | null;
  /** A source whose address no longer answers keeps its name and has no link. */
  sources: Array<{ title: string; href: string | null }>;
};

export const CALENDAR_TITLES = data.titles as Record<string, string>;
/** Reviewed link repairs apply here once, so the page, the day view and every other reader of an entry agree. */
const ENTRIES = (data.entries as CalendarEntry[]).map(entry => ({
  ...entry,
  events: entry.events.map(event => ({ ...event, href: repairedSourceUrl(event.href) })),
  sources: entry.sources.map(source => ({ ...source, href: repairedSourceUrl(source.href) })),
}));
/** Every entry as published in the data file, with reviewed link repairs applied. For checks; pages use publishedCalendar. */
export const CALENDAR_ENTRIES: readonly CalendarEntry[] = ENTRIES;

/**
 * The full culture calendar, moved from the original One DSD app on 2026-12-07. An entry lists only communities whose
 * brief is published, and the Native communities the original app left out are left out here too.
 */
export async function publishedCalendar(): Promise<CalendarEntry[]> {
  const published = new Set((await publishedCommunities()).map(entry => entry.id));
  return ENTRIES.flatMap(entry => {
    const communities = entry.communities.filter(id => published.has(id) && !NATIVE_DEFERENCE_COMMUNITY_IDS.includes(id));
    return communities.length ? [{ ...entry, communities }] : [];
  });
}

function dateLine(value: string) {
  return value.replace(/-/g, "");
}
function nextDay(value: string) {
  const date = new Date(`${value}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}
function icsText(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}
/** The years the calendar page offers. The calendar file holds the same years, so it never carries an event the site does not show. */
export const CALENDAR_YEARS: readonly number[] = [2026, 2027, 2028];

/** Confirmed dates only: an expected date should not land on someone's calendar as fact. */
export function calendarIcs(entries: CalendarEntry[], stamp: string, calendarName = "Culture Calendar"): string {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//People, Access and Culture//Culture Calendar//EN", "CALSCALE:GREGORIAN", `X-WR-CALNAME:${icsText(calendarName)}`];
  for (const entry of entries) for (const date of entry.dates) {
    if (!date.confirmed || !date.date || !CALENDAR_YEARS.includes(date.year)) continue;
    lines.push("BEGIN:VEVENT", `UID:${entry.id}-${date.year}@people-access-culture`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${dateLine(date.date)}`,
      `DTEND;VALUE=DATE:${dateLine(nextDay(date.endDate ?? date.date))}`, `SUMMARY:${icsText(entry.name)}`, `DESCRIPTION:${icsText(entry.capsule)}`, "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  // Every line is folded, the identifier lines included: some are longer than 75 octets.
  return `${lines.map(line => foldIcsLine(line)).join("\r\n")}\r\n`;
}
