import { describe, expect, it } from "vitest";
import { shownEntry } from "@/lib/slides/course-file";
import { PUBLISH_WORDS } from "@/lib/slides/publish";
import { fileNames, inOne } from "../../slides/main/words";
import { authored, nameOf } from "./slides-authored";

// Slide Builder's sentences about a course's files. The code the applications share says a kept file by a name made of
// its bytes; a person is told the name they know it by, or where they put it.
const src = (ending: Parameters<typeof nameOf>[0]) => `bucket:${nameOf(ending)}`;
const entry = (ending: Parameters<typeof nameOf>[0]) => shownEntry(`media/${nameOf(ending)}`);

describe("a course's file, said to a person", () => {
  it("is its title, in Course media or among the downloads, and without one its kind and the slide it is on", () => {
    const names = fileNames(authored());
    expect([names.of(src("pdf")), names.of(src("png")), names.of(src("mp3")), names.of(src("vtt"))]).toEqual(["“Planning sheet”", "a picture on the slide “Choosing a time”", "a recording on the slide “Welcome”", "a captions file on the slide “Choosing a time”"]);
    expect(fileNames(authored(course => { delete course.media.find(item => item.id === "mowndoc001")!.title; course.downloads[0].title = "The sheet to print"; })).of(src("pdf"))).toBe("“The sheet to print”");
    expect(fileNames(authored(course => { delete course.media.find(item => item.id === "mowndoc001")!.title; course.downloads = []; })).of(src("pdf"))).toBe("a document in Course media");
    // Named twice in the course, and titled once.
    expect(fileNames(authored(course => { course.media.push({ ...course.media.find(item => item.id === "mpicture01")!, id: "mpicture09", title: "The team’s room.png" }); })).of(src("png"))).toBe("“The team’s room.png”");
    // A file the course does not name, and one of the application's, stay as they are.
    expect(names.of("bucket:none")).toBe("bucket:none");
    expect(names.of("/images/one.webp")).toBe("/images/one.webp");
  });

  it("is said in place of the name the course has for it, alone on a line or within a sentence", () => {
    const names = fileNames(authored());
    expect(names.in(["The files are not there:", src("png"), src("pdf"), "/images/one.webp"])).toEqual(["The files are not there:", "a picture on the slide “Choosing a time”", "“Planning sheet”", "/images/one.webp"]);
    expect(names.in([`${entry("mp3")} is 70 MB. The most a recording may be is 60 MB.`])).toEqual(["A recording on the slide “Welcome” is 70 MB. The most a recording may be is 60 MB."]);
    expect(names.in([`The course gives ${entry("pdf")} the type image/png, but it is application/pdf.`])).toEqual(["The course gives “Planning sheet” the type image/png, but it is application/pdf."]);
    expect(names.in([PUBLISH_WORDS.moved(src("vtt"))])).toEqual(["A file the course names changed or went away while the course was being published (a captions file on the slide “Choosing a time”). Publish the course again."]);
  });

  it("keeps the words of a title as text, whatever they are", () => {
    const names = fileNames(authored(course => { course.media.find(item => item.id === "mowndoc001")!.title = "<img src=x onerror=alert(1)> $& $1"; }));
    expect(names.in([`The course gives ${entry("pdf")} the type image/png.`])).toEqual(["The course gives “<img src=x onerror=alert(1)> $& $1” the type image/png."]);
  });
});

describe("lines as one piece of text", () => {
  it("keep each sentence, and end each list with a full stop", () => {
    expect(inOne(["It is empty."])).toBe("It is empty.");
    expect(inOne(["These are not there:", "“One”", "“Two”"])).toBe("These are not there: “One”, “Two”.");
    expect(inOne(["This is not there:", "“One”", "These changed:", "“Two”", "“Three”"])).toBe("This is not there: “One”. These changed: “Two”, “Three”.");
    expect(inOne(["These are not there:", "“One”", "And 4 more."])).toBe("These are not there: “One”. And 4 more.");
    expect(inOne([])).toBe("");
  });
});
