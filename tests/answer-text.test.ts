import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AnswerText } from "../components/answer-text";
const render = (text: string) => renderToStaticMarkup(createElement(AnswerText, { text, turn: 2 }));
describe("Ask reading format", () => {
  it("links a course request only through its verified catalog citation", () => {
    const resources = [{ href: "/r/dhs-equity-analysis-toolkit", title: "DHS Equity Analysis Toolkit" }];
    const answer = (text: string) => renderToStaticMarkup(createElement(AnswerText, { text, turn: 0, resources }));
    expect(answer("[Start the course](/r/dhs-equity-analysis-toolkit)")).toContain('<a href="/r/dhs-equity-analysis-toolkit">DHS Equity Analysis Toolkit</a>');
    const unmatched = answer("[An unrelated title](/r/unknown)");
    expect(unmatched).toContain(">An unrelated title</p>");
    expect(unmatched).not.toContain("<a ");
    expect(answer("[Toolkit](https://example.org)")).not.toContain("<a ");
  });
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
});
