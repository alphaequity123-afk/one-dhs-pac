import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {} }) }));
vi.mock("../components/ask-chat.css", () => ({}));

describe("Ask is typed text only (owner, 2026-12-01)", () => {
  it("offers no microphone or Talk control, and keeps one named attach button", async () => {
    const { AskForm } = await import("../components/ask-form");
    const html = renderToStaticMarkup(createElement(AskForm, {}));
    expect(html).not.toMatch(/aria-label="(Talk|Stop listening|Stop speaking)"/);
    expect(html).not.toContain("Listening…");
    expect(html.match(/aria-label="Attach a file"/g)).toHaveLength(1);
    expect(html).toContain('placeholder="Ask anything. Leave out names and case details."');
  });
});
