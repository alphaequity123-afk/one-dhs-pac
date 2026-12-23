/**
 * The Slide builder's change function (lib/slides/draft.ts): every change keeps the course valid, a change that would
 * break the format is refused with a plain message and changes nothing, and Undo and Redo keep 200 labelled steps.
 * Also the canvas's snapping and resizing arithmetic (lib/slides/layout.ts).
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  allSlides, apply, fileText, findSlide, HISTORY_LIMIT, locate, mediaName, mediaNames, mediaUse, newCourse, openCourse, record, redo, seal, startHistory, undo,
  type Applied, type Change,
} from "../lib/slides/draft";
import { resizeFrom, snapMove } from "../lib/slides/layout";
import { checkSlideCourse, type SlideCourse, type SlideObject } from "../lib/slides/schema";
import { effectiveOrder } from "../lib/slides/reading-order";

const example = (JSON.parse(readFileSync(new URL("./fixtures/slides/example.slides.json", import.meta.url), "utf8")) as { course: SlideCourse }).course;

/** A repeatable random source, so new ids are the same on every run. */
function seeded(seed = 7) {
  let s = seed;
  return (limit: number) => { s = (s * 1103515245 + 12345) % 2147483648; return s % limit; };
}
const options = () => ({ random: seeded(), used: new Set<string>() });

function ok(result: Applied): Extract<Applied, { ok: true }> {
  if (!result.ok) throw new Error(`Refused: ${result.problem}`);
  expect(checkSlideCourse(result.course).ok).toBe(true);
  return result;
}
function refused(course: SlideCourse, change: Change): string {
  const before = JSON.stringify(course);
  const result = apply(course, change, options());
  expect(result.ok).toBe(false);
  expect(JSON.stringify(course)).toBe(before);
  return (result as { problem: string }).problem;
}
const object = (course: SlideCourse, slideId: string, objectId: string) => locate(findSlide(course, slideId)!.slide, objectId)!.object;

describe("a new course", () => {
  it("is valid, with one section and a title slide that shows the course title", () => {
    const course = newCourse("Planning with care", options());
    expect(checkSlideCourse(course).ok).toBe(true);
    expect(course.slug).toBe("planning-with-care");
    expect(course.sections).toHaveLength(1);
    const [slide] = course.sections[0].slides;
    expect(slide.title).toBe("Planning with care");
    expect(slide.design).toBe("title");
    expect(slide.objects.map(o => o.kind)).toEqual(["title", "text"]);
    expect(course.nextNumber).toBe(2);
  });

  it("writes the same file text after opening it again", () => {
    const text = fileText(example);
    const opened = openCourse(text);
    expect(opened.ok).toBe(true);
    if (opened.ok) expect(fileText(opened.course)).toBe(text);
    expect(openCourse("not a course").ok).toBe(false);
    expect(openCourse({ format: "slide-course", version: 9, course: {} }).ok).toBe(false);
  });
});

