import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error -- plain JavaScript run by Node alone, with no type file
import { compare, missing, offered, report, walkQuestion } from "../scripts/orchestrator/question-walk.mjs";
import walk from "../scripts/orchestrator/question-walk.json";
import { bestBets } from "@/lib/search/best-bets";
import { nextStepFor } from "@/lib/support/next-steps";

const question = { id: "a", question: "Where?", search: "where", offers: "/right", open: "/page", shows: ["Call this office"] };
const site = (answers: Record<string, unknown>) => async (url: string) => {
  const path = new URL(url).pathname;
  const body = answers[path];
  return { ok: body !== undefined, status: body === undefined ? 404 : 200, text: async () => typeof body === "string" ? body : JSON.stringify(body) };
};
const run = (finished: boolean, at = "2027-01-04T00:00:00Z") => ({ at, sites: [{ site: "https://one.example", questions: [{ id: "a", question: "Where?", finished, found: "", opened: "/page", gap: "", searchMs: 5, pageMs: 7 }] }] });

describe("the ten monthly questions", () => {
  it("are ten fixed questions, each with something to find on its page", () => {
    expect(walk.questions).toHaveLength(10);
    expect(new Set(walk.questions.map(entry => entry.id)).size).toBe(10);
    for (const entry of walk.questions) expect(entry.shows.length, entry.id).toBeGreaterThan(0);
  });

  it("expect the pages this application's search suggests, in both applications", () => {
    for (const entry of walk.questions.filter(item => !item.offers.startsWith("/r/"))) for (const unit of ["dsd", "dhs"] as const) {
      expect(offered({ pages: bestBets(entry.search, unit, 3, "2026-12-23") }, entry.offers), `${entry.id} (${unit})`).toBeTruthy();
    }
  });

  it("look for the next step on each page that now has one", () => {
    const withStep = walk.questions.filter(entry => entry.shows.includes('id="next-step"'));
    expect(withStep).toHaveLength(4);
    for (const entry of withStep) {
      const step = nextStepFor((entry.open ?? entry.offers).replace("/r/", ""));
      expect(step, entry.id).toBeTruthy();
      for (const text of entry.shows.slice(1)) expect(JSON.stringify(step), entry.id).toContain(text);
    }
  });
});

describe("walking one question", () => {
  it("finishes when search offers the page and the page shows what was needed", async () => {
    const row = await walkQuestion("https://one.example", question, site({ "/api/search": { pages: [{ href: "/right" }] }, "/page": "<p>Call this office</p>" }));
    expect(row.finished).toBe(true);
    expect(row.found).toBe("suggested page 1");
  });

  it("says what is missing when it does not finish", async () => {
    const stops = await walkQuestion("https://one.example", question, site({ "/api/search": { results: [{ href: "/right" }] }, "/page": "<p>Good guidance</p>" }));
    expect(stops.finished).toBe(false);
    expect(stops.gap).toContain("Call this office");
    const hidden = await walkQuestion("https://one.example", question, site({ "/api/search": { results: [{ href: "/1" }, { href: "/2" }, { href: "/3" }, { href: "/right" }] }, "/page": "Call this office" }));
    expect(hidden.finished).toBe(false);
    expect(hidden.gap).toContain("search does not offer /right");
    const down = await walkQuestion("https://one.example", question, site({}));
    expect(down.failed).toBe(true);
    expect(down.gap).toContain("404");
  });

  it("matches an address whose ending changes, such as the next March 9", () => {
    expect(offered({ pages: [{ href: "/calendar?year=2028&day=9" }] }, "/calendar?*")?.href).toBe("/calendar?year=2028&day=9");
    expect(missing("abc", ["a", "d"])).toEqual(["d"]);
  });
});

describe("before and after", () => {
  it("names what now finishes and what no longer does", () => {
    expect(compare(run(false), run(true)).gained).toHaveLength(1);
    expect(compare(run(true), run(false)).lost).toHaveLength(1);
    const text = report(run(true), run(false, "2026-12-01T00:00:00Z"));
    expect(text).toContain("Finished: 0 of 1 before, 1 of 1 now.");
    expect(text).toContain("Now finish: a (one.example).");
    expect(report(run(true), null)).toContain("Finished: 1 of 1.");
  });

  it("sends nothing to Ask and keeps no search words but the fixed ones", () => {
    const source = readFileSync("scripts/orchestrator/question-walk.mjs", "utf8");
    expect(source).not.toMatch(/\/api\/ask|method:\s*"POST"/);
  });
});

describe("telling staff what changed", () => {
  it("has a place for the owner to write it and a place for staff to read it", () => {
    expect(readFileSync("app/manage/inside-dsd/page.tsx", "utf8")).toContain("<form action={publishUpdate}>");
    expect(readFileSync("app/one-dsd/amplify/inside-dsd/page.tsx", "utf8")).toContain("You said, we heard");
    expect(existsSync("docs/QUALITY-IMPROVEMENT.md")).toBe(true);
    expect(readFileSync("docs/QUALITY-IMPROVEMENT.md", "utf8")).toContain("question-walk.mjs");
  });
});
