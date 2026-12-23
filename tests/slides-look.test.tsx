/**
 * The drawing a slide can ask for beyond plain words and boxes: ruled lists, thin and dashed lines, arrows in four
 * directions, words sized inside a shape, and the two designs built on a photograph. Every one of them is an addition:
 * a course file written before them opens as it was. How they look on screen is checked in a browser by
 * scripts/slides/check-player.mjs.
 */
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { EditorApi } from "../components/slide-builder/context";
import { SidePanel } from "../components/slide-builder/side";
import { SHAPE_NAMES, WORDS } from "../lib/slides/builder-words";
import { runChecks } from "../lib/slides/checks";
import { DESIGN_IDS, DESIGNS, type DesignId } from "../lib/slides/designs";
import { allSlides, apply, findSlide, locate, newCourse, type Applied, type Change, type ObjectPatch } from "../lib/slides/draft";
import { TEXT_UNITS } from "../lib/slides/look";
import { memoryHost } from "../lib/slides/memory-host";
import { checkSlideCourse, VERSION, type SlideCourse, type SlideObject } from "../lib/slides/schema";
import { readSlideFile } from "../scripts/slides/page";
import { exampleCourse } from "./slides-player-scripts";

function seeded(seed = 11) {
  let s = seed;
  return (limit: number) => { s = (s * 1103515245 + 12345) % 2147483648; return s % limit; };
}
const options = () => ({ random: seeded(), used: new Set<string>() });
function ok(result: Applied): Extract<Applied, { ok: true }> {
  if (!result.ok) throw new Error(`Refused: ${result.problem}`);
  expect(checkSlideCourse(result.course).ok).toBe(true);
  return result;
}
const STAGE = { w: 1280, h: 720 };
const LINES = [{ style: "list", runs: [{ text: "One" }] }, { style: "list", runs: [{ text: "Two" }] }];

/** The example course with one more object on its second slide. */
function withObject(object: Record<string, unknown>): unknown {
  const course = exampleCourse();
  const slide = allSlides(course)[1];
  delete slide.readingOrder;
  slide.objects.push({ id: "lookobject", name: "Drawing", box: { x: 80, y: 600, w: 400, h: 72 }, ...object } as unknown as SlideObject);
  return course;
}
const accepts = (object: Record<string, unknown>) => checkSlideCourse(withObject(object)).ok;

