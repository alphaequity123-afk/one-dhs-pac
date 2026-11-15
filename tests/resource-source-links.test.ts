import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ResourceReading } from "../components/resource-reading";

const render = (paragraphs: string[]) => renderToStaticMarkup(createElement(ResourceReading, { paragraphs }));
describe("readable source structure", () => {
  it("uses headings for explicit instructional section labels without guessing at body text", () => {
    expect(render(["Learning objective", "Ask the person what support they want."])).toContain("<h2>Learning objective</h2>");
    expect(render(["Sources"])).toBe("<h2>Sources</h2>");
    expect(render(["A brief explanation"])).toContain("<p");
  });
  it("preserves URL punctuation and balanced parentheses while making external sources clickable", () => {
    const html = render(["See (https://example.org/topic_(context)). Read https://example.org/guide?a=1&b=2."]);
    expect(html).toContain('href="https://example.org/topic_(context)"');
    expect(html).toContain('</a>). Read ');
    expect(html).toContain('href="https://example.org/guide?a=1&amp;b=2"');
    expect(html).toContain('</a>.</p>');
  });
  it("keeps source markup inert and does not invent links for unmapped legacy paths", () => {
    const html = render(['<img src=x onerror=alert(1)> /c/old-course javascript:alert(1)']);
    expect(html).toContain('&lt;img');
    expect(html).not.toContain('<img');
    expect(html).not.toContain('<a');
  });
  it("uses the verified current destination while retaining the original source text", () => {
    const html = renderToStaticMarkup(createElement(ResourceReading, {
      paragraphs: ['See (/c/toolkit). Try /c/toolkit? An unmapped reference: (/courses/unknown).'],
      internalLinks: { '/c/toolkit': '/r/verified-toolkit' },
    }));
    expect(html).toContain('<a href="/r/verified-toolkit">/c/toolkit</a>');
    expect(html).not.toContain('href="/courses/unknown"');
    expect(html).toContain('(/courses/unknown).');
    expect(html).toContain('/c/toolkit</a>?');
  });
});
