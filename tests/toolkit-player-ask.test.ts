import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { GET } from "@/app/learn/equity-toolkit/route";

/** Owner, 2026-12-21: Ask is on every page and reads the page the person is on, the toolkit player included. */
describe("Ask on the equity toolkit player", () => {
  it("adds Ask to the player's navigation and keeps the page for Ask, but never the analysis tool's own steps", async () => {
    const html = await (await GET()).text();
    expect(html).toContain('<a id="tool-tab" href="#analysis-1">Analysis tool</a><a href="/ask">Ask</a><a href="/learn/equity-toolkit/resources">Toolkit examples</a></nav>');
    expect(html).toContain('sessionStorage.setItem("ask-last-screen"');
    expect(html).toContain('if(/^#analysis/.test(location.hash))return;');
    // The pattern that keeps personal identifiers out arrives in the page intact.
    expect(html).toContain(String.raw`const ID=/\b\d{3}-\d{2}-\d{4}\b|`);
    expect(html.indexOf("ask-last-screen")).toBeLessThan(html.indexOf("</body>"));
  });
});