describe("what the format allows", () => {
  it("rules a list, and starts its numbers where the slide before left off", () => {
    expect(accepts({ kind: "text", paragraphs: LINES, ruled: true })).toBe(true);
    expect(accepts({ kind: "text", paragraphs: LINES, ruled: true, start: 4 })).toBe(true);
    for (const start of [0, -1, 2.5, 1000]) expect(accepts({ kind: "text", paragraphs: LINES, start }), String(start)).toBe(false);
    expect(accepts({ kind: "text", paragraphs: LINES, ruled: false })).toBe(false);
  });

  it("rules the words of a shape as it rules a text, so a list can fill a field of colour", () => {
    const field = { kind: "shape", shape: "rectangle", fill: "navy", paragraphs: LINES };
    expect(accepts({ ...field, ruled: true })).toBe(true);
    expect(accepts({ ...field, ruled: true, start: 4 })).toBe(true);
    expect(accepts({ ...field, ruled: false })).toBe(false);
    expect(accepts({ ...field, start: 0 })).toBe(false);
  });

  it("marks the rows of a ruled list with open boxes, where the rows are things to do", () => {
    for (const kind of [{ kind: "text" }, { kind: "shape", shape: "rectangle" }]) {
      expect(accepts({ ...kind, paragraphs: LINES, ruled: true, marks: "box" }), kind.kind).toBe(true);
      expect(accepts({ ...kind, paragraphs: LINES, ruled: true, marks: "star" }), kind.kind).toBe(false);
    }
  });

  it("lets a figure stand as tall as a third of the slide", () => {
    expect(TEXT_UNITS.maximum).toBe(240);
    expect(accepts({ kind: "text", size: 240, paragraphs: [{ style: "body", runs: [{ text: "3" }] }] })).toBe(true);
  });

  it("draws a line or an outline from 1 to 16 units thick, dashed or not, and an arrow in four directions", () => {
    for (const stroke of [1, 2, 16]) expect(accepts({ kind: "shape", shape: "line", outline: "navy", stroke }), String(stroke)).toBe(true);
    for (const stroke of [0, 17, 2.5]) expect(accepts({ kind: "shape", shape: "line", outline: "navy", stroke }), String(stroke)).toBe(false);
    expect(accepts({ kind: "shape", shape: "circle", outline: "navy", dashed: true })).toBe(true);
    for (const direction of ["right", "left", "up", "down"]) expect(accepts({ kind: "shape", shape: "arrow", fill: "navy", direction }), direction).toBe(true);
    expect(accepts({ kind: "shape", shape: "arrow", fill: "navy", direction: "back" })).toBe(false);
  });

  it("sizes the words in a shape as it sizes a text, never under the smallest size", () => {
    const words = [{ style: "body", runs: [{ text: "90%" }] }];
    for (const size of ["body", "large", TEXT_UNITS.minimum, TEXT_UNITS.maximum]) expect(accepts({ kind: "shape", shape: "rectangle", paragraphs: words, size }), String(size)).toBe(true);
    for (const size of [TEXT_UNITS.minimum - 1, TEXT_UNITS.maximum + 1]) expect(accepts({ kind: "shape", shape: "rectangle", paragraphs: words, size }), String(size)).toBe(false);
    expect(accepts({ kind: "shape", shape: "rectangle", paragraphs: words, align: "center" })).toBe(true);
  });

  it("still opens a course written before any of this, at the same version", () => {
    const written = JSON.parse(readFileSync("docs/slide-courses/clear-team-check-ins.slides.json", "utf8")) as { version: number; course: SlideCourse };
    expect(written.version).toBe(VERSION);
    const added = allSlides(written.course).flatMap(slide => slide.objects).flatMap(object => ["ruled", "start", "marks", "stroke", "dashed", "direction"].filter(key => key in object));
    expect(added).toEqual([]);
    expect(readSlideFile("docs/slide-courses/clear-team-check-ins.slides.json").course).toEqual(written.course);
  });
});

describe("the designs built on a photograph", () => {
  it.each(DESIGN_IDS.map(id => [id]))("%s keeps every placeholder on the slide, and has a name", id => {
    for (const { role, box } of DESIGNS[id as DesignId].placeholders) {
      expect(box.x + box.w <= STAGE.w && box.y + box.h <= STAGE.h && box.x >= 0 && box.y >= 0, `${id}: ${role}`).toBe(true);
    }
    expect(DESIGNS[id as DesignId].name).toMatch(/\S/);
  });

  it("open a section on a photograph as wide as the slide, with the title under it", () => {
    const at = Object.fromEntries(DESIGNS.opener.placeholders.map(entry => [entry.role, entry.box]));
    expect(at.picture).toMatchObject({ x: 0, y: 0, w: STAGE.w });
    expect(at.title.y).toBeGreaterThanOrEqual(at.picture.y + at.picture.h);
    expect(at.subtitle.y).toBeGreaterThanOrEqual(at.title.y + at.title.h);
  });

  it("set words beside a photograph as tall as the slide, and stop the title bar where it starts", () => {
    const at = Object.fromEntries(DESIGNS["text-and-photo"].placeholders.map(entry => [entry.role, entry.box]));
    expect(at.picture).toMatchObject({ y: 0, h: STAGE.h });
    expect(at.picture.x + at.picture.w).toBe(STAGE.w);
    expect(at.title.x + at.title.w).toBe(at.picture.x);
    expect(at.body.x + at.body.w).toBeLessThan(at.picture.x);
  });

  it("take a slide's own picture and words into their places when its design changes", () => {
    let course = newCourse("A", options());
    course = ok(apply(course, { do: "add-media", item: { kind: "picture", src: "/images/home/featured-leadership.webp", type: "image/webp", bytes: 94598, width: 1200, height: 800, alt: "Colleagues talk." } }, options())).course;
    course = ok(apply(course, { do: "add-slide", design: "text-and-picture" }, options())).course;
    const slide = course.sections[0].slides[1].id;
    course = ok(apply(course, { do: "add-object", slide, kind: "picture", media: course.media[0].id }, options())).course;
    const picture = findSlide(course, slide)!.slide.objects.find(object => object.kind === "picture")!;
    expect(picture.role).toBe("picture");
    for (const design of ["text-and-photo", "opener"] as const) {
      const changed = findSlide(ok(apply(course, { do: "change-design", slides: [slide], design }, options())).course, slide)!.slide;
      expect(changed.design).toBe(design);
      expect(changed.objects.find(object => object.id === picture.id)!.box).toEqual(DESIGNS[design].placeholders.find(entry => entry.role === "picture")!.box);
    }
  });
});

