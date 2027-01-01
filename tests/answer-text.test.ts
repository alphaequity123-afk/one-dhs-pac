import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AnswerText } from "../components/answer-text";
const render = (text: string) => renderToStaticMarkup(createElement(AnswerText, { text, turn: 2 }));
describe("Ask reading format", () => {
  it("renders short headings and actual steps without printing markup characters", () => {
    const html = render('**Try this:**\n\n1. Ask what the person wants.[1]\n2. **Check your understanding.**[2]');
    expect(html).toContain('<h3>Try this:</h3>');
    expect(html).toContain('<ol><li value="1">Ask');
    expect(html).toContain('<strong>Check your understanding.</strong>');
    expect(html).not.toContain('[2]');
    expect(html).not.toContain('**');
  });
  it("removes inline citations inside emphasis and keeps HTML inert", () => {
    const html = render('**Ask first.[1]**\n\n<img src=x onerror=alert(1)>');
    expect(html).toContain('<strong>Ask first.</strong>');
    expect(html).not.toContain('[1]');
    expect(html).toContain('&lt;img');
    expect(html).not.toContain('<img');
  });
  it("preserves step numbers when paragraphs separate a numbered sequence", () => {
    const html = render('3. Confirm the request.\n\n4. Explain the next step.');
    expect(html).toContain('<li value="3">Confirm the request.');
    expect(html).toContain('<li value="4">Explain the next step.');
  });
  it("hides a grouped source mark and prints no asterisks for italics", () => {
    const html = render('Connect with partners [2, 6]. See *Working respectfully with Somali communities* and _Person-centered teams_.');
    expect(html).not.toContain('[2, 6]');
    expect(html).toContain('<em>Working respectfully with Somali communities</em>');
    expect(html).toContain('<em>Person-centered teams</em>');
    expect(html).not.toContain('*');
  });
  it("leaves ordinary asterisks and underscores in words alone", () => {
    const html = render('Use 2 * 3 rows in file_name_here and mark it A*.');
    expect(html).toContain('2 * 3');
    expect(html).toContain('file_name_here');
    expect(html).not.toContain('<em>');
  });
  it("makes links to the program's own pages work and shows any other link as words only", () => {
    const html = render("Open [the equity analysis toolkit](/equity-toolkit-player/) and read [Plain language](/r/plain-language?x=1#top). See [a site](https://example.com/a), [tricky](//evil.example/x) and [script](javascript:alert(1)).");
    expect(html).toContain('<a href="/equity-toolkit-player/">the equity analysis toolkit</a>');
    expect(html).toContain('<a href="/r/plain-language?x=1#top">Plain language</a>');
    expect(html).not.toContain("example.com");
    expect(html).not.toContain("evil.example");
    expect(html).not.toContain('href="javascript');
    expect(html.match(/<a /g)?.length).toBe(2);
    expect(html).toContain("<span>a site</span>");
    expect(html).not.toMatch(/\]\(/);
  });
});

it("keeps local links with zero-width formatting usable and external links inert", () => {
  const page = render("[Leadership](\u200B/learn/leadership/development) [Outside](\u200B//example.org)");
  expect(page).toContain('href="/learn/leadership/development"');
  expect(page).not.toContain('href="//example.org"');
});
