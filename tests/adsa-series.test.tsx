import { createRef } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import AdsaGoalsPage from "../app/learn/adsa-goals/page";
import { AdsaFilm, AdsaSeries, filmAtHash } from "../components/adsa-series";
import series from "../data/adsa-series.json";
import { ADSA_WORK_GOALS } from "../lib/equity-toolkit/adsa-work-links";
import { render } from "../lib/essentials/render";
import { chapterAt } from "../lib/media/player";

const { films } = series;
const normalize = (html: string) => html.replaceAll("&amp;", "&").replaceAll("&quot;", '"').replaceAll("&#x27;", "'");
const seriesHtml = normalize(renderToStaticMarkup(<AdsaSeries />));

afterEach(() => vi.unstubAllEnvs());

it("offers optional resources directly from One DSD and distinguishes assigned policy work", () => {
  vi.stubEnv("PAC_UNIT", "dsd");
  const page = normalize(renderToStaticMarkup(<AdsaGoalsPage />));
  expect(page).toContain("The six ADSA equity goals in practice");
  expect(page).toContain("an optional resource for everyone in the Disability Services Division");
  expect(page).toContain("DHS requires equity analysis for work covered by its");
  expect(page).toContain('href="https://mn.gov/dhs/assets/equity-policy_tcm1053-646921.pdf"');
  expect(page).toContain("These examples do not complete that review.");
  expect(page).toContain("our division’s single equity team");
  expect(page).toContain('href="/walkthrough"');
  expect(page.indexOf('href="#resources"')).toBeGreaterThan(0);
  expect(page.indexOf('href="#resources"')).toBeLessThan(page.indexOf("<video"));
  expect(render("learn")).toContain('href="/learn/adsa-goals#resources"');
  vi.stubEnv("PAC_UNIT", "dhs");
  expect(() => AdsaGoalsPage()).toThrow(/404/);
});

it("starts on the overview and leaves resources and skip links independent of film selection", () => {
  expect(films).toHaveLength(7);
  expect(films[0].number).toBe(0);
  expect(films[0].slug).toBe("overview");
  expect(filmAtHash("")).toBe(films[0]);
  expect(filmAtHash("#overview")).toBe(films[0]);
  for (const hash of ["#main", "#resources", "#films", "#no-match"]) expect(filmAtHash(hash)).toBeUndefined();
  expect(seriesHtml.match(/<video\b/g)).toHaveLength(1);
  expect(seriesHtml).toContain(films[0].media + "/video.mp4");
  for (const film of films) {
    expect(filmAtHash("#" + film.slug)).toBe(film);
    expect(filmAtHash("#resources-" + film.slug)).toBeUndefined();
    expect(seriesHtml).toContain('href="#' + film.slug + '"');
  }
});

it("makes the tools, six sets of ADSA actions and employee and manager examples available without playing media", () => {
  const resources = seriesHtml.split('id="resources"')[1];
  expect(resources).toContain('href="/learn/equity-toolkit"');
  expect(resources).toContain('href="/learn/equity-toolkit/goals#equity-work-plan"');
  expect(resources).toContain("Three-Goal Work Plan");
  expect(resources).toContain("For managers and supervisors");
  expect(resources).not.toMatch(/<video|<form|<iframe/);
  for (const goal of ADSA_WORK_GOALS) {
    const film = films.find(item => item.number === goal.number)!;
    expect(film.title).toBe(goal.title);
    for (const step of goal.actions) expect(resources).toContain(step.sourceText);
  }
  for (const film of films) {
    expect(resources).toContain('id="resources-' + film.slug + '"');
    for (const link of film.links) expect(resources).toContain('href="' + link.href + '"');
    for (const example of [film.staff, film.leader, film.measure]) {
      expect(example.trim()).not.toBe("");
      expect(resources).toContain(example);
    }
  }
});

it.each(films)("supports independent playback, captions, reading and a voluntary decision for $title", film => {
  const player = createRef<HTMLVideoElement>();
  const markup = normalize(renderToStaticMarkup(<AdsaFilm film={film} player={player} />));
  expect(markup).toContain('controls=""');
  expect(markup).toContain('playsInline=""');
  expect(markup).toContain('preload="none"');
  expect(markup).toContain("Copy video link");
  expect(markup).toContain("Show larger captions below");
  expect(markup).not.toMatch(/autoplay|avatar|digital twin|<form\b|type="submit"/i);
  for (const file of ["poster.jpg", "video.mp4", "captions.vtt", "transcript.txt"])
    expect(markup).toContain(film.media + "/" + file);
  expect(film.durationSeconds).toBeGreaterThan(0);
  expect(film.chapters.length).toBeGreaterThan(0);
  for (const [index, chapter] of film.chapters.entries()) {
    expect(chapterAt(film.chapters, chapter.start)).toBe(index);
    expect(chapter.start).toBeLessThan(film.chapters[index + 1]?.start ?? film.durationSeconds);
    expect(markup).toContain(chapter.title);
    expect(chapter.lines.length).toBeGreaterThan(0);
    for (const line of chapter.lines) {
      expect(["Gary Banks", "Kelly"]).toContain(line.speaker);
      expect(markup).toContain(line.speaker === "Gary Banks" ? "Gary Banks, Equity Consultant" : "Kelly, Instructor");
      expect(markup).toContain(line.text);
    }
  }
  expect(markup).toContain(film.question);
  expect(film.choices.length).toBeGreaterThan(1);
  expect(markup.match(/aria-controls="adsa-feedback"/g)).toHaveLength(film.choices.length);
  expect(new Set(film.choices.map(option => option.feedback)).size).toBe(film.choices.length);
  for (const option of film.choices) {
    expect(markup).toContain(option.label);
    expect(option.feedback.trim()).not.toBe("");
  }
});