describe("slides and sections", () => {
  it("adds a slide by design after another, with its placeholders and the next number", () => {
    const course = newCourse("A", options());
    const first = course.sections[0].slides[0].id;
    const result = ok(apply(course, { do: "add-slide", design: "title-and-text", after: first }, options()));
    const added = findSlide(result.course, result.created!)!;
    expect(added.l).toBe(1);
    expect(added.slide.number).toBe(2);
    expect(result.course.nextNumber).toBe(3);
    expect(added.slide.objects.map(o => [o.kind, o.role])).toEqual([["title", "title"], ["text", "body"]]);
    expect(result.label).toBe("Added slide “New slide” (Title and text)");
    expect(course.sections[0].slides).toHaveLength(1);
  });

  it("renames, duplicates with new ids and numbers, moves and deletes slides", () => {
    let course = example;
    const ids = allSlides(course).map(s => s.id);
    course = ok(apply(course, { do: "rename-slide", slide: ids[1], title: "A new name" }, options())).course;
    expect(findSlide(course, ids[1])!.slide.title).toBe("A new name");
    expect(refused(course, { do: "rename-slide", slide: ids[1], title: "   " })).toMatch(/Write some words/);

    const copy = ok(apply(course, { do: "duplicate-slides", slides: [ids[2]] }, options()));
    const made = findSlide(copy.course, copy.created!)!;
    const original = findSlide(copy.course, ids[2])!;
    expect(made.l).toBe(original.l + 1);
    expect(made.slide.number).toBe(course.nextNumber);
    expect(made.slide.title).toBe(`${original.slide.title} (copy)`);
    const originalIds = new Set(JSON.stringify(original.slide).match(/"id":"[a-z0-9]+"/g));
    for (const found of JSON.stringify(made.slide).match(/"id":"[a-z0-9]+"/g)!) expect(originalIds.has(found)).toBe(false);
    // Its buttons open its own panels.
    const button = made.slide.objects.find(o => o.kind === "button" && o.when.some(r => r.then.some(a => a.do === "show-panel")));
    if (button && button.kind === "button") {
      const target = button.when[0].then.find(a => a.do === "show-panel");
      expect(made.slide.panels.some(p => target && "panel" in target && p.id === target.panel)).toBe(true);
    }

    const flat = (c: SlideCourse) => allSlides(c).map(s => s.id);
    const down = ok(apply(course, { do: "move-slides", slides: [ids[0]], by: 1 }, options()));
    expect(flat(down.course).slice(0, 2)).toEqual([ids[1], ids[0]]);
    expect(refused(course, { do: "move-slides", slides: [ids[0]], by: -1 })).toMatch(/Nothing was changed/);

    const gone = ok(apply(course, { do: "delete-slides", slides: [ids[1]] }, options()));
    expect(flat(gone.course)).not.toContain(ids[1]);
    expect(gone.label).toMatch(/Undo is available/);
  });

  it("refuses to leave a section empty, and removes actions that went to a deleted slide", () => {
    let course = newCourse("A", options());
    course = ok(apply(course, { do: "add-section", title: "Second" }, options())).course;
    const [first, second] = course.sections;
    expect(refused(course, { do: "delete-slides", slides: [second.slides[0].id] })).toMatch(/would have no slides left/);
    expect(refused(course, { do: "move-slides-to-section", slides: [first.slides[0].id], section: second.id })).toMatch(/First section/);
    course = ok(apply(course, { do: "add-slide", design: "blank", section: second.id }, options())).course;
    const target = course.sections[1].slides[1].id;
    // A button on the first slide that goes to the new slide.
    let result = ok(apply(course, { do: "add-object", slide: first.slides[0].id, kind: "button" }, options()));
    course = ok(apply(result.course, { do: "button-action", slide: first.slides[0].id, object: result.created!, action: { do: "go-to", slide: target } }, options())).course;
    result = ok(apply(course, { do: "delete-slides", slides: [target] }, options()));
    expect(result.label).toMatch(/1 action that went to it/);
    const button = object(result.course, first.slides[0].id, object(course, first.slides[0].id, course.sections[0].slides[0].objects.at(-1)!.id).id);
    expect(button.kind === "button" && button.when).toEqual([]);
    expect(refused(newCourse("B", options()), { do: "delete-section", section: course.sections[0].id })).toMatch(/no longer there|at least one section/);
  });

  it("moves slides to another section, renames, moves and deletes sections", () => {
    let course = newCourse("A", options());
    course = ok(apply(course, { do: "add-slide", design: "summary" }, options())).course;
    course = ok(apply(course, { do: "add-section", title: "Later" }, options())).course;
    const moving = course.sections[0].slides[1].id;
    course = ok(apply(course, { do: "move-slides-to-section", slides: [moving], section: course.sections[1].id }, options())).course;
    expect(course.sections[1].slides.at(-1)!.id).toBe(moving);
    course = ok(apply(course, { do: "rename-section", section: course.sections[1].id, title: "Closing" }, options())).course;
    course = ok(apply(course, { do: "move-section", section: course.sections[1].id, by: -1 }, options())).course;
    expect(course.sections[0].title).toBe("Closing");
    const deleted = ok(apply(course, { do: "delete-section", section: course.sections[0].id }, options()));
    expect(deleted.course.sections).toHaveLength(1);
  });

  it("changes design with objects following their roles, resets to design and sets the background", () => {
    let course = newCourse("A", options());
    course = ok(apply(course, { do: "add-slide", design: "title-and-text" }, options())).course;
    const slide = course.sections[0].slides[1];
    const changed = ok(apply(course, { do: "change-design", slides: [slide.id], design: "two-columns" }, options()));
    const after = findSlide(changed.course, slide.id)!.slide;
    expect(after.design).toBe("two-columns");
    expect(after.objects.find(o => o.role === "body")!.box).toEqual({ x: 80, y: 184, w: 536, h: 480 });
    expect(after.objects.some(o => o.role === "second")).toBe(false);
    const reset = ok(apply(changed.course, { do: "reset-design", slide: slide.id }, options()));
    expect(findSlide(reset.course, slide.id)!.slide.objects.some(o => o.role === "second")).toBe(true);
    const navy = ok(apply(course, { do: "set-background", slide: slide.id, background: "navy" }, options()));
    expect(findSlide(navy.course, slide.id)!.slide.background).toBe("navy");
  });
});

