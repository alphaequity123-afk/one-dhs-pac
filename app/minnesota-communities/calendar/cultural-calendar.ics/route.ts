import { calendarIcs, publishedCalendar } from "@/lib/communities/cultural-calendar";
import { currentUnit } from "@/lib/unit";

export const dynamic = "force-dynamic";

/** Confirmed observance dates as a calendar file, under this site's calendar name. */
export async function GET() {
  const unit = currentUnit();
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const file = unit.id === "dsd" ? "one-dsd-culture-calendar.ics" : "dhs-culture-calendar.ics";
  return new Response(calendarIcs(await publishedCalendar(), stamp, unit.id === "dsd" ? "One DSD Culture Calendar" : unit.calendar), {
    headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": `attachment; filename="${file}"`, "cache-control": "no-store" },
  });
}
