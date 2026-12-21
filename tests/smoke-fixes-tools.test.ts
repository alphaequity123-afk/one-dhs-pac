import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { foldIcsLine, unfoldIcs } from "../lib/ics";
import { calendarFile, type FollowUp } from "../lib/manual-companion/automation";
import { costBenefit, costEffectiveness, needsPriority, num, stakeholders, benchmark } from "../lib/analysis-toolkit/calc";
import { emptyToolkit, resultLines } from "../lib/analysis-toolkit/workspace";
import { TOOLS } from "../lib/analysis-toolkit/tools";
import { CREATE_MESSAGES, CREATE_TIME_LIMIT_MS, ServerMessage, createFailureMessage } from "../lib/culture-navigation/create-request";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/communities/briefs", () => ({ NATIVE_DEFERENCE_COMMUNITY_IDS: [], publishedCommunities: async () => [] }));

const octets = (line: string) => new TextEncoder().encode(line).length;
const source = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

describe("calendar files fold by octet without breaking a character", () => {
  it("keeps every line at 75 octets or fewer and restores the text exactly", () => {
    for (const line of ["SUMMARY:" + "Tết Nguyên Đán ".repeat(12), "DESCRIPTION:" + "a".repeat(73) + "🎉🎉 follow up 👩‍👩‍👧 " + "é".repeat(90), "UID:short@example", "X:" + "😀".repeat(40)]) {
      const folded = foldIcsLine(line);
      for (const part of folded.split("\r\n")) expect(octets(part)).toBeLessThanOrEqual(75);
      expect(folded).not.toContain("\uFFFD");
      expect(unfoldIcs(folded)).toBe(line);
      expect(Buffer.from(folded, "utf8").toString("utf8")).toBe(folded);
    }
  });
  it("Practice Companion: an emoji at the fold survives", () => {
    const note = "x".repeat(57) + "🎉 bring the notes 🎉 " + "y".repeat(120);
    const item: FollowUp = { id: "a1", page: "Case management", area: "Access", question: "Confirm the interpreter", finding: "", owner: "", status: "Open", note, due: "2026-12-04" };
    const file = calendarFile([item], new Date("2026-12-01T00:00:00Z"));
    for (const line of file.split("\r\n")) expect(octets(line)).toBeLessThanOrEqual(75);
    expect(file).not.toContain("\uFFFD");
    expect(unfoldIcs(file)).toContain("🎉 bring the notes 🎉");
  });
  it("Culture Calendar: identifier lines are folded and only the offered years are exported", async () => {
    const { calendarIcs, CALENDAR_YEARS } = await import("../lib/communities/cultural-calendar");
    const entry = (id: string, year: number, confirmed = true) => ({ id, name: "Tết Show", alsoKnownAs: [], communities: ["vietnamese"], kind: "festival", capsule: "A community celebration with music, food and dance.", dateRule: "", dateCertainty: "", dates: [{ year, date: `${year}-02-01`, endDate: null, confirmed }], whatItMarks: "", howCelebrated: "", events: [], workplaceNote: null, sources: [] });
    const longId = "vietnamese-tết-show-at-the-landmark-center-with-a-very-long-identifier-for-the-event";
    const file = calendarIcs([entry(longId, 2026), entry("old-2019", 2019), entry("old-2025", 2025), entry("later-2029", 2029), entry("in-2028", 2028), entry("unconfirmed", 2027, false)], "20261207T000000Z", "DHS Culture Calendar");
    for (const line of file.split("\r\n")) expect(octets(line)).toBeLessThanOrEqual(75);
    const unfolded = unfoldIcs(file);
    expect(unfolded).toContain(`UID:${longId}-2026@people-access-culture`);
    expect(unfolded.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(unfolded).toContain("UID:in-2028-2028@people-access-culture");
    expect(unfolded).not.toMatch(/DTSTART;VALUE=DATE:(2019|2025|2029)/);
    expect(CALENDAR_YEARS).toEqual([2026, 2027, 2028]);
    expect(source("app/minnesota-communities/calendar/page.tsx")).toContain("const YEARS = CALENDAR_YEARS;");
  });
  it("the published calendar file holds no event outside the offered years", async () => {
    const { calendarIcs, CALENDAR_ENTRIES } = await import("../lib/communities/cultural-calendar");
    const file = calendarIcs([...CALENDAR_ENTRIES], "20261207T000000Z");
    for (const line of file.split("\r\n")) expect(octets(line)).toBeLessThanOrEqual(75);
    const years = new Set([...unfoldIcs(file).matchAll(/DTSTART;VALUE=DATE:(\d{4})/g)].map(match => match[1]));
    expect([...years].sort()).toEqual(["2026", "2027", "2028"]);
  });
});

describe("analysis toolkit numbers and row numbers", () => {
  const tool = (id: string) => TOOLS.find(t => t.id === id)!;
  it("accepts plain decimal numbers only", () => {
    expect(num("1,250.5")).toBe(1250.5);
    expect(num("-3", "x", { min: -10 })).toBe(-3);
    expect(num(" ")).toBeNull();
    for (const bad of ["0x10", "1e3", "abc", "12abc", "Infinity", "0b11", "1.2.3"]) expect(() => num(bad, "the value")).toThrow(/Check the value: use a number/);
  });
  it("RE-AIM: a target must be a number from 0 to 100", () => {
    const reaim = tool("reaim");
    const ws = (target: string) => ({ ...emptyToolkit(), fields: { "reaim.Reach.count": "20", "reaim.Reach.total": "100", "reaim.Reach.target": target } });
    expect(resultLines(reaim, ws("35")).join("\n")).toContain("Reach: 20.0% (target 35%)");
    for (const bad of ["abc", "-500", "101", "0x10"]) expect(() => resultLines(reaim, ws(bad))).toThrow(/Check the Reach target: use a number from 0 to 100/);
  });
  it("County map: a Tribal Nation value must be a number", () => {
    const map = tool("map");
    const ws = (value: string) => ({ ...emptyToolkit(), rows: { "map.tribal": [{ nation: "Bois Forte", value }] } });
    expect(resultLines(map, ws("12.5")).join("\n")).toContain("Bois Forte: 12.5");
    expect(resultLines(map, ws("")).join("\n")).toContain("Bois Forte: no value");
    expect(() => resultLines(map, ws("abc"))).toThrow(/Check the value for Bois Forte/);
  });
  it("messages and charts use the row numbers shown on screen when an earlier row is blank", () => {
    const blank = {};
    expect(() => costBenefit([blank, { item: "Training", kind: "Cost", year: "99", low: "1", mid: "2", high: "3" }], "3")).toThrow(/year in row 2/);
    expect(() => costBenefit([blank, blank, { item: "Training", kind: "", year: "1" }], "3")).toThrow(/Cost or Benefit in row 3/);
    expect(stakeholders([blank, { name: "Families", influence: "2", interest: "5", affected: "Yes" }, blank, { name: "Providers", influence: "4", interest: "4" }]).map(s => s.n)).toEqual([2, 4]);
    expect(resultLines(tool("stake"), { ...emptyToolkit(), rows: { "stake.rows": [blank, { name: "Families", influence: "2", interest: "5", affected: "Yes" }] } })[0]).toMatch(/^2\. Families/);
    expect(() => stakeholders([blank, { name: "Families", influence: "9" }])).toThrow(/influence in row 2/);
    expect(() => needsPriority([blank, { need: "Interpreters", current: "abc", desired: "5" }])).toThrow(/current level in row 2/);
    expect(() => costEffectiveness([blank, { option: "A", cost: "abc" }])).toThrow(/cost in row 2/);
    expect(() => benchmark([blank, { unit: "Region 1", value: "abc" }], "5", true)).toThrow(/value in row 2/);
  });
});

describe("Culture Navigator: waiting for a new situation", () => {
  it("uses the page's own wording, never the browser's raw error", () => {
    expect(createFailureMessage(new TypeError("Failed to fetch"), null)).toBe(CREATE_MESSAGES.network);
    expect(createFailureMessage(new TypeError("NetworkError when attempting to fetch resource."), null)).not.toMatch(/fetch/i);
    expect(createFailureMessage(new DOMException("The user aborted a request.", "AbortError"), "stopped")).toBe(CREATE_MESSAGES.stopped);
    expect(createFailureMessage(new DOMException("signal timed out", "AbortError"), "timeout")).toBe(CREATE_MESSAGES.timeout);
    expect(createFailureMessage(new ServerMessage("Too many requests. Please wait a few minutes."), null)).toBe("Too many requests. Please wait a few minutes.");
    expect(createFailureMessage(new Error("Unexpected token < in JSON"), null)).toBe(CREATE_MESSAGES.failed);
    expect(createFailureMessage("odd", null)).toBe(CREATE_MESSAGES.failed);
    for (const message of Object.values(CREATE_MESSAGES)) expect(message).not.toMatch(/fetch|abort|signal/i);
  });
  it("has a time limit a little past the server's and offers Stop while creating", () => {
    expect(CREATE_TIME_LIMIT_MS).toBeGreaterThanOrEqual(300_000);
    expect(CREATE_TIME_LIMIT_MS).toBeLessThanOrEqual(330_000);
    const page = source("components/culture-navigator.tsx");
    expect(page).toContain("signal: controller.signal");
    expect(page).toContain("setTimeout(() => { ended.current = \"timeout\"; controller.abort(); }, CREATE_TIME_LIMIT_MS)");
    expect(page).toMatch(/creating === "busy" \? <>.*onClick=\{stopCreating\}>Stop<\/button>/);
    expect(page).toContain("setCreateError(createFailureMessage(error, ended.current))");
  });
});

describe("working tools keep the person's place and entries", () => {
  it("analysis toolkit: asks before a saved workspace replaces entries, as the Practice Companion does", () => {
    const toolkit = source("components/analysis-toolkit.tsx");
    expect(toolkit).toContain("if (hasEntries) setPending(next)");
    expect(toolkit).toContain("Replace with this workspace");
    expect(toolkit).toContain("Keep current work");
    expect(toolkit).not.toContain("setWs(importToolkit(");
    expect(source("components/manual-companion.tsx")).toContain("Replace with this workspace");
  });
  it("analysis toolkit: focus moves to the next row or to Add a row after a row is removed", () => {
    const toolkit = source("components/analysis-toolkit.tsx");
    expect(toolkit).toContain("button[data-remove]");
    expect(toolkit).toContain("button[data-add]");
    expect(toolkit).toContain("data-remove onClick={() => remove(i)}");
  });
  it("analysis toolkit: a wide table scrolls inside its own box", () => {
    const css = source("components/analysis-toolkit.module.css");
    expect(css).toMatch(/\.fieldset \{[^}]*min-width:0/);
    expect(css).toMatch(/\.scroll \{[^}]*overflow-x:auto[^}]*position:relative/);
  });
  it("Practice Companion: focus follows Mark done and Reopen, and one message shows at a time", () => {
    const companion = source("components/manual-companion.tsx");
    expect(companion).toContain("querySelector<HTMLElement>('[data-stage-focus]')?.focus()");
    expect(companion).toMatch(/<p tabIndex=\{-1\} data-stage-focus>You marked/);
    expect(companion).toMatch(/<button data-stage-focus onClick=\{\(\)=>completeStage\(stage\)\}>/);
    expect(companion).toContain("const setError=(message:string)=>{if(message)showStatus('');showError(message);};");
    expect(companion).toContain("const setStatus=(message:string)=>{if(message)showError('');showStatus(message);};");
  });
});