describe("objects", () => {
  const start = () => {
    let course = newCourse("A", options());
    course = ok(apply(course, { do: "add-slide", design: "title-and-text" }, options())).course;
    course = ok(apply(course, { do: "add-media", item: { kind: "picture", src: "/images/welcome/opening-dsd.webp", type: "image/webp", bytes: 36784, width: 1496, height: 825, alt: "The DHS logo above a navy band." } }, options())).course;
    return { course, slide: course.sections[0].slides[1].id, media: course.media[0].id };
  };

  it("adds every kind, and refuses a second title", () => {
    const { course, slide, media } = start();
    let next = course;
    for (const kind of ["text", "shape", "button", "cards"] as const) {
      const result = ok(apply(next, { do: "add-object", slide, kind }, options()));
      expect(object(result.course, slide, result.created!).kind).toBe(kind);
      next = result.course;
    }
    const picture = ok(apply(next, { do: "add-object", slide, kind: "picture", media }, options()));
    const made = object(picture.course, slide, picture.created!);
    expect(made.kind === "picture" && made.media).toBe(media);
    expect(refused(next, { do: "add-object", slide, kind: "title" })).toMatch(/one title/);
  });

  it("moves, nudges and resizes with announcements, and refuses a box off the slide", () => {
    const { course, slide, media } = start();
    const added = ok(apply(course, { do: "add-object", slide, kind: "picture", media }, options()));
    const id = added.created!;
    const box = object(added.course, slide, id).box;
    const moved = ok(apply(added.course, { do: "nudge", slide, objects: [id], dx: 10, dy: 0 }, options()));
    expect(moved.label).toBe(`Picture 1 moved to ${box.x + 10}, ${box.y}`);
    const grown = ok(apply(moved.course, { do: "resize-by", slide, objects: [id], dw: -10, dh: 0 }, options()));
    expect(grown.label).toBe(`Picture 1 resized to ${box.w - 10} by ${box.h}`);
    const placed = ok(apply(grown.course, { do: "place", slide, boxes: { [id]: { x: 128, y: 96, w: 400, h: 240 } } }, options()));
    expect(placed.label).toBe("Picture 1 resized to 400 by 240");
    expect(ok(apply(placed.course, { do: "place", slide, boxes: { [id]: { x: 136, y: 96, w: 400, h: 240 } } }, options())).label).toBe("Picture 1 moved to 136, 96");
    const problem = refused(placed.course, { do: "place", slide, boxes: { [id]: { x: 1300, y: 96, w: 400, h: 240 } } });
    expect(problem).toBe("X can be from 0 to 880 so the object stays on the slide. Nothing was changed.");
    expect(refused(placed.course, { do: "place", slide, boxes: { [id]: { x: 10.5, y: 96, w: 400, h: 240 } } })).toMatch(/whole numbers/);
    // At the edge, a nudge says so and changes nothing.
    const edge = ok(apply(placed.course, { do: "place", slide, boxes: { [id]: { x: 0, y: 96, w: 400, h: 240 } } }, options()));
    expect(refused(edge.course, { do: "nudge", slide, objects: [id], dx: -1, dy: 0 })).toBe("Picture 1 is already at the edge.");
  });

  it("keeps a button tall enough, and a locked object where it is", () => {
    const { course, slide } = start();
    const added = ok(apply(course, { do: "add-object", slide, kind: "button" }, options()));
    const id = added.created!;
    const box = object(added.course, slide, id).box;
    expect(refused(added.course, { do: "place", slide, boxes: { [id]: { ...box, h: 40 } } })).toMatch(/at least 66 units tall/);
    const locked = ok(apply(added.course, { do: "edit-object", slide, object: id, patch: { locked: true } }, options()));
    expect(refused(locked.course, { do: "nudge", slide, objects: [id], dx: 1, dy: 0 })).toMatch(/is locked/);
  });

  it("duplicates with actions, restacks and deletes with the actions that used it", () => {
    let { course, slide } = start();
    let result = ok(apply(course, { do: "add-panel", slide, kind: "panel" }, options()));
    const panel = result.created!;
    result = ok(apply(result.course, { do: "panel-opened-by", slide, panel, button: "new" }, options()));
    const button = result.created!;
    course = result.course;
    const copy = ok(apply(course, { do: "duplicate-objects", slide, objects: [button] }, options()));
    const made = object(copy.course, slide, copy.select![0]);
    expect(made.kind === "button" && made.when).toEqual([{ then: [{ do: "show-panel", panel }] }]);
    expect(made.name).toBe(`${object(course, slide, button).name} copy`);
    const ids = (c: SlideCourse) => findSlide(c, slide)!.slide.objects.map(o => o.id);
    const back = ok(apply(copy.course, { do: "restack", slide, object: made.id, to: "back" }, options()));
    expect(ids(back.course).indexOf(made.id)).toBe(ids(copy.course).indexOf(made.id) - 1);
    expect(refused(course, { do: "restack", slide, object: ids(course).at(-1)!, to: "forward" })).toMatch(/Nothing was changed/);
    // A button that shows an object loses that action when the object goes.
    const text = ok(apply(course, { do: "add-object", slide, kind: "text" }, options()));
    const shows: SlideObject = { kind: "button", id: "showsbutton1", name: "Show it", box: { x: 80, y: 600, w: 240, h: 72 }, label: "Show", style: "primary", when: [{ then: [{ do: "show", object: text.created! }] }] };
    const withShow = structuredClone(text.course);
    findSlide(withShow, slide)!.slide.objects.push(shows);
    const deleted = ok(apply(withShow, { do: "delete-objects", slide, objects: [text.created!] }, options()));
    expect(deleted.label).toBe("Deleted Text 2, and 1 action that used it. Undo is available");
    expect(object(deleted.course, slide, "showsbutton1").kind === "button" && (object(deleted.course, slide, "showsbutton1") as { when: unknown[] }).when).toEqual([]);
  });

  it("edits every field each kind has, and refuses fields a kind does not have", () => {
    const { course, slide, media } = start();
    let next = course;
    const add = (kind: "text" | "shape" | "button" | "cards" | "picture") => {
      const result = ok(apply(next, { do: "add-object", slide, kind, media }, options()));
      next = result.course;
      return result.created!;
    };
    const text = add("text"), shape = add("shape"), button = add("button"), cards = add("cards"), picture = add("picture");
    const edit = (objectId: string, patch: Record<string, unknown>) => { next = ok(apply(next, { do: "edit-object", slide, object: objectId, patch }, options())).course; };
    edit(text, { size: "large", align: "center", name: "Lead words", startHidden: true, skip: true });
    edit(shape, { shape: "rounded", fill: "navy", outline: "green", description: "A navy box" });
    edit(button, { label: "Read more", style: "secondary" });
    edit(cards, { prompt: "Turn each card." });
    edit(picture, { fit: "fit", focus: "50% 20%", alt: "The logo.", decorative: true });
    expect(object(next, slide, text)).toMatchObject({ size: "large", align: "center", name: "Lead words", startHidden: true, reading: "skip" });
    expect(object(next, slide, shape)).toMatchObject({ shape: "rounded", fill: "navy", outline: "green", description: "A navy box" });
    expect(object(next, slide, picture)).toMatchObject({ fit: "fit", focus: "50% 20%", alt: "The logo.", decorative: true });
    edit(text, { skip: false, startHidden: false });
    expect(object(next, slide, text)).not.toHaveProperty("reading");
    expect(refused(next, { do: "edit-object", slide, object: text, patch: { label: "No" } })).toMatch(/Nothing was changed/);
    expect(refused(next, { do: "edit-object", slide, object: picture, patch: { focus: "middle" } })).toMatch(/two percentages/);

    next = ok(apply(next, { do: "set-paragraph", slide, object: text, index: 0, style: "heading", text: "A **bold** and *quiet* [link](/learn)" }, options())).course;
    const words = object(next, slide, text);
    expect(words.kind === "text" && words.paragraphs[0]).toEqual({ style: "heading", runs: [{ text: "A " }, { text: "bold", strong: true }, { text: " and " }, { text: "quiet", em: true }, { text: " " }, { text: "link", href: "/learn" }] });
    next = ok(apply(next, { do: "add-paragraph", slide, object: text, after: 0 }, options())).course;
    next = ok(apply(next, { do: "remove-paragraph", slide, object: text, index: 1 }, options())).course;
    expect(refused(next, { do: "remove-paragraph", slide, object: text, index: 0 })).toMatch(/Nothing was changed/);
    expect(refused(next, { do: "set-paragraph", slide, object: text, index: 0, text: "[x](javascript:alert)" })).toMatch(/not made/);

    let cardsResult = ok(apply(next, { do: "add-card", slide, object: cards }, options()));
    const card = cardsResult.created!;
    cardsResult = ok(apply(cardsResult.course, { do: "edit-card", slide, object: cards, card, front: "Front words", back: "Back words" }, options()));
    cardsResult = ok(apply(cardsResult.course, { do: "move-card", slide, object: cards, card, by: -1 }, options()));
    const cardList = object(cardsResult.course, slide, cards);
    expect(cardList.kind === "cards" && cardList.cards.map(c => c.front)).toEqual(["Card 1", "Front words", "Card 2"]);
    cardsResult = ok(apply(cardsResult.course, { do: "remove-card", slide, object: cards, card }, options()));
    expect(refused(cardsResult.course, { do: "remove-card", slide, object: cards, card: (object(cardsResult.course, slide, cards) as { cards: { id: string }[] }).cards[0].id })).toMatch(/at least two cards/);
  });

  it("gives a button one simple action, and adds, changes and removes looks", () => {
    const { course, slide } = start();
    let next = ok(apply(course, { do: "add-object", slide, kind: "button" }, options()));
    const button = next.created!;
    next = ok(apply(next.course, { do: "button-action", slide, object: button, action: { do: "go-to", slide: next.course.sections[0].slides[0].id } }, options()));
    expect((object(next.course, slide, button) as { when: unknown[] }).when).toHaveLength(1);
    expect(refused(next.course, { do: "button-action", slide, object: button, action: { do: "show-panel", panel: "nopanel123" } })).toMatch(/not on this slide/);
    next = ok(apply(next.course, { do: "add-look", slide, object: button }, options()));
    const look = next.created!;
    next = ok(apply(next.course, { do: "edit-look", slide, object: button, look, name: "Done", label: "Read again" }, options()));
    expect(object(next.course, slide, button).looks).toEqual([{ id: look, name: "Done", label: "Read again" }]);
    next = ok(apply(next.course, { do: "remove-look", slide, object: button, look }, options()));
    expect(object(next.course, slide, button)).not.toHaveProperty("looks");
  });
});

