import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ getPublishedResource: vi.fn(), returnTarget: undefined as unknown }));
vi.mock("@/components/ask-form", () => ({ AskForm: ({ returnTarget }: { returnTarget?: unknown }) => { mocks.returnTarget = returnTarget; return React.createElement("div", null, "Ask form"); } }));
vi.mock("@/components/auto-ask", () => ({ AutoAsk: () => null }));
vi.mock("@/lib/db", () => ({ databaseConfigured: () => true }));
vi.mock("@/lib/kb/resources", () => ({ getPublishedResource: mocks.getPublishedResource }));
import AskPage from "@/app/ask/page";
const render = async (query: Record<string, string>) => renderToStaticMarkup(await AskPage({ searchParams: Promise.resolve(query) }));
beforeEach(() => { vi.clearAllMocks(); mocks.returnTarget = undefined; });

describe("Ask opened from a resource that does not exist", () => {
  it("offers the Library instead of a return link to a missing page", async () => {
    mocks.getPublishedResource.mockResolvedValue(undefined);
    const html = await render({ resource: "does-not-exist-zzz" });
    expect(html).not.toContain("Return to resource");
    expect(html).not.toContain("/r/does-not-exist-zzz");
    expect(html).toContain('The resource this link refers to could not be found. You can still ask your question here, or <a href="/library">look for the resource in the Library</a>.');
    expect(mocks.returnTarget).toBeUndefined();
  });
  it("keeps the return link for a resource that exists", async () => {
    mocks.getPublishedResource.mockResolvedValue({ title: "Equity guide" });
    const html = await render({ resource: "equity-guide" });
    expect(html).toContain('<a href="/r/equity-guide">Return to resource</a>');
    expect(html).not.toContain("could not be found");
    expect(mocks.returnTarget).toEqual({ kind: "resource", id: "equity-guide", href: "/r/equity-guide" });
  });
  it("keeps the return link when the resource could not be checked", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.getPublishedResource.mockRejectedValue(new Error("database unavailable"));
    const html = await render({ resource: "equity-guide" });
    expect(html).toContain('<a href="/r/equity-guide">Return to resource</a>');
    expect(html).not.toContain("could not be found");
  });
});
