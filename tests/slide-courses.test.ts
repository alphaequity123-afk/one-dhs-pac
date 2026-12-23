import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { GET } from "@/app/learn/slides/[slug]/route";
import { bestBets } from "@/lib/search/best-bets";
import { runChecks } from "@/lib/slides/checks";
import { SLIDE_COURSES, slideCoursePath } from "@/lib/slides/catalog";
import { openSlideFile } from "@/lib/slides/migrate";
import { listing, media } from "../scripts/slides/list.mjs";
import { publicFile } from "../scripts/units/public.mjs";
import { playerEntries, readSlideFile } from "../scripts/slides/page";
import saved from "@/data/slide-courses.json";

/** The slide courses both applications offer: files made for Slide builder, served without the database. */
describe("slide courses", () => {
  it("lists exactly what the course files hold (scripts/slides/list.mjs)", () => {
    expect(saved.courses).toEqual(listing());
    expect(saved.media).toEqual(media());
  });

  describe.each(SLIDE_COURSES.map(course => [course.slug, course] as const))("%s", (slug, listed) => {
    const path = `docs/slide-courses/${slug}.slides.json`;
    it("opens in Slide builder, and nothing in its Check stops publishing", () => {
      const opened = openSlideFile(JSON.parse(readFileSync(path, "utf8")));
      expect(opened.ok ? [] : opened.problems).toEqual([]);
      if (opened.ok) expect(runChecks(opened.file.course).filter(item => item.stops).map(item => `${item.where}: ${item.words}`)).toEqual([]);
    });
    it("has every picture, recording and document on both applications", () => {
      const file = readSlideFile(path);
      for (const item of file.course.media) if (item.src) for (const unit of ["dsd", "dhs"] as const) {
        expect(publicFile(item.src.slice(1), unit), `${unit} ${item.src}`).not.toBeNull();
        expect(existsSync(publicFile(item.src.slice(1), unit)!)).toBe(true);
      }
    });
    it("makes a web copy and a TrainLink file (SCORM 1.2)", () => {
      const file = readSlideFile(path);
      expect(playerEntries(file, { scorm: false }).map(entry => entry.name)).toContain("index.html");
      const scorm = playerEntries(file, { scorm: true });
      expect(scorm[0].name).toBe("imsmanifest.xml");
      expect(new TextDecoder().decode(scorm[0].data)).toContain("1.2");
    });
    it("is served in the player, with the list one press away", async () => {
      const response = await GET(new Request(`http://localhost${slideCoursePath(slug)}`), { params: Promise.resolve({ slug }) });
      const html = await response.text();
      expect(response.status).toBe(200);
      expect(html).toContain("data-slide-player");
      expect(html).toContain('href="/learn/slides"');
      expect(html).toContain('src="/slide-player/app.js"');
    });
    it("is offered by the search in both applications", () => {
      // By its title, or by its title and "slide course" where the title alone already leads to the course's own page.
      for (const unit of ["dsd", "dhs"] as const) expect([listed.title, `${listed.title} slide course`].flatMap(words => bestBets(words, unit, 6)).map(bet => bet.href), unit).toContain(slideCoursePath(slug));
    });
  });

  it("answers “not found” for a course that is not on the list", async () => {
    expect((await GET(new Request("http://localhost/x"), { params: Promise.resolve({ slug: "../package" }) })).status).toBe(404);
  });
});
