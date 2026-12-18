import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const path = vi.hoisted(() => ({ current: "/r/inclusive-meetings" }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {} }), usePathname: () => path.current }));
vi.mock("../components/ask-chat.css", () => ({}));

describe("Ask form (owner, 2026-12-01)", () => {
  it("has no live voice conversation and names the attach button once", async () => {
    const { AskForm } = await import("../components/ask-form");
    const html = renderToStaticMarkup(createElement(AskForm, {}));
    expect(html).toMatch(/type="submit"[^>]*disabled=""/);
    expect(html).not.toMatch(/aria-label="(Talk|Stop listening|Stop speaking)"/);
    expect(html.match(/aria-label="Attach a file"/g)).toHaveLength(1);
    expect(html).toContain('placeholder="What would you like to ask? Leave out names and case details."');
    expect(html).toContain("What kind of work do you do?");
    expect(html).toContain("optional");
  });
  it("makes the microphone-free choice and privacy guidance clear before a conversation starts", async () => {
    const { AskVoice } = await import("../components/ask-voice");
    const html = renderToStaticMarkup(createElement(AskVoice, { onWrite: () => {} }));
    expect(html).toContain("Type your questions and keep the microphone off.");
    expect(html).toContain("Leave out client names, case numbers and other private information.");
    expect(html).toContain("Start voice conversation");
  });
  it("answers in place when built into a page, rather than sending the person to the Ask page", async () => {
    const { AskForm } = await import("../components/ask-form");
    const html = renderToStaticMarkup(createElement(AskForm, { compact: true }));
    expect(html).toContain('placeholder="Ask about this page. Leave out names and case details."');
    expect(html).toContain('class="ask-composer"');
  });
});

describe("Ask about this page", () => {
  it("appears under a resource or community page", async () => {
    path.current = "/minnesota-communities/african-american";
    const { PageAsk } = await import("../components/page-ask");
    const html = renderToStaticMarkup(createElement(PageAsk));
    expect(html).toContain('id="page-ask"');
    expect(html).toContain("Ask about this page");
  });
  it("is left off the Ask page itself", async () => {
    path.current = "/ask";
    const { PageAsk } = await import("../components/page-ask");
    expect(renderToStaticMarkup(createElement(PageAsk))).toBe("");
  });
});