describe("the designs built on fields of colour", () => {
  const FIELDS = ["words-on-navy", "photo-and-list", "photo-across", "two-halves", "key-point", "statement"] as const;
  const place = (design: DesignId, role: string) => DESIGNS[design].placeholders.find(entry => entry.role === role)!;

  it.each(FIELDS.map(id => [id]))("%s leaves no bare white page under its title", id => {
    const design = DESIGNS[id];
    const filled = design.placeholders.filter(entry => entry.kind === "picture" || (entry.kind === "shape" && entry.fill)).map(entry => entry.box);
    const bare: string[] = [];
    for (let x = 20; x < STAGE.w; x += 40) for (let y = 132; y < STAGE.h; y += 28) {
      if (!filled.some(box => x > box.x && x < box.x + box.w && y > box.y && y < box.y + box.h)) bare.push(`${x},${y}`);
    }
    if (design.background === "white") expect(bare).toEqual([]);
  });

  it("start their fields where the title bar ends, and run them to the slide's edges", () => {
    for (const id of FIELDS.filter(name => name !== "statement")) {
      const bar = place(id, "title").box;
      expect(bar, id).toMatchObject({ x: 0, y: 0, w: STAGE.w });
      const boxes = DESIGNS[id].placeholders.filter(entry => entry.kind === "picture" || entry.kind === "shape").map(entry => entry.box);
      expect(Math.min(...boxes.map(box => box.y)), id).toBe(bar.h);
      for (const box of boxes) expect(box.x === 0 || box.x + box.w === STAGE.w, `${id}: ${JSON.stringify(box)}`).toBe(true);
    }
  });

  it("put a slide's own words on the field when its design changes, and take them off again", () => {
    let course = newCourse("A", options());
    course = ok(apply(course, { do: "add-slide", design: "title-and-text" }, options())).course;
    const slide = course.sections[0].slides[1].id;
    const words = findSlide(course, slide)!.slide.objects.find(object => object.role === "body")!;
    course = ok(apply(course, { do: "set-words", slide, object: words.id, text: "Our own words." }, options())).course;
    const change = (from: SlideCourse, design: DesignId) => ok(apply(from, { do: "change-design", slides: [slide], design }, options())).course;
    const body = (from: SlideCourse) => findSlide(from, slide)!.slide.objects.find(object => object.id === words.id)!;

    const field = change(course, "words-on-navy");
    expect(body(field)).toMatchObject({ kind: "shape", shape: "rectangle", fill: "navy", role: "body", ruled: true, box: place("words-on-navy", "body").box, paragraphs: [{ runs: [{ text: "Our own words." }] }] });
    const back = change(field, "title-and-text");
    expect(body(back)).toEqual({ ...body(course), box: place("title-and-text", "body").box });
  });

  it("keep a size the author chose, and drop one that came with the design", () => {
    let course = newCourse("A", options());
    course = ok(apply(course, { do: "add-slide", design: "statement" }, options())).course;
    const slide = course.sections[0].slides[1].id;
    const sentence = findSlide(course, slide)!.slide.objects.find(object => object.role === "body")!;
    expect(sentence).toMatchObject({ kind: "text", size: place("statement", "body").size });
    const change = (from: SlideCourse, design: DesignId) => ok(apply(from, { do: "change-design", slides: [slide], design }, options())).course;
    const body = (from: SlideCourse) => findSlide(from, slide)!.slide.objects.find(object => object.id === sentence.id)!;
    expect(body(change(course, "title-and-text"))).toHaveProperty("size", place("title-and-text", "body").size);
    const chosen = ok(apply(course, { do: "edit-object", slide, object: sentence.id, patch: { size: 64 } }, options())).course;
    expect(body(change(chosen, "title-and-text"))).toHaveProperty("size", 64);
  });

  it("start their words large enough to hold a slide, and share its height among the lines where a design is for several", () => {
    for (const id of DESIGN_IDS) for (const entry of DESIGNS[id].placeholders) {
      // An opening photograph runs across the slide, with its title and one short line under it.
      if ((entry.kind !== "text" && entry.kind !== "shape") || id === "opener") continue;
      const size = entry.size === "large" ? TEXT_UNITS.large : entry.size ?? TEXT_UNITS.body;
      expect(size, `${id}: ${entry.name}`).toBeGreaterThanOrEqual(TEXT_UNITS.large);
      if (entry.kind === "text" && (entry.role === "body" || entry.role === "second") && id !== "statement") expect(entry.ruled, `${id}: ${entry.name}`).toBe(true);
    }
  });

  it("start a new slide with its fields in place, and list their starter words until they are replaced", () => {
    let course = newCourse("A", options());
    course = ok(apply(course, { do: "add-slide", design: "two-halves" }, options())).course;
    const slide = course.sections[0].slides[1];
    expect(slide.objects.map(object => object.kind)).toEqual(["title", "shape", "shape"]);
    const items = runChecks(course).filter(item => item.kind === "starter" && item.target.slide === slide.id);
    expect(new Set(items.map(item => item.target.object))).toEqual(new Set(slide.objects.slice(1).map(object => object.id)));
  });
});

