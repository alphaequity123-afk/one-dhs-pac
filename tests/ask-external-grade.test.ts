import { createServer } from "node:http";
import { execFile } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { addressVerdict, citationKind, citationList, gradeCase, isSearchRedirect, selectCases } from "../evals/ask/external-research-grade";

const study = { n: 2, slug: "research-1", title: "Research: Interpreter use and outcomes", sourceUrl: "https://doi.org/10.1111/j.1475-6773.2006.00629.x" };
const page = { n: 3, slug: "web-1", title: "Web: Poverty Guidelines", sourceUrl: "https://aspe.hhs.gov/topics/poverty-economic-mobility/poverty-guidelines" };
const forwarded = { n: 4, slug: "web-2", title: "Web: dol.gov", sourceUrl: "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQE2" };
const library = { n: 1, slug: "community-somali", title: "Somali Minnesotans", sourceUrl: null };
const research = { expect: { research_requested: 1, min_research_citations: 1 } };
const web = { expect: { web_requested: 1, min_web_citations: 1 } };
const none = { expect: { web_requested: 0, research_requested: 0, no_external_citations: true } };

describe("grading an external-research case", () => {
  it("tells research, web and library citations apart, and a forwarding address from a publisher's", () => {
    expect([study, page, library].map(citationKind)).toEqual(["research", "web", "library"]);
    expect(citationList([library, study])).toEqual([{ kind: "library", slug: "community-somali", title: "Somali Minnesotans", address: null }, { kind: "research", slug: "research-1", title: study.title, address: study.sourceUrl }]);
    expect(isSearchRedirect(forwarded.sourceUrl)).toBe(true);
    expect(isSearchRedirect("https://www.google.com/url?q=https://example.org")).toBe(true);
    expect(isSearchRedirect("https://www.bing.com/ck/a?u=abc")).toBe(true);
    expect(isSearchRedirect(page.sourceUrl)).toBe(false);
    expect(isSearchRedirect("https://cloud.google.com/run/docs")).toBe(false);
  });
  it("passes a research question only when a study is cited, and says how the search went when it is not", () => {
    expect(gradeCase(research, { answer: "x", citations: [library, study], timings: { research_requested: 1, research_sources: 4, research_status: "ok" } })).toEqual({ pass: true, why: [] });
    // What Cloud Run returned on 2026-12-20: requested, nothing found, and the web cited instead.
    const missed = gradeCase(research, { answer: "x", citations: [forwarded], timings: { research_requested: 1, research_sources: 0, research_status: "not_reachable" } });
    expect(missed.pass).toBe(false);
    expect(missed.why[0]).toContain("cited 0 published studies");
    expect(missed.why[0]).toContain("not_reachable");
    expect(gradeCase(research, { answer: "x", citations: [study], timings: { research_requested: 0 } }).why).toEqual(["research_requested was 0, expected 1"]);
  });
  it("passes a web question only when a page is cited by its publisher's own address", () => {
    expect(gradeCase(web, { answer: "x", citations: [page], timings: { web_requested: 1, web_sources: 2, web_status: "ok" } }).pass).toBe(true);
    const onlyForwarded = gradeCase(web, { answer: "x", citations: [forwarded], timings: { web_requested: 1, web_sources: 1, web_status: "ok" } });
    expect(onlyForwarded.pass).toBe(false);
    expect(onlyForwarded.why[0]).toContain("1 cited only by a search engine's forwarding address");
    const nothing = gradeCase(web, { answer: "I could not verify this.", citations: [], timings: { web_requested: 1, web_sources: 0, web_status: "filtered", web_retried: 1 } });
    expect(nothing.why[0]).toContain("web search: filtered, 0 found, tried twice");
  });
  it("fails a question that must not search outside when it did, and reads a missing timing as not requested", () => {
    expect(gradeCase(none, { answer: "x", citations: [library], timings: {} }).pass).toBe(true);
    expect(gradeCase(none, { answer: "x", citations: [library, page], timings: { web_requested: 1, research_requested: 0 } }).why).toEqual(["web_requested was 1, expected 0", "cited 1 outside sources, expected none"]);
    expect(gradeCase({ expect: { research_requested: 0, no_research_citations: true } }, { answer: "x", citations: [page], timings: { web_requested: 1 } }).pass).toBe(true);
    expect(gradeCase(none, { answer: " ", citations: [], timings: {} }).why).toContain("no answer came back");
    expect(gradeCase(none, null).pass).toBe(false);
  });
  it("spreads a capped run across the three groups", () => {
    const cases = ["research", "web", "none"].flatMap(group => [1, 2, 3, 4].map(n => ({ id: `${group}-${n}`, group })));
    expect(selectCases(cases, { limit: 5 }).map(entry => entry.id)).toEqual(["research-1", "web-1", "none-1", "research-2", "web-2"]);
    expect(selectCases(cases, { limit: 10, group: "web" })).toHaveLength(4);
    expect(selectCases(cases, { limit: 10, only: "none-3" }).map(entry => entry.id)).toEqual(["none-3"]);
    expect(selectCases(cases)).toHaveLength(10);
  });
  it("tolerates a publisher that refuses automated requests, and fails a page that is gone", () => {
    expect([200, 204, 301].map(addressVerdict)).toEqual(["ok", "ok", "ok"]);
    expect([401, 403, 429].map(addressVerdict)).toEqual(["blocked", "blocked", "blocked"]);
    expect([404, 410, 500, 0].map(addressVerdict)).toEqual(["failed", "failed", "failed", "failed"]);
  });
});