describe("panels and reading order", () => {
  it("adds a panel opened by a new button, moves its area with its objects, and deletes it with its actions", () => {
    let course = newCourse("A", options());
    course = ok(apply(course, { do: "add-slide", design: "title-and-text" }, options())).course;
    const slide = course.sections[0].slides[1].id;
    let result = ok(apply(course, { do: "add-panel", slide, kind: "dialog" }, options()));
    const panel = result.created!;
    result = ok(apply(result.course, { do: "panel-opened-by", slide, panel, button: "new" }, options()));
    const button = result.created!;
    expect(result.label).toBe("Dialog 1 is opened by Button 1");
    result = ok(apply(result.course, { do: "add-object", slide, panel, kind: "text" }, options()));
    const inside = result.created!;
    const before = object(result.course, slide, inside).box;
    result = ok(apply(result.course, { do: "edit-panel", slide, panel, area: { x: 200, y: 100, w: 800, h: 480 }, heading: "A closer look", kind: "panel", name: "Closer look" }, options()));
    expect(object(result.course, slide, inside).box).toEqual({ ...before, x: before.x - 40, y: before.y - 20 });
    expect(refused(result.course, { do: "edit-panel", slide, panel, area: { x: 600, y: 100, w: 800, h: 480 } })).toMatch(/X can be from 0 to 480/);
    expect(refused(result.course, { do: "add-object", slide, panel, kind: "title" })).toMatch(/belongs on the slide itself/);
    // Reading order: the panel's words come after the button that opens it.
    const order = effectiveOrder(findSlide(result.course, slide)!.slide);
    expect(order.indexOf(inside)).toBe(order.indexOf(button) + 1);
    const removed = ok(apply(result.course, { do: "delete-panel", slide, panel }, options()));
    expect(removed.label).toBe("Deleted Closer look, and 1 action that opened it. Undo is available");
  });

  it("moves objects in the reading order, keeps it complete, and goes back to the automatic order", () => {
    const slide = allSlides(example).find(s => s.panels.length)!;
    const automatic = effectiveOrder(slide, id => example.media.find(m => m.id === id));
    const moved = ok(apply(example, { do: "reading-move", slide: slide.id, object: automatic[1], by: -1 }, options()));
    const order = findSlide(moved.course, slide.id)!.slide.readingOrder!;
    expect(order.slice(0, 2)).toEqual([automatic[1], automatic[0]]);
    expect(moved.label).toMatch(/is now number 1 in the reading order/);
    // A new object joins the author's order where the automatic order puts it.
    const added = ok(apply(moved.course, { do: "add-object", slide: slide.id, kind: "text" }, options()));
    expect(findSlide(added.course, slide.id)!.slide.readingOrder).toContain(added.created);
    const back = ok(apply(added.course, { do: "reading-automatic", slide: slide.id }, options()));
    expect(findSlide(back.course, slide.id)!.slide.readingOrder).toBeUndefined();
  });
});