describe("the contrast check", () => {
  const slideWith = (objects: SlideObject[]): SlideCourse => {
    let course = newCourse("A", options());
    course = ok(apply(course, { do: "add-slide", design: "title-and-text" }, options())).course;
    course.sections[0].slides[1].objects = objects;
    return course;
  };
  const title: SlideObject = { kind: "title", id: "titleobject", name: "Title", role: "title", box: { x: 0, y: 0, w: 1280, h: 112 } };
  const contrast = (objects: SlideObject[]) => runChecks(slideWith(objects)).filter(item => item.kind === "contrast");

  it("measures words set over the title bar against the bar", () => {
    const over: SlideObject = { kind: "text", id: "overthebar1", name: "Place", box: { x: 900, y: 32, w: 300, h: 48 }, paragraphs: [{ style: "body", runs: [{ text: "Part 2 of 4" }] }] };
    const found = contrast([title, over]);
    expect(found).toHaveLength(1);
    expect(found[0].words).toContain(" on the title bar, the contrast of the words is ");
    expect(contrast([title, { ...over, box: { ...over.box, y: 200 } }])).toEqual([]);
  });

  it("knows how large a shape's words are", () => {
    // Ink on green is too low at any size: what the check asks for shows which size it saw.
    const shape = (size?: number): SlideObject => ({ kind: "shape", id: "sizedshape1", name: "Mark", shape: "rectangle", box: { x: 80, y: 200, w: 400, h: 200 }, ...(size ? { size } : {}), paragraphs: [{ style: "body", runs: [{ text: "90%" }] }] });
    const behind: SlideObject = { kind: "shape", id: "behindshape", name: "Plate", shape: "rectangle", fill: "green", box: { x: 60, y: 180, w: 460, h: 260 } };
    const need = (objects: SlideObject[]) => contrast(objects)[0]?.words.match(/at least ([\d.]+) to 1/)?.[1];
    expect(need([title, behind, shape()])).toBe("4.5");
    expect(need([title, behind, shape(88)])).toBe("3");
  });
});

