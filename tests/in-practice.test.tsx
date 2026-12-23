import { test, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { InPractice } from "../components/in-practice";
import { BriefPractice } from "../components/brief-practice";
import cases from "../components/brief-cases.json";

test("MnCHOICES opens Ruth’s practice without a media prerequisite", () => {
  const html = renderToStaticMarkup(createElement(InPractice, {subject: "MnCHOICES"}));
  expect(html).toContain("Ruth");
  expect(html).toMatch(/Learn.*Practice.*Reflect.*Act/s);
  expect(html).not.toMatch(/<(video|audio)\b/);
});

test("only known communities receive a story", () => {
  expect(renderToStaticMarkup(createElement(BriefPractice, {slug: "unlisted", title: "Other"}))).toBe("");
});

for (const [slug, story] of Object.entries(cases)) {
  test("brief and resource routes agree for " + slug, () => {
    const show = (key: string) => renderToStaticMarkup(createElement(BriefPractice, {slug: key, title: slug}));
    const html = show(slug);
    expect(html).toEqual(show("community-" + slug));
    expect(html).toContain(story.name);
    expect(html).toMatch(/Learn.*Practice.*Act.*Reflect/s);
    expect(html).not.toContain("undefined");
    // Photographs stay; the standing figures are gone, so those people show an initial (owner, 2026-12-23).
    if (story.face <= 36) expect(html).toContain(story.face < 36 ? "cast.webp" : "denise.webp");
    else expect(html).toContain(`>${story.name[0]}</span>`);
    expect(html).not.toContain("learning-guides");
    expect(story.action).not.toEqual(story.alternative);
    expect(story.reason.length).toBeGreaterThan(10);
  });
}
