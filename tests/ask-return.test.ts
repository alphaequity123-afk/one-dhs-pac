import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
vi.mock("@/components/ask-form", () => ({ AskForm: ({ initialQuestion }: { initialQuestion: string }) => React.createElement("div", null, initialQuestion) }));
vi.mock("@/components/auto-ask", () => ({ AutoAsk: () => React.createElement("div", null, "Auto submit") }));
vi.mock("@/lib/db", () => ({ databaseConfigured: () => true }));
vi.mock("@/lib/kb/resources", () => ({ getPublishedResource: async () => ({ title: "Equity guide" }) }));
import AskPage from "@/app/ask/page";
import { resourceAskHref } from "@/lib/learning/ask-links";
import { byUnit } from "@/lib/unit";

describe("Ask return links", () => {
  it("carries a resource and pathway back to the relevant places", async () => {
    const url = new URL(resourceAskHref({ slug: "equity-guide", title: "Equity guide" }, "interpret-evidence", "data-research"), "https://example.test");
    expect(url.searchParams.has("q")).toBe(false);
    const page = await AskPage({ searchParams: Promise.resolve(Object.fromEntries(url.searchParams)) });
    const html = renderToStaticMarkup(page);
    // Each application words the suggested question for its own readers.
    expect(html).toContain(byUnit({ dhs: "How can I apply the guidance in Equity guide to my work?", dsd: "How could I use Equity guide in disability services? Could you give me an example and explain what’s required and what’s suggested?" }));
    expect(html).not.toContain("Auto submit");
    expect(html).toContain('href="/r/equity-guide?path=interpret-evidence&amp;family=data-research"');
    expect(html).toContain('href="/learn?task=interpret-evidence&amp;family=data-research"');
  });
  it("returns to a community brief and rejects unsafe community paths", async () => {
    const page = await AskPage({ searchParams: Promise.resolve({ community: "somali", communityPart: "history" }) });
    expect(renderToStaticMarkup(page)).toContain('href="/minnesota-communities/somali/history"');
    expect(renderToStaticMarkup(page)).toMatch(/without expecting them to speak for others/i);
    const unsafe = await AskPage({ searchParams: Promise.resolve({ community: "//example.test" }) });
    expect(renderToStaticMarkup(unsafe)).not.toContain("Return to the community brief");
  });
  it("prefills a practice question without submitting it and preserves the return trail", async () => {
    const page = await AskPage({ searchParams: Promise.resolve({ path: "gp-6", learningPath: "hire-fairly", learningFamily: "managers" }) });
    const html = renderToStaticMarkup(page);
    expect(html).toContain("How can I design an accessible hiring process");
    expect(html).toContain('href="/practice/gp-6?learningPath=hire-fairly&amp;learningFamily=managers"');
    expect(html).not.toContain("Auto submit");
  });
  it("returns an equity-analysis review to the toolkit", async () => {
    const page = await AskPage({ searchParams: Promise.resolve({ path: "equity-toolkit" }) });
    // One DSD returns to the program's toolkit; One DHS to the department's toolkit (lib/unit-redirects.ts).
    expect(renderToStaticMarkup(page)).toContain(process.env.PAC_UNIT === "dsd" ? 'href="/equity-review/toolkit"' : 'href="/r/dhs-equity-analysis-toolkit"');
  });
  it("returns to connected resources and rejects untrusted routes", async () => {
    const page = await AskPage({ searchParams: Promise.resolve({ legacyKind: "podcast", legacyId: "equity-toolkit" }) });
    expect(renderToStaticMarkup(page)).toContain('href="/podcasts/equity-toolkit"');
    const invalid = await AskPage({ searchParams: Promise.resolve({ legacyKind: "//example.test", legacyId: "anything" }) });
    expect(renderToStaticMarkup(invalid)).not.toContain("Return to the resource");
    const traversal = await AskPage({ searchParams: Promise.resolve({ legacyKind: "reading", legacyId: "../ask" }) });
    expect(renderToStaticMarkup(traversal)).not.toContain("Return to the resource");
  });
  it("does not create a return link from an unsafe resource path", async () => {
    const page = await AskPage({ searchParams: Promise.resolve({ resource: "//example.test/path", learningFamily: "unknown" }) });
    expect(renderToStaticMarkup(page)).not.toContain("Return to the resource");
  });
});