describe("changing it in the builder", () => {
  const start = () => {
    let course = newCourse("A", options());
    course = ok(apply(course, { do: "add-slide", design: "title-and-text" }, options())).course;
    const slide = course.sections[0].slides[1].id;
    const text = ok(apply(course, { do: "add-object", slide, kind: "text" }, options()));
    const shape = ok(apply(text.course, { do: "add-object", slide, kind: "shape" }, options()));
    return { course: shape.course, slide, text: text.created!, shape: shape.created! };
  };
  const object = (course: SlideCourse, slide: string, id: string) => locate(findSlide(course, slide)!.slide, id)!.object;

  it("sets each drawing field on the kind that has it, and takes it away again", () => {
    const { slide, text, shape, ...rest } = start();
    let course = rest.course;
    const edit = (id: string, patch: ObjectPatch) => { course = ok(apply(course, { do: "edit-object", slide, object: id, patch }, options())).course; };
    edit(text, { ruled: true, start: 4 });
    expect(object(course, slide, text)).toMatchObject({ ruled: true, start: 4 });
    edit(text, { ruled: false, start: null });
    expect(object(course, slide, text)).not.toHaveProperty("ruled");
    expect(object(course, slide, text)).not.toHaveProperty("start");
    edit(shape, { shape: "arrow", stroke: 2, dashed: true, direction: "down", size: 40, align: "center" });
    expect(object(course, slide, shape)).toMatchObject({ shape: "arrow", stroke: 2, dashed: true, direction: "down", size: 40, align: "center" });
    edit(shape, { stroke: null, dashed: false, direction: null, size: null, align: null });
    for (const key of ["stroke", "dashed", "direction", "size", "align"]) expect(object(course, slide, shape)).not.toHaveProperty(key);
    for (const id of [text, shape]) {
      edit(id, { ruled: true, start: 2, marks: "box" });
      expect(object(course, slide, id)).toMatchObject({ ruled: true, start: 2, marks: "box" });
      edit(id, { ruled: false, start: null, marks: null });
      for (const key of ["ruled", "start", "marks"]) expect(object(course, slide, id)).not.toHaveProperty(key);
    }
  });

  it("refuses a drawing field on a kind that does not have it, and a number out of range", () => {
    const { course, slide, text, shape } = start();
    const refused = (change: Change) => { const result = apply(course, change, options()); expect(result.ok).toBe(false); };
    refused({ do: "edit-object", slide, object: text, patch: { stroke: 2 } });
    refused({ do: "edit-object", slide, object: text, patch: { fill: "navy" } });
    refused({ do: "edit-object", slide, object: shape, patch: { stroke: 40 } });
    refused({ do: "edit-object", slide, object: text, patch: { start: 0 } });
  });

  /** The Properties tab, drawn for one selected object. */
  function fields(course: SlideCourse, slideId: string, id: string): string {
    const host = memoryHost();
    const nothing = () => undefined;
    const api = {
      course, slide: findSlide(course, slideId)!.slide, selection: [id], select: nothing, editingPanel: null, setEditingPanel: nothing, hiddenWhileEditing: new Set(), toggleHidden: nothing,
      change: () => null, typed: () => null, done: nothing, announce: nothing, openSlide: nothing, host, media: undefined,
      numbers: false, setNumbers: nothing, narrationTarget: "", setNarrationTarget: nothing,
    } as unknown as EditorApi;
    return renderToStaticMarkup(<SidePanel api={api} tab="properties" setTab={nothing} order={[]} />);
  }
  /** The value a field shows: a select's chosen option in words, or whether a box is ticked. */
  function shown(html: string, label: string): string | boolean | undefined {
    const id = [...html.matchAll(/<label for="([^"]+)">([^<]*)<\/label>/g)].find(found => found[2] === label)?.[1];
    if (!id) return undefined;
    const at = html.indexOf(`id="${id}"`);
    const tag = html.slice(html.lastIndexOf("<", at), html.indexOf(">", at) + 1);
    if (tag.startsWith("<input")) return /type="checkbox"/.test(tag) ? /checked/.test(tag) : /value="([^"]*)"/.exec(tag)?.[1];
    const list = html.slice(at, html.indexOf("</select>", at));
    return /<option value="[^"]*" selected="">([^<]*)</.exec(list)?.[1];
  }
  const P = WORDS.properties;

  it("shows a text's size in units, its lines between rows, and the first number of a numbered list", () => {
    const { course, slide, text } = start();
    expect(shown(fields(course, slide, text), P.size)).toBe(P.sizes.body);
    expect(shown(fields(course, slide, text), P.ruled)).toBe(false);
    expect(shown(fields(course, slide, text), P.firstNumber)).toBeUndefined();
    const made = object(course, slide, text);
    if (made.kind !== "text") throw new Error("text expected");
    Object.assign(made, { size: 40, ruled: true, start: 3, paragraphs: [{ style: "numbered", runs: [{ text: "Third" }] }] });
    expect(shown(fields(course, slide, text), P.size)).toBe(P.sizeUnits(40));
    expect(shown(fields(course, slide, text), P.ruled)).toBe(true);
    expect(shown(fields(course, slide, text), P.firstNumber)).toBe("3");
    // A size the list does not offer still shows as it is.
    Object.assign(made, { size: 37 });
    expect(shown(fields(course, slide, text), P.size)).toBe(P.sizeUnits(37));
  });

  it("offers a shape with words the same rows as a text: lines between them, a first number, and boxes to tick", () => {
    const { course, slide, shape } = start();
    const made = object(course, slide, shape);
    if (made.kind !== "shape") throw new Error("shape expected");
    delete made.paragraphs;
    expect(shown(fields(course, slide, shape), P.ruled)).toBeUndefined();
    Object.assign(made, { fill: "navy", paragraphs: [{ style: "list", runs: [{ text: "One" }] }] });
    expect(shown(fields(course, slide, shape), P.ruled)).toBe(false);
    expect(shown(fields(course, slide, shape), P.boxes)).toBeUndefined();
    Object.assign(made, { ruled: true });
    expect(shown(fields(course, slide, shape), P.ruled)).toBe(true);
    expect(shown(fields(course, slide, shape), P.boxes)).toBe(false);
    Object.assign(made, { marks: "box" });
    expect(shown(fields(course, slide, shape), P.boxes)).toBe(true);
    Object.assign(made, { paragraphs: [{ style: "numbered", runs: [{ text: "Third" }] }], start: 3 });
    expect(shown(fields(course, slide, shape), P.boxes)).toBeUndefined();
    expect(shown(fields(course, slide, shape), P.firstNumber)).toBe("3");
  });

  it("shows how a shape's line is drawn, which way an arrow points, and the size of a shape's words when it has some", () => {
    const { course, slide, shape } = start();
    const made = object(course, slide, shape);
    if (made.kind !== "shape") throw new Error("shape expected");
    delete made.paragraphs;
    Object.assign(made, { shape: "rectangle" });
    let html = fields(course, slide, shape);
    expect(shown(html, P.stroke)).toBe(P.strokeUsual);
    expect(shown(html, P.dashed)).toBe(false);
    expect(shown(html, P.direction)).toBeUndefined();
    expect(shown(html, P.size)).toBeUndefined();
    Object.assign(made, { shape: "arrow", stroke: 2, dashed: true, direction: "up" });
    html = fields(course, slide, shape);
    expect(shown(html, P.shape)).toBe(SHAPE_NAMES.arrow);
    expect(shown(html, P.stroke)).toBe(P.sizeUnits(2));
    expect(shown(html, P.dashed)).toBe(true);
    expect(shown(html, P.direction)).toBe(P.directions.up);
    Object.assign(made, { shape: "circle", size: 88, align: "center", paragraphs: [{ style: "body", runs: [{ text: "90%" }] }] });
    html = fields(course, slide, shape);
    expect(shown(html, P.size)).toBe(P.sizeUnits(88));
    expect(shown(html, P.align)).toBe(P.aligns.center);
  });
});
