import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { EngagementContext } from "../components/engagement-context";

describe("Community participation context", () => {
  it("keeps material limits visible and provides an expandable explanation", () => {
    const html = renderToStaticMarkup(createElement(EngagementContext, { compact: true }));
    const beforeDetails = html.split("<details>")[0];
    expect(beforeDetails).toContain("confirm the people, time and support available");
    expect(beforeDetails).toContain("do not establish that engagement has taken place");
    expect(html).toContain("<summary>What could people still influence?</summary>");
    expect(html).toContain("Consultation requires actual input on an open decision");
    expect(html).toContain("meaningful influence");
    expect(html).toContain("cannot replace input from people affected");
  });
  it("preserves the existing full context for other placements", () => {
    const html = renderToStaticMarkup(createElement(EngagementContext));
    expect(html).toContain("Time and funding for engagement can be limited");
    expect(html).toContain("who can act on what you hear");
    expect(html).toContain("what access support you can offer");
    expect(html).toContain("Agree on how you’ll follow up");
    expect(html).toContain("while the decision is open");
    expect(html).toContain("real influence on the outcome");
    expect(html).not.toContain("<details>");
  });
});