describe("course details and media", () => {
  it("changes the title, summary and short name, and refuses a short name that does not fit", () => {
    const course = newCourse("A course", options());
    const result = ok(apply(course, { do: "course-details", title: "Better title", summary: "What it offers.", slug: "better-title" }, options()));
    expect(result.course).toMatchObject({ title: "Better title", summary: "What it offers.", slug: "better-title" });
    expect(refused(course, { do: "course-details", slug: "No Spaces" })).toMatch(/small letters/);
  });

  it("gives each file a name a person can tell it by, and no two the same", () => {
    const own = (n: number, ending: string) => `bucket:${n.toString(16).padStart(64, "0")}.${ending}`;
    let course = newCourse("A meeting", options());
    const add = (item: Record<string, unknown>) => { const made = ok(apply(course, { do: "add-media", item: { bytes: 10, ...item } as never }, options())); course = made.course; return made; };
    const long = "Three colleagues talk through a proposal at a long table, with a laptop open and papers spread out between them.";
    const [site, described, same, cut, plain, song, spare, sheet] = [
      { kind: "picture", src: "/images/welcome/opening-dsd.webp", type: "image/webp", alt: "A logo." },
      { kind: "picture", src: own(1, "webp"), type: "image/webp", alt: "Two colleagues  write a list. A third looks on." },
      { kind: "picture", src: own(2, "webp"), type: "image/webp", alt: "Two colleagues write a list" },
      { kind: "picture", src: own(3, "webp"), type: "image/webp", alt: long },
      { kind: "picture", src: own(4, "webp"), type: "image/webp" },
      { kind: "audio", src: own(5, "mp3"), type: "audio/mpeg" },
      { kind: "audio", src: own(6, "mp3"), type: "audio/mpeg" },
      { kind: "document", src: own(7, "pdf"), type: "application/pdf", title: "Planning sheet" },
    ].map(item => add(item).created!);
    const slide = course.sections[0].slides[0].id;
    course = ok(apply(course, { do: "narration", slide, script: "Welcome.", media: song }, options())).course;
    const names = mediaNames(course);
    expect([site, described, same, cut, plain, song, spare, sheet].map(id => names.get(id))).toEqual([
      "opening-dsd.webp", "Two colleagues write a list", "Two colleagues write a list (2)", "Three colleagues talk through a proposal at a long table, with…", "Picture", "Recording: A meeting", "Recording", "Planning sheet",
    ]);
    // What is said when one of them changes names it the same way.
    expect(mediaName(course.media.find(item => item.id === described)!)).toBe("Two colleagues write a list");
    expect(ok(apply(course, { do: "remove-media", media: described }, options())).label).toContain("Two colleagues write a list");
    expect([mediaUse(course, song), mediaUse(course, spare)]).toEqual([1, 0]);
  });

  it("adds a file once, changes its description, and will not remove a file in use", () => {
    let course = newCourse("A", options());
    const item = { kind: "picture" as const, src: "/images/welcome/opening-dsd.webp", type: "image/webp", bytes: 10, width: 100, height: 50 };
    const first = ok(apply(course, { do: "add-media", item }, options()));
    const again = ok(apply(first.course, { do: "add-media", item }, options()));
    expect(again.created).toBe(first.created);
    expect(again.course.media).toHaveLength(1);
    course = ok(apply(first.course, { do: "edit-media", media: first.created!, alt: "A logo.", decorative: false }, options())).course;
    expect(course.media[0].alt).toBe("A logo.");
    const slide = course.sections[0].slides[0].id;
    course = ok(apply(course, { do: "add-object", slide, kind: "picture", media: first.created! }, options())).course;
    expect(refused(course, { do: "remove-media", media: first.created! })).toMatch(/is used on 1 slide/);
    expect(refused(course, { do: "edit-media", media: first.created!, alt: "  " })).toMatch(/Write some words/);
  });

  it("opens another course file in place of this one", () => {
    const course = newCourse("A", options());
    const result = ok(apply(course, { do: "replace-course", course: example }, options()));
    expect(result.course).toBe(example);
  });
});

