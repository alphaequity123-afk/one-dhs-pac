/**
 * How an author writes a slide's words and chooses its pictures (lib/slides/draft.ts): all the words of a text or of a
 * shape in one box, a line for each paragraph or list row, so they can be typed, pasted or dictated; and a picture put
 * in its place in one step.
 */
import { describe, expect, it } from "vitest";
import { openPicturePlace, placeholderFor, type DesignId } from "../lib/slides/designs";
import { allSlides, apply, findSlide, locate, newCourse, record, startHistory, undo, writeLines, type Applied, type Change } from "../lib/slides/draft";
import { checkSlideCourse, type MediaItem, type Paragraph, type SlideCourse, type SlideObject } from "../lib/slides/schema";
import { isStarterText } from "../lib/slides/starters";

function seeded(seed = 7) {
  let s = seed;
  return (limit: number) => { s = (s * 1103515245 + 12345) % 2147483648; return s % limit; };
}
const used = new Set<string>();
const options = { random: seeded(), used };

function ok(result: Applied): Extract<Applied, { ok: true }> {
  if (!result.ok) throw new Error(`Refused: ${result.problem}`);
  expect(checkSlideCourse(result.course).ok).toBe(true);
  return result;
}
function refused(course: SlideCourse, change: Change): string {
  const before = JSON.stringify(course), result = apply(course, change, options);
  expect(result.ok).toBe(false);
  expect(JSON.stringify(course)).toBe(before);
  return (result as { problem: string }).problem;
}

/** A course whose second slide has the design named, and the object that holds its words. */
function start(design: DesignId, role = "body") {
  const made = ok(apply(newCourse("A course", options), { do: "add-slide", design }, options));
  const slide = made.created!;
  return { course: made.course, slide, object: findSlide(made.course, slide)!.slide.objects.find(object => object.role === role)!.id };
}
const get = (course: SlideCourse, slide: string, object: string) => locate(findSlide(course, slide)!.slide, object)!.object;
const paragraphs = (course: SlideCourse, slide: string, object: string) => (get(course, slide, object) as { paragraphs?: Paragraph[] }).paragraphs;
const rows = (course: SlideCourse, slide: string, object: string) => (paragraphs(course, slide, object) ?? []).map(paragraph => [paragraph.style, paragraph.runs.map(run => run.text).join("")]);
const write = (course: SlideCourse, slide: string, object: string, text: string) => ok(apply(course, { do: "set-words", slide, object, text }, options)).course;
const style = (course: SlideCourse, slide: string, object: string, to: Paragraph["style"], line?: number) => ok(apply(course, { do: "line-style", slide, object, style: to, ...(line === undefined ? {} : { line }) }, options)).course;

