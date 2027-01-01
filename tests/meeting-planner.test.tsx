import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { calendarFile, suggestedDate, timeline } from "@/lib/community-outreach/meeting-calendar";
import { pageDocument } from "@/lib/downloads/page-document";
import Outreach from "@/app/community-outreach/page";
import SavedPlan from "@/app/community-outreach/plan/page";

vi.mock("server-only", () => ({}));

describe("Meeting planning in Community Outreach", () => {
  it("has one worksheet, collapsed on the hub and open for a saved plan link", () => {
    const hub = renderToStaticMarkup(<Outreach />);
    const plan = renderToStaticMarkup(<SavedPlan />);
    for (const html of [hub, plan]) {
      expect(html.match(/id="community-planner"/g)).toHaveLength(1);
      expect(html).toContain('id="report-back"');
      expect(html).toContain('id="calendar"');
      expect(html).not.toMatch(/Consultation kit|Speak with the consultant/i);
    }
    expect(hub).not.toMatch(/<details[^>]*id="community-planner"[^>]* open/);
    expect(plan).toMatch(/<details[^>]*id="community-planner"[^>]* open/);
  });

  it("keeps the blank-plan download separate from the hub copy", () => {
    const html = renderToStaticMarkup(<SavedPlan />);
    const doc = pageDocument(html, "https://example.org/community-outreach/plan", "Department");
    expect(doc?.title).toBe("Community engagement plan");
    const text = JSON.stringify(doc?.sections);
    expect(text).toContain("What decision is still open?");
    expect(text).toContain("What would you do differently next time?");
    expect(text).not.toContain("Where would you like to start?");
  });

  it("allows preparation across a change of year and follow-up across daylight saving time", () => {
    const dates = timeline("2027-02-10");
    expect(dates).toHaveLength(11);
    expect(dates[0].date).toBe("2026-12-30");
    expect(dates.at(-1)?.date).toBe("2027-03-10");
    expect(timeline("2027-03-14").find(day => day.day === 2)?.date).toBe("2027-03-16");
    expect(timeline("2027-02-29")).toEqual([]);
    expect(suggestedDate(new Date("2026-12-31T03:00:00Z"))).toBe("2027-02-10");
  });

  it("creates reminders without invitations", () => {
    const body = calendarFile("2027-02-10");
    expect(body.match(/BEGIN:VEVENT/g)).toHaveLength(11);
    expect(body).toContain("DTSTART;VALUE=DATE:20270210\r\nDTEND;VALUE=DATE:20270211");
    expect(body).not.toMatch(/ATTENDEE|ORGANIZER|METHOD:REQUEST/);
    expect(calendarFile("")).toBe("");
  });
});
