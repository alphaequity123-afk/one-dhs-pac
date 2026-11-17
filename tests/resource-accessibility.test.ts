import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ResourceReading } from "../components/resource-reading";

const render = (paragraphs: string[], resourceSlug?: string) => renderToStaticMarkup(createElement(ResourceReading, { paragraphs, resourceSlug }));
describe("imported resource semantics", () => {
  it("retains explicit list structure and original list numbering", () => {
    const html = render(["- First consideration\n- Second consideration", "5. Review evidence\n6. Record the next step"]);
    expect(html).toContain("<ul><li>First consideration</li><li>Second consideration</li></ul>");
    expect(html).toContain('<ol start="5"><li value="5">Review evidence</li><li value="6">Record the next step</li></ol>');
  });
  it("renders a source-declared header and rows as one table across paragraph breaks", () => {
    const html = render(["| Origin | Estimate | Give or take |", "| Honduran | 8,493 | 1,233 |\n| Peruvian | 4,320 | 815 |"], "community-latino--people-and-place-2");
    expect(html).toContain('<th scope="col">Estimate</th>');
    expect(html).toContain('<th scope="row">Honduran</th><td>8,493</td><td>1,233</td>');
    expect(html.match(/<table/g)).toHaveLength(1);
    expect(html).toContain("<caption>Latino origins and population estimates</caption>");
  });
  it("repeats verified source headers for a table continuing on a later resource page", () => {
    const html = render(["| 2001 | More than 12,000 | Minnesota Daily | Oromo refugees |"], "community-oromo--people-and-place-2");
    expect(html).toContain('<th scope="col">What it counts</th>');
    expect(html).toContain('<th scope="row">2001</th>');
  });
  it("links header-only fragments to their actual table continuation", () => {
    expect(render(["| Year | Figure | Who says so | What it counts |"], "community-oromo--people-and-place")).toContain('href="/r/community-oromo--people-and-place-2"');
  });
  it("uses explicit Markdown table headers but never guesses from an unknown data row", () => {
    expect(render(["| Label | Value |\n| --- | --- |\n| A | 12 |"])).toContain('<th scope="col">Value</th>');
    expect(render(["| A | 12 |\n| B | 14 |"]).includes("<table")).toBe(false);
  });
  it("preserves safe source linking and escapes markup within table cells", () => {
    const html=render(["| Label | Source |\n| --- | --- |\n| <script> | https://example.com/source |"]);
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain('href="https://example.com/source"');
    expect(html).not.toContain("<script>");
  });
});
