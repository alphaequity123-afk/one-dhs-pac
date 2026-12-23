import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { automaticOrder, byPosition, checkReadingOrder, effectiveOrder, isReachable, orderDistance, panelsOpenedBy } from "../lib/slides/reading-order";
import type { Panel, Slide, SlideCourse, SlideObject } from "../lib/slides/schema";

const at = (id: string, x: number, y: number, extra: Partial<SlideObject> = {}): SlideObject =>
  ({ id, name: id, kind: "text", box: { x, y, w: 100, h: 50 }, paragraphs: [{ style: "body", runs: [{ text: id }] }], ...extra }) as SlideObject;
const button = (id: string, x: number, y: number, panel: string): SlideObject =>
  ({ id, name: id, kind: "button", label: id, style: "primary", box: { x, y, w: 200, h: 80 }, when: [{ then: [{ do: "show-panel", panel }] }] });
const panel = (id: string, objects: SlideObject[]): Panel => ({ id, name: id, kind: "panel", heading: id, area: { x: 0, y: 0, w: 1280, h: 720 }, objects });

describe("automatic reading order", () => {
  it("reads top to bottom, then left to right, with a 24-unit row tolerance", () => {
    const objects = [at("right", 700, 110), at("left", 80, 100), at("below", 80, 300), at("lower", 700, 125)];
    expect(byPosition(objects).map(o => o.id)).toEqual(["left", "right", "lower", "below"]);
    // 25 units apart is a new row.
    expect(byPosition([at("b", 10, 125), at("a", 500, 100)]).map(o => o.id)).toEqual(["a", "b"]);
  });

  it("puts a panel's objects directly after the first button that opens it, and leaves out skipped objects", () => {
    const slide = {
      objects: [
        at("title", 0, 0),
        button("open", 80, 400, "more"),
        { id: "decor", name: "decor", kind: "shape", shape: "rectangle", fill: "pale", box: { x: 0, y: 200, w: 10, h: 10 } } as SlideObject,
        at("after", 80, 600),
        button("again", 600, 600, "more"),
        at("skipped", 80, 650, { reading: "skip" }),
        { id: "pic", name: "pic", kind: "picture", media: "m1", fit: "fit", decorative: true, box: { x: 0, y: 300, w: 10, h: 10 } } as SlideObject,
      ],
      panels: [panel("more", [at("p2", 700, 300), at("p1", 700, 200)]), panel("orphan", [at("o1", 0, 0)])],
    };
    expect(automaticOrder(slide)).toEqual(["title", "open", "p1", "p2", "after", "again", "o1"]);
    expect(panelsOpenedBy(slide.objects[1])).toEqual(["more"]);
  });

  it("follows a picture's media item when the picture does not say whether it is decorative", () => {
    const picture = { id: "pic", name: "pic", kind: "picture", media: "m1", fit: "fit", box: { x: 0, y: 0, w: 10, h: 10 } } as SlideObject;
    expect(isReachable(picture, () => ({ decorative: true }))).toBe(false);
    expect(isReachable(picture, () => ({ alt: "A photo." }))).toBe(true);
    expect(isReachable({ ...picture, alt: "Own words." } as SlideObject, () => ({ decorative: true }))).toBe(true);
    expect(isReachable({ id: "s", name: "s", kind: "shape", shape: "circle", description: "A marker.", box: { x: 0, y: 0, w: 1, h: 1 } } as SlideObject)).toBe(true);
  });
});

describe("an author's own order", () => {
  const slide = { objects: [at("a", 0, 0), at("b", 0, 100), at("c", 0, 200)], panels: [] };

  it("must list every reachable object exactly once", () => {
    expect(checkReadingOrder(slide, ["c", "b", "a"])).toEqual({ missing: [], extra: [], repeated: [] });
    expect(checkReadingOrder(slide, ["a", "b", "b", "zz"])).toEqual({ missing: ["c"], extra: ["zz"], repeated: ["b"] });
  });

  it("is used when complete, and the automatic order otherwise", () => {
    expect(effectiveOrder({ ...slide, readingOrder: ["c", "a", "b"] })).toEqual(["c", "a", "b"]);
    expect(effectiveOrder({ ...slide, readingOrder: ["c", "a"] })).toEqual(["a", "b", "c"]);
  });

  it("measures how far it is from the automatic order", () => {
    expect(orderDistance(["a", "b", "c", "d"], ["a", "b", "c", "d"])).toBe(0);
    expect(orderDistance(["d", "c", "b", "a"], ["a", "b", "c", "d"])).toBe(1);
    expect(orderDistance(["b", "a", "c", "d"], ["a", "b", "c", "d"])).toBeGreaterThan(0);
  });

  it("matches the example course's own order on the slide that has one", () => {
    const course: SlideCourse = JSON.parse(readFileSync("tests/fixtures/slides/example.slides.json", "utf8")).course;
    const look: Slide = course.sections[0].slides[2];
    expect(checkReadingOrder(look, look.readingOrder!)).toEqual({ missing: [], extra: [], repeated: [] });
    expect(automaticOrder(look)).not.toEqual(look.readingOrder);
    // The decorative backing shape is never read.
    expect(automaticOrder(look)).not.toContain("l3backing1");
  });
});