describe("the words of a slide, in one box", () => {
  it.each(["title-and-text", "words-on-navy", "photo-across", "two-halves", "key-point", "statement", "photo-and-list"] as const)("can be written on a slide of the design %s", design => {
    const { course, slide, object } = start(design);
    const next = write(course, slide, object, "Say hello.\nAsk what would help.");
    expect(rows(next, slide, object)).toEqual([["body", "Say hello."], ["body", "Ask what would help."]]);
    expect(writeLines(next, paragraphs(next, slide, object))).toBe("Say hello.\nAsk what would help.");
  });

  it("give a shape words when it had none, and take them away when the box is emptied", () => {
    const { course, slide } = start("title-and-text");
    const shape = ok(apply(course, { do: "add-object", slide, kind: "shape" }, options));
    expect(paragraphs(shape.course, slide, shape.created!)).toBeUndefined();
    const written = write(shape.course, slide, shape.created!, "Start here");
    expect(rows(written, slide, shape.created!)).toEqual([["body", "Start here"]]);
    const emptied = write(written, slide, shape.created!, "  \n ");
    expect(get(emptied, slide, shape.created!)).not.toHaveProperty("paragraphs");
  });

  it("are never none in a text, which would leave nothing to see", () => {
    const { course, slide, object } = start("title-and-text");
    expect(refused(course, { do: "set-words", slide, object, text: " \n\n" })).toBe("Write some words here. Nothing was changed.");
  });

  it("keep the lines that did not change exactly as they were, and a changed line in its style", () => {
    const { course, slide, object } = start("title-and-text");
    let next = write(course, slide, object, "Before the day\nSay **hello**\nAsk what would help\nIntroduce the team");
    next = style(next, slide, object, "list");
    next = style(next, slide, object, "heading", 0);
    const before = paragraphs(next, slide, object)!;
    next = write(next, slide, object, "Before the day\nSay **hello**\nAsk what would help most\nIntroduce the team");
    expect(rows(next, slide, object)).toEqual([["heading", "Before the day"], ["list", "Say hello"], ["list", "Ask what would help most"], ["list", "Introduce the team"]]);
    expect([paragraphs(next, slide, object)![0], paragraphs(next, slide, object)![1], paragraphs(next, slide, object)![3]]).toEqual([before[0], before[1], before[3]]);
  });

  it("start a new line in the style of the line before it, and body text after a heading", () => {
    const { course, slide, object } = start("title-and-text");
    let next = style(write(course, slide, object, "One\nTwo"), slide, object, "numbered");
    next = write(next, slide, object, "One\nOne and a half\nTwo\nThree");
    expect(rows(next, slide, object).map(([one]) => one)).toEqual(["numbered", "numbered", "numbered", "numbered"]);
    next = style(next, slide, object, "heading", 0);
    next = write(next, slide, object, "One\nA first sentence.\nOne and a half\nTwo\nThree");
    expect(rows(next, slide, object).map(([one]) => one)).toEqual(["heading", "body", "numbered", "numbered", "numbered"]);
    next = write(next, slide, object, "Only one line");
    expect(rows(next, slide, object)).toEqual([["heading", "Only one line"]]);
  });

  it("take several lines at once, as pasted from another program, with its bullets and numbers as rows of a list", () => {
    const { course, slide, object } = start("title-and-text");
    const word = write(course, slide, object, "Before the day\r\n\r\n•\tSay hello\r\n•\tAsk what would help\r\n1.\tIntroduce the team\r\n2)\tShow them round\r\n");
    expect(rows(word, slide, object)).toEqual([["body", "Before the day"], ["list", "Say hello"], ["list", "Ask what would help"], ["numbered", "Introduce the team"], ["numbered", "Show them round"]]);
    // A dash, or a number an author typed, is theirs: it stays.
    const typed = write(course, slide, object, "- not a row\n3 ways to help\n2. By phone\n·  Say hello");
    expect(rows(typed, slide, object)).toEqual([["body", "- not a row"], ["body", "3 ways to help"], ["body", "2. By phone"], ["list", "Say hello"]]);
  });

  it("read the marks line by line, and show the values the course has", () => {
    const { course, slide, object } = start("words-on-navy");
    const next = write(course, slide, object, "A **bold** and *quiet* [link](/learn)\nSlide {{Slide number}}");
    expect(paragraphs(next, slide, object)!.map(paragraph => paragraph.runs)).toEqual([
      [{ text: "A " }, { text: "bold", strong: true }, { text: " and " }, { text: "quiet", em: true }, { text: " " }, { text: "link", href: "/learn" }],
      [{ text: "Slide " }, { text: "Slide number", value: "slidenumber" }],
    ]);
    expect(writeLines(next, paragraphs(next, slide, object))).toBe("A **bold** and *quiet* [link](/learn)\nSlide {{Slide number}}");
    expect(refused(next, { do: "set-words", slide, object, text: "Fine\n{{No such value}}" })).toMatch(/no value named “No such value”/);
    expect(refused(next, { do: "set-words", slide, object, text: "[x](javascript:alert)" })).toMatch(/not made/);
  });

  it("change the style of every line, or of one", () => {
    const { course, slide, object } = start("key-point", "second");
    const next = style(write(course, slide, object, "One\nTwo\nThree"), slide, object, "list");
    expect(rows(next, slide, object).map(([one]) => one)).toEqual(["list", "list", "list"]);
    expect(rows(style(next, slide, object, "subheading", 1), slide, object).map(([one]) => one)).toEqual(["list", "subheading", "list"]);
    expect(refused(next, { do: "line-style", slide, object, style: "body", line: 3 })).toMatch(/no longer there/);
  });

  it("are written the same way in another look, which keeps the styles it had", () => {
    const { course, slide, object } = start("two-halves");
    let next = style(write(course, slide, object, "Before\nSay hello"), slide, object, "list", 1);
    const look = ok(apply(next, { do: "add-look", slide, object }, options));
    next = ok(apply(look.course, { do: "edit-look", slide, object, look: look.created!, text: "After\nAsk how it went\nThank them" }, options)).course;
    expect(get(next, slide, object).looks![0].paragraphs!.map(paragraph => [paragraph.style, paragraph.runs[0].text])).toEqual([["body", "After"], ["list", "Ask how it went"], ["list", "Thank them"]]);
  });
});

