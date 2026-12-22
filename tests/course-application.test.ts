import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { newCourse, toCourse, toFile, apply, openFile } from "@/lib/courses/builder/draft";
import { previewDocument } from "@/lib/courses/builder/preview";
import { DHS_CLOUD_ORIGINS } from "@/lib/culture-navigation/cors";
import { APPLICATIONS, applicationOf, packages } from "@/lib/courses/engine/packages";
import { course as courseSchema } from "@/lib/courses/schema";
import { DSD_PUBLIC_ADDRESS } from "@/lib/site-origins";
import { currentUnit } from "@/lib/unit";
import { kitFiles } from "@/scripts/courses/export";

// A course says which application it is for: One DSD, as every course was until now, or One DHS. The preview and both
// packages follow it. There is no third look.
const pageOf = (entries: { name: string; data: Uint8Array }[]) => new TextDecoder().decode(entries.find(entry => entry.name === "index.html")!.data);
const made = (application?: "dsd" | "dhs") => {
  let draft = newCourse("Meeting a new colleague");
  if (application) draft = apply(draft, { type: "set", target: { at: "course" }, path: ["application"], value: application }).draft;
  const course = courseSchema.parse(toCourse(draft));
  return { draft, course, zips: packages({ id: "meeting", course, look: toFile(draft).look, home: "", kit: kitFiles(), file: () => undefined }) };
};

describe("the application a course is for", () => {
  it("is One DSD or One DHS, each named and addressed exactly as that application names and addresses itself", () => {
    expect(Object.keys(APPLICATIONS)).toEqual(["dsd", "dhs"]);
    expect(APPLICATIONS.dsd.name).toBe(currentUnit("dsd").short);
    expect(APPLICATIONS.dhs.name).toBe(currentUnit("dhs").short);
    expect(APPLICATIONS.dsd.address).toBe(DSD_PUBLIC_ADDRESS);
    expect(APPLICATIONS.dhs.address).toBe(DHS_CLOUD_ORIGINS[0]);
    // The second line of the One DHS header is the one the One DHS site's own header carries.
    expect(readFileSync("components/site-header.tsx", "utf8")).toContain(`<strong>{short}</strong><span>${APPLICATIONS.dhs.organization}</span>`);
  });

  it("is One DSD when the course says nothing, so every course written before now is unchanged", () => {
    expect(applicationOf({})).toBe("dsd");
    const { course, zips } = made();
    expect("application" in course).toBe(false);
    expect(pageOf(zips.web)).toContain('data-site="https://dsd.peopleaccessculture.com"');
    expect(pageOf(zips.web)).toContain("<strong>One DSD</strong>");
    expect(pageOf(zips.web)).toContain("Disability Services Division");
    expect(pageOf(zips.web)).not.toContain("One DHS");
    // Saying One DSD aloud changes nothing a learner receives.
    const said = made("dsd").zips;
    expect(pageOf(said.web)).toBe(pageOf(zips.web));
    expect(pageOf(said.scorm)).toBe(pageOf(zips.scorm));
  });

  it("puts the One DHS header and address on both packages of a course for One DHS", () => {
    const { draft, course, zips } = made("dhs");
    expect(course.application).toBe("dhs");
    for (const page of [pageOf(zips.web), pageOf(zips.scorm)]) {
      expect(page).toContain('data-site="https://dhs.peopleaccessculture.com"');
      expect(page).toContain("<strong>One DHS</strong>");
      expect(page).toContain("People, Access and Culture");
      expect(page).not.toContain("One DSD");
      expect(page).not.toContain("dsd.peopleaccessculture.com");
    }
    // The player learns it from the course itself, so a link to a page of the application is labelled for One DHS.
    const data = new TextDecoder().decode(zips.web.find(entry => entry.name === "course-copy/course-data.js")!.data);
    expect(data).toContain('"application":"dhs"');
    expect(readFileSync("browser/equity-toolkit-player/app.ts", "utf8")).toContain('C.application==="dhs"?"One DHS":"One DSD"');
    // The course file keeps the choice, and opening it again finds it.
    const opened = openFile(JSON.parse(JSON.stringify(toFile(draft))));
    expect(opened.ok && opened.draft.course.application).toBe("dhs");
  });

  it("is followed by the preview, which says which application the learner is in", () => {
    const preview = previewDocument(readFileSync("public/equity-toolkit-player/index.html", "utf8"));
    expect(preview).toContain("window.COURSE_SITE=give.site;");
    expect(preview).toContain('"As a learner sees it, for "+(course.application==="dhs"?"One DHS":"One DSD")');
  });

  it("takes no other value", () => {
    const { course } = made();
    expect(courseSchema.safeParse({ ...course, application: "dhs" }).success).toBe(true);
    expect(courseSchema.safeParse({ ...course, application: "neither" }).success).toBe(false);
    expect(courseSchema.safeParse({ ...course, application: "" }).success).toBe(false);
  });
});
