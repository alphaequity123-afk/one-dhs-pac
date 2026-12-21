import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";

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
    expect(html).toContain('placeholder="Ask anything. Leave out names and case details."');
  });
  it("answers in place when built into a page, rather than sending the person to the Ask page", async () => {
    const { AskForm } = await import("../components/ask-form");
    const html = renderToStaticMarkup(createElement(AskForm, { compact: true }));
    expect(html).toContain('placeholder="Ask about this page. Leave out names and case details."');
    expect(html).toContain('class="ask-composer"');
  });
});

describe("Ask control row (owner, 2026-12-20)", () => {
  const css = () => readFileSync(new URL("../components/ask-chat.css", import.meta.url), "utf8");
  const render = async (props: Record<string, unknown> = {}) => { const { AskForm } = await import("../components/ask-form"); return renderToStaticMarkup(createElement(AskForm, props)); };
  it("puts the question box first, then add a file, the microphone and Send", async () => {
    const html = await render();
    const order = ['<textarea id="ask-question"', 'aria-label="Attach a file"', 'aria-label="Dictate"', 'aria-label="Send"'].map(part => html.indexOf(part));
    expect(order.every(at => at > -1)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
  it("adds a file with a plus button on the left, named and titled in words", async () => {
    const html = await render();
    expect(html).toMatch(/<span class="ask-start"><input[^>]*type="file"[^>]*accept="\.pdf,\.doc,\.docx,\.ppt,\.pptx,\.xls,\.xlsx,\.csv,\.tsv,\.txt,\.md,\.rtf,\.html,\.htm,\.json"[^>]*\/><button type="button" class="ask-icon ask-attach"[^>]*aria-label="Attach a file" title="Attach a file"[^>]*><svg[^>]*><path d="M12 5v14M5 12h14"/);
    expect(html).not.toContain('title="Attach"');
  });
  it("always shows the microphone, including where the browser has no speech recognition", async () => {
    const html = await render();
    expect(html).toMatch(/<button type="button" class="ask-icon" aria-pressed="false"[^>]*aria-label="Dictate" title="Dictate"/);
    const source = readFileSync(new URL("../components/ask-form.tsx", import.meta.url), "utf8");
    expect(source).not.toContain("canDictate");
    // Starting where recognition is missing reports the plain message; nothing is shown as listening.
    expect(source).toContain("setDictating(listener.current.listening);");
    expect(readFileSync(new URL("../components/ask-speech.ts", import.meta.url), "utf8")).toContain("Voice input isn't available in this browser. Chrome or Edge supports it.");
  });
  it("shows a Listening cue in words while dictating", () => {
    const source = readFileSync(new URL("../components/ask-form.tsx", import.meta.url), "utf8");
    expect(source).toContain('{dictating ? <span className="ask-listening">Listening…</span> : null}');
  });
  it("makes Send the one filled button, in program navy, legible when unavailable", async () => {
    expect(await render()).toMatch(/<button class="ask-icon ask-send theme-plain" type="submit"/);
    expect(css()).toContain(".ask-chat .ask-send { background: var(--r-navy) !important; border-color: var(--r-navy) !important; color: #fff !important; }");
    expect(css()).toMatch(/\.ask-send:disabled[^{]*\{ opacity: 1; background: #66758a !important;/);
  });
  it("keeps the attached file beside the plus button, with a paperclip and a way to remove it", () => {
    const source = readFileSync(new URL("../components/ask-form.tsx", import.meta.url), "utf8");
    expect(source).toContain('<span className="ask-attached">{clip}<span className="ask-attached-name">{file?.name ?? attachment?.title}</span><button type="button" className="ask-remove" aria-label="Remove attachment"');
  });
  it("uses the same row in the panel built into other pages, and keeps finger-sized targets", async () => {
    const html = await render({ compact: true });
    expect(html).toContain('class="ask-start"');
    expect(html).toContain('aria-label="Dictate"');
    expect(css()).toMatch(/@media \(pointer: coarse\) \{\s*html body:not\(#ask-x\) \.ask-chat \.ask-icon \{\s*width: 44px !important;\s*height: 44px !important;/);
    expect(css()).toContain("@media (forced-colors: active)");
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
