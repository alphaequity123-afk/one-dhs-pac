import { test, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BlackMinnesotans } from "../components/black-minnesotans";
import { topics, sources, guide } from "../components/black-minnesotans-topics.json";

test("the brief opens with four topics and a closed guide", () => {
  const html = renderToStaticMarkup(createElement(BlackMinnesotans));
  expect(topics).toHaveLength(4);
  expect(html.match(/<button /g)).toHaveLength(4);
  expect(html).not.toContain("<details open");
  expect(guide).toHaveLength(5);
  expect(html).toContain("conversation-guide.txt");
  for (const topic of topics) {
    expect(html).toContain(topic.name);
    expect(html).not.toContain(topic.scene);
  }
});
for (const topic of topics) test(topic.name + " has its own reading and decisions", () => {
  expect(topic.reading.length).toBeGreaterThan(0);
  expect(topic.answers[topic.best][1]).toBeTruthy();
  expect(topic.answers.every(([label, feedback]) => label && feedback)).toBe(true);
  expect(topic.references.every(i => sources[i][2].startsWith("https://"))).toBe(true);
  expect(topic.reflection).toBeTruthy();
  expect(topic.followup).toBeTruthy();
});

test("the brief and its job aid start with community questions", () => {
  const html = renderToStaticMarkup(createElement(BlackMinnesotans));
  expect(decodeURIComponent(html)).not.toMatch(/Denise|Meet Morgan|learning-pilots/);
  expect(html).toContain("Conversation guide");
  for (const topic of topics) {
    expect(topic.description.endsWith("?")).toBe(true);
    expect(JSON.stringify(topic)).not.toContain("Denise");
  }
});