describe("history", () => {
  it("undoes and redoes with labels, and typing in one field is one step", () => {
    const course = newCourse("A", options());
    const slide = course.sections[0].slides[0].id;
    let history = startHistory(course);
    for (const title of ["B", "Be", "Bet", "Better"]) {
      const result = ok(apply(history.course, { do: "rename-slide", slide, title }, options()));
      history = record(history, result.course, result.label, `slide-title:${slide}`);
    }
    expect(history.past).toHaveLength(1);
    history = seal(history);
    const added = ok(apply(history.course, { do: "add-slide", design: "summary" }, options()));
    history = record(history, added.course, added.label);
    expect(history.past.map(step => step.label)).toEqual(["Slide title changed to “Better”", "Added slide “New slide” (Summary)"]);
    const undone = undo(history)!;
    expect(undone.label).toBe("Added slide “New slide” (Summary)");
    const twice = undo(undone.history)!;
    expect(findSlide(twice.history.course, slide)!.slide.title).toBe("A");
    expect(undo(twice.history)).toBeNull();
    const again = redo(twice.history)!;
    expect(findSlide(again.history.course, slide)!.slide.title).toBe("Better");
    expect(redo(redo(again.history)!.history)).toBeNull();
  });

  it("keeps the last 200 steps", () => {
    const course = newCourse("A", options());
    const slide = course.sections[0].slides[0].id;
    let history = startHistory(course);
    for (let i = 0; i < HISTORY_LIMIT + 20; i++) {
      const result = ok(apply(history.course, { do: "rename-slide", slide, title: `Title ${i}` }, options()));
      history = record(history, result.course, result.label);
    }
    expect(history.past).toHaveLength(HISTORY_LIMIT);
    expect(history.past[0].label).toBe("Slide title changed to “Title 20”");
  });

  it("shares the slides a change does not touch", () => {
    const result = ok(apply(example, { do: "rename-slide", slide: allSlides(example)[1].id, title: "Changed" }, options()));
    expect(allSlides(result.course)[0]).toBe(allSlides(example)[0]);
    expect(allSlides(result.course)[1]).not.toBe(allSlides(example)[1]);
  });
});