describe("the live runner, against a stand-in site", () => {
  const asked: Array<{ question: string; screen?: unknown }> = [];
  const server = createServer((request, response) => {
    let body = "";
    request.on("data", chunk => { body += chunk; });
    request.on("end", () => {
      const sent = JSON.parse(body) as { question: string; screen?: unknown };
      asked.push(sent);
      const isResearch = /research|studies|meta-analysis/i.test(sent.question);
      // The stand-in answers research questions with a study and never searches the web, so web cases fail.
      const done = { type: "done", answer: "An answer.", citations: isResearch ? [study] : [library],
        timings: { web_requested: sent.screen ? 0 : 1, web_sources: 0, web_status: sent.screen ? "not_requested" : "filtered", web_retried: sent.screen ? 0 : 1, research_requested: isResearch ? 1 : 0, research_sources: isResearch ? 4 : 0, research_status: isResearch ? "ok" : "not_requested" } };
      response.writeHead(200, { "content-type": "application/x-ndjson" });
      response.end(JSON.stringify({ type: "text", delta: "An answer." }) + "\n" + JSON.stringify(done) + "\n");
    });
  });
  let base = "";
  const out = mkdtempSync(join(tmpdir(), "ask-external-"));
  beforeAll(async () => { await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve)); const address = server.address(); base = `http://127.0.0.1:${typeof address === "object" && address ? address.port : 0}`; });
  afterAll(() => { server.close(); rmSync(out, { recursive: true, force: true }); });

  it("asks a capped number one at a time, writes a receipt and exits with a failure when a case fails", async () => {
    const run = await new Promise<{ code: number; stdout: string }>(resolve => execFile(process.execPath, ["scripts/eval/external-research.ts", "--base", base, "--limit", "3", "--pause", "1000", "--no-links", "--out", out],
      { env: { ...process.env, NO_PROXY: "127.0.0.1", no_proxy: "127.0.0.1" } }, (error, stdout) => resolve({ code: error && typeof error.code === "number" ? error.code : 0, stdout })));
    expect(run.stdout).toContain("3 of 38 questions will be asked");
    expect(run.stdout).toContain("Each one is a paid answer");
    expect(asked).toHaveLength(3);
    expect(asked[2].screen).toEqual({ path: "/learn", title: "Learning for the work you do" });
    expect(run.code).toBe(1);
    const receipt = JSON.parse(readFileSync(join(out, readdirSync(out)[0]), "utf8"));
    expect(receipt.totals.all).toEqual({ cases: 3, passed: 2, failed: 1 });
    expect(receipt.cases.map((row: { group: string; pass: boolean }) => [row.group, row.pass])).toEqual([["research", true], ["web", false], ["none", true]]);
    expect(receipt.cases[1].why[0]).toContain("web search: filtered, 0 found, tried twice");
    expect(receipt.cases[0]).toMatchObject({ status: 200, citations: [{ kind: "research", address: study.sourceUrl }], timings: { research_status: "ok" } });
  }, 30_000);
});