describe("a picture, in one step", () => {
  const file = (name: string): Omit<MediaItem, "id"> => ({ kind: "picture", src: `bucket:${name.repeat(64).slice(0, 64)}.png`, type: "image/png", bytes: 1200, width: 1600, height: 1000, title: `${name}.png` });
  const DESIGNS_WITH_A_PLACE = ["opener", "text-and-picture", "text-and-photo", "words-on-navy", "photo-and-list", "photo-across", "picture-with-caption"] as const;

  it.each(DESIGNS_WITH_A_PLACE)("goes in the place the design %s keeps for one", design => {
    const made = ok(apply(newCourse("A course", options), { do: "add-slide", design }, options)), slide = made.created!;
    const place = openPicturePlace(findSlide(made.course, slide)!.slide);
    expect(place).toEqual(placeholderFor(design, "picture"));
    const put = ok(apply(made.course, { do: "use-picture", slide, item: file("a") }, options));
    const picture = get(put.course, slide, put.created!) as Extract<SlideObject, { kind: "picture" }>;
    expect(picture).toMatchObject({ kind: "picture", name: place!.name, role: "picture", box: place!.box, fit: "fill", media: put.course.media[0].id });
    expect([put.select, put.course.media.map(item => item.src)]).toEqual([[picture.id], [file("a").src]]);
    // The place is taken, and one Undo gives back both the place and the course media as they were.
    expect(openPicturePlace(findSlide(put.course, slide)!.slide)).toBeUndefined();
    const back = undo(record(startHistory(made.course), put.course, put.label))!.history.course;
    expect([back.media, openPicturePlace(findSlide(back, slide)!.slide)]).toEqual([[], place]);
  });

  it("has no place on a design without one, and stands free there", () => {
    const { course, slide } = start("title-and-text");
    expect(openPicturePlace(findSlide(course, slide)!.slide)).toBeUndefined();
    const put = ok(apply(course, { do: "use-picture", slide, item: file("a") }, options));
    expect(get(put.course, slide, put.created!)).not.toHaveProperty("role");
  });

  it("goes in the panel that is open for editing", () => {
    const { course, slide } = start("title-and-text");
    const panel = ok(apply(course, { do: "add-panel", slide, kind: "panel" }, options));
    const put = ok(apply(panel.course, { do: "use-picture", slide, panel: panel.created!, item: file("a") }, options));
    expect(findSlide(put.course, slide)!.slide.panels[0].objects.map(object => object.id)).toContain(put.created!);
  });

  it("is kept once, however often the same file is chosen", () => {
    const { course, slide } = start("photo-across");
    const once = ok(apply(course, { do: "use-picture", slide, item: file("a") }, options));
    const twice = ok(apply(once.course, { do: "use-picture", slide, item: file("a") }, options));
    expect(twice.course.media).toHaveLength(1);
  });

  it("takes the place of another, and leaves behind what was said of the one before", () => {
    const { course, slide } = start("photo-across");
    const first = ok(apply(course, { do: "use-picture", slide, item: file("a") }, options)), picture = first.created!;
    const described = ok(apply(first.course, { do: "edit-object", slide, object: picture, patch: { alt: "Two people at a desk.", focus: "50% 20%", decorative: true } }, options)).course;
    const second = ok(apply(described, { do: "use-picture", slide, object: picture, item: file("b") }, options)).course;
    const now = get(second, slide, picture) as Extract<SlideObject, { kind: "picture" }>;
    expect([now.media, now.box, now.alt, now.focus, now.decorative]).toEqual([second.media.find(item => item.src === file("b").src)!.id, placeholderFor("photo-across", "picture")!.box, undefined, undefined, undefined]);
    // The same holds when the other picture is chosen from the course media, and in a look.
    const back = ok(apply(ok(apply(second, { do: "edit-object", slide, object: picture, patch: { alt: "A street in winter." } }, options)).course, { do: "edit-object", slide, object: picture, patch: { media: first.course.media[0].id } }, options)).course;
    expect(get(back, slide, picture)).not.toHaveProperty("alt");
    const look = ok(apply(second, { do: "add-look", slide, object: picture }, options));
    const said = ok(apply(look.course, { do: "edit-look", slide, object: picture, look: look.created!, alt: "A street in winter." }, options)).course;
    const other = ok(apply(said, { do: "edit-look", slide, object: picture, look: look.created!, media: first.course.media[0].id }, options)).course;
    expect(get(other, slide, picture).looks![0]).toEqual({ id: look.created!, name: "Look 1", media: first.course.media[0].id });
  });

  it("is a picture: another kind of file is refused, and nothing is kept of it", () => {
    const { course, slide } = start("photo-across");
    expect(refused(course, { do: "use-picture", slide, item: { ...file("a"), kind: "document", type: "application/pdf" } })).toMatch(/Choose a picture/);
  });
});

describe("the words a new slide starts with", () => {
  it("are known, so what an author types takes their place", () => {
    const course = newCourse("A course", options), made = ok(apply(course, { do: "add-slide", design: "key-point" }, options)).course;
    const slide = allSlides(made)[1];
    expect(slide.objects.filter(object => "paragraphs" in object).map(object => isStarterText(writeLines(made, (object as { paragraphs: Paragraph[] }).paragraphs)))).toEqual([true, true]);
    expect([isStarterText(slide.title), isStarterText("Card 2"), isStarterText("What the learner reads when card 2 turns."), isStarterText("Which of these fits best?")]).toEqual([true, true, true, true]);
    expect([isStarterText("Our own words"), isStarterText(""), isStarterText("Card games"), isStarterText("True")]).toEqual([false, false, false, false]);
  });
});
