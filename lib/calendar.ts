import data from "@/data/calendar/observances.json";

export function calendarDay(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function upcomingObservances(today = calendarDay(), limit = 3) {
  const seen = new Set<string>();
  return data.entries.flatMap(entry => entry.dates.flatMap(date => date.date && (date.endDate || date.date) >= today
    ? [{ ...entry, start: date.date, end: date.endDate || date.date, confirmed: date.confirmed }] : []))
    .sort((a, b) => a.start.localeCompare(b.start) || a.name.localeCompare(b.name))
    .filter(entry => {
      const key = `${entry.name.toLowerCase()}|${entry.start}|${entry.end}`;
      if (seen.has(key)) return false;
      seen.add(key); return true;
    }).slice(0, limit);
}

export function observanceDate(date: string) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));
}
