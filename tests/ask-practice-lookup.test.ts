import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { practiceLookup } from "../lib/ask/practice-lookup";
import { askCitationHref } from "../lib/ask/citation-href";
import { serviceUrl } from "../lib/program/mnchoices";
import { mergeSameSources } from "../lib/ask/compose";
vi.mock("server-only", () => ({}));

const start = "An HCBS service was authorized but never started. What should a case manager check?";
const links = "Using this page, which link should I use for interpreters and translation, and which for accessible documents?";

describe("Service starts and actual staffing", () => {
  it.each([
    start,
    "HCBS was approved but hasn't begun. How should we follow up?",
    "My home and community-based services were approved but no one has come. What should I do?",
    "The person’s HCBS is authorized but has not yet started. What are the next steps?",
  ])("connects both parts of the local service review for %s", query => {
    const result = practiceLookup(query)!;
    expect(result.outcome).toBe("answered");
    expect(result.answer).toMatch(/safety process/);
    expect(result.answer).toContain("accept the referral");
    expect(result.answer).toContain("staff available for the hours");
    expect(result.answer).toContain("agreed start");
    expect(result.answer).toContain("actual first visit");
    expect(result.answer).toContain("still waiting");
    expect(result.answer).toContain("backup plan");
    expect(result.answer).toContain("who will follow up and when");
    expect(result.citations.map(askCitationHref)).toEqual([serviceUrl("delivery"), serviceUrl("provider")]);
    expect(result.citations[1].excerpt).toContain("staffing capacity");
    expect(mergeSameSources(result.answer, result.citations).citations).toHaveLength(2);
  });

  it.each([
    "What share of older adults in Clay County got HCBS?",
    "The HCBS service was not approved and never started. What should I check?",
    "An approved HCBS service never started. What should I check about an appeal deadline?",
    "HCBS was approved and started. What should I do about missed shifts?",
    "The HCBS service was approved but never started. Which policy applies?",
    "An approved HCBS service never started. What should I check in the dashboard?",
    "An HCBS service was approved but has not started. What should I do in an emergency?",
    "What should a manager check about an approved project that never started?",
  ])("preserves other work questions for normal retrieval: %s", query => {
    expect(practiceLookup(query)).toBeUndefined();
  });
});

describe("Community directory access routes", () => {
  it.each(["/community-briefs", "/minnesota-communities/", "/essentials/communities"])("links to both actual sections from %s", path => {
    const result = practiceLookup(links, path)!;
    expect(result.answer).toContain("[Language access](/access-and-support#language)");
    expect(result.answer).toContain("[Office of Accessibility](/access-and-support#digital)");
    expect(result.answer).toContain("qualified interpreter");
    expect(result.answer).toContain("issuing program");
    expect(result.citations.map(askCitationHref)).toEqual(["/access-and-support#language", "/access-and-support#digital"]);
    expect(mergeSameSources(result.answer, result.citations).citations).toHaveLength(2);
    const page = readFileSync("app/access-and-support/page.tsx", "utf8");
    for (const citation of result.citations) {
      expect(page).toContain(citation.excerpt);
      expect(page).toContain('id="' + askCitationHref(citation).split("#")[1] + '"');
    }
  });
  it("shows only the relevant support for a single need", () => {
    const support = (q: string) => practiceLookup(q, "/community-briefs")?.citations.map(askCitationHref);
    expect(support("Which link should I use for translation?")).toEqual(["/access-and-support#language"]);
    expect(support("Where can I find help with accessible PDFs?")).toEqual(["/access-and-support#digital"]);
  });
  it("does not infer a page or replace a different task", () => {
    for (const path of [undefined, "/ask", "/work/equity-data", "/minnesota-communities/hmong", "/community-briefs-other"])
      expect(practiceLookup(links, path)).toBeUndefined();
    for (const query of [
      "What do the CLAS standards say about interpreters?",
      "Which link opens the interpreter training course?",
      "Where should I report a discrimination complaint about translation?",
      "Where can I get sign language interpreters?",
      "Which link shows a community brief?",
    ]) expect(practiceLookup(query, "/community-briefs")).toBeUndefined();
  });
});