describe("the canvas's snapping and resizing", () => {
  const stage = { x: 0, y: 0, w: 1280, h: 720 };
  it("snaps a drag to the 8-unit grid, to guides at centres and edges, and not at all with Alt", () => {
    const start = { x: 100, y: 100, w: 200, h: 100 };
    expect(snapMove(start, 13, 2, [], stage).box).toMatchObject({ x: 112, y: 104 });
    const centred = snapMove(start, 437, 0, [], stage);
    expect(centred.box.x).toBe(540);
    expect(centred.guides).toContainEqual({ axis: "x", at: 640 });
    const edge = snapMove(start, 0, 0, [{ x: 400, y: 300, w: 100, h: 50 }], stage);
    expect(snapMove(start, 0, 196, [{ x: 400, y: 300, w: 100, h: 50 }], stage).guides).toContainEqual({ axis: "y", at: 300 });
    expect(edge.box).toMatchObject({ x: 104, y: 104 });
    expect(snapMove(start, 13, 2, [], stage, true).box).toMatchObject({ x: 113, y: 102 });
    expect(snapMove(start, 5000, -5000, [], stage).box).toMatchObject({ x: 1080, y: 0 });
  });

  it("resizes from each handle, keeps a picture's shape with Shift, and never past the area", () => {
    const start = { x: 160, y: 160, w: 320, h: 160 };
    expect(resizeFrom(start, "se", 37, 21, stage)).toEqual({ x: 160, y: 160, w: 360, h: 184 });
    expect(resizeFrom(start, "nw", -20, -20, stage)).toEqual({ x: 144, y: 144, w: 336, h: 176 });
    expect(resizeFrom(start, "e", 5000, 0, stage)).toEqual({ x: 160, y: 160, w: 1120, h: 160 });
    expect(resizeFrom(start, "w", 1000, 0, stage)).toMatchObject({ w: 8 });
    expect(resizeFrom(start, "se", 160, 0, stage, { keepShape: true })).toEqual({ x: 160, y: 160, w: 480, h: 240 });
    expect(resizeFrom(start, "s", 0, -200, stage, { leastHeight: 66 })).toMatchObject({ h: 66 });
  });
});
