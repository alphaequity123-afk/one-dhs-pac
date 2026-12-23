import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { fileText, newCourse } from "@/lib/slides/draft";
import { pageControl, type Control } from "../../slides/renderer/control";
import { LeaveDialog, ListNotes, SlideProgram, ToldDialog, TroubleScreen, WhereDialog } from "../../slides/renderer/program";
import type { DesktopBridge } from "../../slides/renderer/slide-host";
import { troubleWords } from "../../slides/renderer/words";
import type { MoveOffer, Trouble } from "../../slides/shared/bridge";
import { scratch } from "./help";
import { joined } from "./slides-joined";

// What Slide Builder's page does beside the builder's own screens (slides/renderer/control.ts), and how it is drawn
// (slides/renderer/program.tsx): the courses folder that is not open, what there is to know about the courses, the
// choices of the menu, and the question before work is left. Most of these run on the main process's own side of the
// bridge, on folders of their own.
const folder = scratch();
const settled = (ms = 30) => new Promise(resolve => setTimeout(resolve, ms));
const program = (options: Parameters<typeof joined>[1] & { root?: string } = {}) => {
  const place = folder(), root = options.root ?? join(place, "Slide Builder");
  return { ...joined(root, { aside: join(place, "own data"), ...options }), place, root };
};
/** The page's control on a joined bridge, with its courses folder looked for. */
const open = async (program: { page: DesktopBridge }, options: Parameters<typeof pageControl>[1] = {}) => { const control = pageControl(program.page, options); await control.look(); return control; };
const course = (title: string) => { const made = newCourse(title); return { id: made.id, course: made, text: fileText(made) }; };
const refusedBy = (words: string) => new Error(`Error invoking remote method 'slide-builder:call': Refused: ${words}`);
/** The bridge with some of its calls answered by the test. */
const answering = (page: DesktopBridge, answers: { [Name in keyof DesktopBridge]?: (...args: never[]) => unknown }): DesktopBridge => ({ ...page, ...answers }) as DesktopBridge;
const drawn = (element: ReactElement) => renderToStaticMarkup(element);
/** What a person reads: the page's words, with what a reader would see for each letter that stands for another. */
const read = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
/** Words from outside the program that would do something if they were ever taken for the page's own markup. */
const MARKUP = `<img src=x onerror="alert(1)"> & <b>bold</b>`;
const asText = (html: string) => { expect(html).not.toMatch(/<img|<b>|onerror="/); expect(read(html)).toContain(MARKUP); };
const nothing = () => undefined;

describe("Looking for the courses folder", () => {
  it("the first start says where courses are kept, until the person goes to another screen", async () => {
    const { page, root } = program(), control = await open({ page });
    expect(control.now()).toMatchObject({ folder: { is: "open" }, found: `Your courses are kept in a new folder: ${root}` });
    control.host.nav.go({ screen: "editor", course: "abcd1234ef" });
    expect(control.now().found).toBe("");
  });

  it("a folder that is not where it was is a question for the person, never an empty list; each way on is one the main process takes", async () => {
    const place = folder(), root = join(place, "Moved away");
    const start = () => program({ root, last: root, usual: join(place, "Slide Builder") });
    // Look again: still not there, then there again.
    const waiting = start(), control = await open(waiting);
    expect(control.now().folder).toMatchObject({ is: "closed", trouble: { kind: "missing", path: root } });
    await control.take("again");
    expect(control.now().folder.is).toBe("closed");
    mkdirSync(join(root, "Slide courses"), { recursive: true });
    await control.take("again");
    expect(control.now().folder.is).toBe("open");
    // Starting empty, going back to the usual folder, and choosing the folder they are in now.
    for (const [way, after] of [["empty", root], ["usual", join(place, "Slide Builder")]] as const) {
      const lost = program({ root: join(folder(), "Gone"), last: undefined, usual: way === "usual" ? after : undefined });
      const lostRoot = lost.root, again = joined(lostRoot, { last: lostRoot, usual: way === "usual" ? after : lostRoot, aside: join(place, "own data") });
      const other = await open(again);
      expect(other.now().folder, way).toMatchObject({ is: "closed", trouble: { kind: "missing" } });
      await other.take(way);
      expect(other.now().folder.is, way).toBe("open");
      expect(again.place().path, way).toBe(way === "usual" ? after : lostRoot);
    }
    const lostRoot = join(folder(), "Gone"), choosing = joined(lostRoot, { last: lostRoot, aside: join(place, "own data") }), choose = await open(choosing);
    await choose.take("choose");
    expect(choose.now().folder).toMatchObject({ is: "closed", said: "No folder was chosen." });
    choosing.answers.folder = join(place, "Slide Builder");
    await choose.take("choose");
    expect(choose.now().folder.is).toBe("open");
    expect(choosing.place().path).toBe(join(place, "Slide Builder"));
  });

  it("a way on that is refused says why, and the person can choose again", async () => {
    const { page } = program();
    const trouble: Trouble = { kind: "closed", path: "C:\\Courses", usual: true, usualPath: "C:\\Courses", last: "", words: "The courses folder cannot be opened." };
    const stuck = await open({ page: answering(page, { trouble: async () => trouble, planMove: async () => ({ problem: `That folder is ${MARKUP}` }), useUsual: async () => { throw refusedBy(MARKUP); } }) });
    await stuck.take("choose");
    expect(stuck.now().folder).toMatchObject({ is: "closed", busy: false, said: `That folder is ${MARKUP}` });
    await stuck.take("usual");
    expect(stuck.now().folder).toMatchObject({ is: "closed", busy: false, said: MARKUP });
    asText(drawn(<SlideProgram control={stuck} />));
  });

  it("a folder the main process gives no answer about is not taken to be open", async () => {
    const { page } = program();
    let fails = true;
    const control = await open({ page: answering(page, { trouble: async () => { if (fails) throw new Error("EPERM: C:\\Users\\someone"); return null; } }) });
    expect(control.now().folder).toEqual({ is: "closed", trouble: null, busy: false, said: "Slide Builder could not finish that. Try again." });
    const shown = read(drawn(<SlideProgram control={control} />));
    expect(shown).toContain("The courses folder could not be opened");
    expect(shown).toContain("Slide Builder could not finish that. Try again.");
    expect(shown).not.toMatch(/EPERM|someone/);
    fails = false;
    await control.take("again");
    expect(control.now().folder.is).toBe("open");
  });

  it("each kind of trouble has its own words and ways on, in this program's name, and paths are shown as text", () => {
    const at = { path: `D:\\${MARKUP}`, usual: false, usualPath: "C:\\Documents\\Slide Builder", last: `E:\\Before ${MARKUP}`, words: `Course Builder keeps its courses there. ${MARKUP}` };
    const ways: Record<Trouble["kind"], string[]> = {
      missing: ["Look again", "Choose the folder your courses are in", "Use C:\\Documents\\Slide Builder again", "Start with an empty courses folder there"],
      elsewhere: [`Keep using ${at.last}`, "Choose the folder your courses are in", "Start with an empty courses folder there"],
      closed: ["Try again", "Choose the folder your courses are in", "Use C:\\Documents\\Slide Builder again"],
      program: ["Choose the folder your courses are in", "Use C:\\Documents\\Slide Builder again"],
      unfinished: [`Keep using ${at.last}`, "Choose the folder your courses are in"],
      other: ["Choose another folder", "Use C:\\Documents\\Slide Builder again"],
    };
    for (const kind of Object.keys(ways) as Trouble["kind"][]) {
      const words = troubleWords({ ...at, kind });
      expect(words.ways.map(way => way.label), kind).toEqual(ways[kind]);
      const html = drawn(<TroubleScreen trouble={{ ...at, kind }} busy={false} said="" onWay={nothing} />);
      asText(html);
      expect(read(html), kind).toContain(words.title);
      if (kind !== "other") expect(read(html), kind).not.toContain("Course Builder");
      expect(html, kind).toMatch(/<h1[^>]*>/);
    }
    // In the usual folder already, going back to the usual folder is no way on.
    expect(troubleWords({ ...at, kind: "missing", usual: true }).ways.map(way => way.how)).toEqual(["again", "choose", "empty"]);
    // A move whose list of what it was moving is gone names no folder to go back to.
    expect(troubleWords({ ...at, kind: "unfinished", last: "" }).ways.map(way => way.how)).toEqual(["choose"]);
  });
});

describe("What there is to know about the courses", () => {
  it("a course that cannot be read is named beside the list, with why, each time the list is asked for", async () => {
    const { page, root } = program(), kept = course("A course"), control = await open({ page });
    await page.slideStart(kept.text);
    await control.host.courses.list();
    await settled();
    expect(control.now().unread).toEqual([]);
    mkdirSync(join(root, "Slide courses", "zzzz9999zz"), { recursive: true });
    writeFileSync(join(root, "Slide courses", "zzzz9999zz", "course.json"), "{ cut short");
    const listed = await control.host.courses.list();
    await settled();
    expect(listed.ok && listed.courses.map(one => one.title)).toEqual(["A course"]);
    expect(control.now().unread).toHaveLength(1);
    expect(control.now().unread[0].why).toMatch(/not whole/);
  });

  it("the disk's little room, a file that cannot be read and what was found are shown with the list, as text", () => {
    const html = drawn(<ListNotes found={`Your courses are kept in ${MARKUP}`} short unread={[{ part: "course", file: `Slide courses\\${MARKUP}`, why: `This file is not whole. ${MARKUP}` }]} onAgain={nothing} />);
    asText(html);
    const shown = read(html);
    for (const words of ["One course could not be read", "has little room left", "Try again"]) expect(shown).toContain(words);
    expect(html).toContain('aria-live="polite"');
    // With nothing to know, nothing is there but the place it would be said in.
    expect(read(drawn(<ListNotes found="" short={false} unread={[]} onAgain={nothing} />))).toBe("");
    expect(read(drawn(<ListNotes found="" short={false} unread={[{ part: "course", file: "a", why: "b" }, { part: "course", file: "c", why: "d" }]} onAgain={nothing} />))).toContain("2 courses could not be read");
  });

  it("a list that cannot be read has the folder looked at again, and only a folder with something wrong takes the list's place", async () => {
    const { page } = program();
    let trouble: Trouble | null = null;
    const control = await open({ page: answering(page, { slideList: async () => { throw refusedBy("The courses folder, or a file in it, is no longer where it was."); }, trouble: async () => trouble }) });
    expect(await control.host.courses.list()).toMatchObject({ ok: false });
    await settled();
    expect(control.now().folder.is).toBe("open");
    trouble = { kind: "missing", path: "D:\\Courses", usual: false, usualPath: "C:\\Courses", last: "D:\\Courses", words: "The courses folder is not where it was." };
    await control.host.courses.list();
    await settled();
    expect(control.now().folder).toMatchObject({ is: "closed", trouble: { kind: "missing" } });
  });
});

describe("The menu", () => {
  const unkept = (control: Control, keep: () => Promise<boolean>) => control.host.leaving({ unkept: () => true, keep });

  it("New course shows the list and asks for the title; the open course is kept first", async () => {
    const { page, say } = program(), control = await open({ page });
    control.host.nav.go({ screen: "editor", course: "abcd1234ef" });
    let kept = 0;
    unkept(control, async () => { kept++; return true; });
    say({ type: "new-course" });
    await settled();
    expect([control.host.nav.place(), control.now().wanted, kept]).toEqual([{ screen: "list" }, 1, 1]);
  });

  it("New course does nothing while a dialog is open, or while the courses folder is not", async () => {
    let dialog = true;
    const { page, say } = program(), control = await open({ page }, { dialogOpen: () => dialog });
    control.host.nav.go({ screen: "editor", course: "abcd1234ef" });
    say({ type: "new-course" });
    await settled();
    expect([control.host.nav.place().screen, control.now().wanted]).toEqual(["editor", 0]);
    dialog = false;
    say({ type: "new-course" });
    await settled();
    expect([control.host.nav.place().screen, control.now().wanted]).toEqual(["list", 1]);
    const lost = join(folder(), "Gone"), closed = joined(lost, { last: lost }), none = await open(closed);
    closed.say({ type: "new-course" });
    await settled();
    expect(none.now().wanted).toBe(0);
  });

  it("a course that could not be kept is asked about before it is left; staying keeps it open", async () => {
    const { page, say } = program(), control = await open({ page });
    control.host.nav.go({ screen: "editor", course: "abcd1234ef" });
    unkept(control, async () => false);
    say({ type: "new-course" });
    await settled();
    expect(control.now().asking).toMatchObject({ going: "leave", trying: false });
    control.answer("stay");
    await settled();
    expect([control.host.nav.place().screen, control.now().asking, control.now().wanted]).toEqual(["editor", null, 0]);
    say({ type: "new-course" });
    await settled();
    control.answer("go");
    await settled();
    expect([control.host.nav.place().screen, control.now().asking, control.now().wanted]).toEqual(["list", null, 1]);
  });

  it("the question stays on the screen while the changes are tried again, and says that they still could not be saved", async () => {
    const { page, say, closed, held } = program(), control = await open({ page });
    let finish: (kept: boolean) => void = nothing;
    unkept(control, () => new Promise(resolve => { finish = resolve; }));
    say({ type: "closing" });
    await settled();
    finish(false);
    await settled();
    expect(control.now().asking).toMatchObject({ going: "close", trying: false, again: false });
    control.answer("again");
    await settled();
    expect(control.now().asking).toMatchObject({ trying: true });
    // A second press while it is being tried changes nothing.
    control.answer("go");
    finish(false);
    await settled();
    expect(control.now().asking).toMatchObject({ trying: false, again: true });
    expect([closed(), held()]).toEqual([0, 2]);
    control.answer("again");
    await settled();
    finish(true);
    await settled();
    expect([closed(), control.now().asking]).toEqual([1, null]);
  });

  it("a course file chosen there is opened as a new course, and one that is refused says why, as text", async () => {
    const { page, say } = program(), tokens: string[] = [];
    const answers: unknown[] = [
      { opened: true, course: { id: "abcd1234ef", title: "Sent to me", slides: 1, changed: 5, published: null }, notes: [] },
      { opened: false, why: "refused", problem: `This course file cannot be opened. ${MARKUP}` },
      { opened: true, course: { id: "bcde2345fg", title: `Sent ${MARKUP}`, slides: 1, changed: 5, published: null }, notes: [`The picture ${MARKUP} did not come with this file.`] },
    ];
    const control = await open({ page: answering(page, { slideOpenFile: async (token: string) => { tokens.push(token); return answers.shift(); } }) });
    const token = "0123456789abcdef0123456789abcdef";
    say({ type: "course-file", token, name: "sent.slide-course.zip" });
    await settled();
    expect([control.host.nav.place(), control.now().panel, control.now().opening]).toEqual([{ screen: "editor", course: "abcd1234ef" }, null, ""]);
    say({ type: "course-file", token, name: `${MARKUP}.zip` });
    await settled();
    expect(control.now().panel).toMatchObject({ kind: "told", lines: [`This course file cannot be opened. ${MARKUP}`] });
    // Nothing was opened, so the course that was open still is.
    expect(control.host.nav.place()).toEqual({ screen: "editor", course: "abcd1234ef" });
    asText(drawn(<SlideProgram control={control} />));
    control.close();
    expect(control.now().panel).toBeNull();
    // What there is to know about its files is said over the course it was opened as.
    say({ type: "course-file", token, name: "bare.slides.json" });
    await settled();
    expect(control.host.nav.place()).toEqual({ screen: "editor", course: "bcde2345fg" });
    asText(drawn(<SlideProgram control={control} />));
    expect(tokens).toEqual([token, token, token]);
  });

  it("while a course file is being opened every screen says so, and a second one waits its turn", async () => {
    const { page, say } = program(), asked: string[] = [], gives: ((answer: unknown) => void)[] = [];
    const control = await open({ page: answering(page, { slideOpenFile: (token: string) => { asked.push(token); return new Promise(resolve => { gives.push(resolve); }); } }) });
    const line = () => /<div role="status"[^>]*data-opening-file=""[^>]*>[^<]*<\/div>/.exec(drawn(<SlideProgram control={control} />))?.[0] ?? "";
    // The place it is said in is always there, so that a screen reader hears it change.
    expect(line()).toContain("sr-only");
    control.host.nav.go({ screen: "editor", course: "abcd1234ef" });
    say({ type: "course-file", token: "0".repeat(32), name: `${MARKUP}.zip` });
    say({ type: "course-file", token: "1".repeat(32), name: "second.zip" });
    await settled();
    expect(asked).toEqual(["0".repeat(32)]);
    expect(line()).not.toContain("sr-only");
    asText(line());
    gives[0]({ opened: false, why: "refused", problem: "This course file cannot be opened." });
    await settled();
    expect([asked.length, read(line()), control.now().panel]).toMatchObject([2, "Opening second.zip…", { kind: "told", lines: ["This course file cannot be opened."] }]);
    gives[1]({ opened: true, course: { id: "bcde2345fg", title: "Second", slides: 1, changed: 5, published: null }, notes: [] });
    await settled();
    expect([control.host.nav.place(), control.now().opening]).toEqual([{ screen: "editor", course: "bcde2345fg" }, ""]);
  });

  it("work written while a course file is being opened is kept before that course takes its place", async () => {
    const { page, say } = program(), control = await open({ page: answering(page, { slideOpenFile: async () => { writing = true; return { opened: true, course: { id: "bcde2345fg", title: `Sent ${MARKUP}`, slides: 1, changed: 5, published: null }, notes: [] }; } }) });
    let writing = false, kept = 0, keeps = true;
    control.host.nav.go({ screen: "editor", course: "abcd1234ef" });
    control.host.leaving({ unkept: () => writing, keep: async () => { kept++; if (keeps) writing = false; return keeps; } });
    say({ type: "course-file", token: "0".repeat(32), name: "sent.zip" });
    await settled();
    expect([kept, control.host.nav.place()]).toEqual([1, { screen: "editor", course: "bcde2345fg" }]);
    // It could not be kept, and the person stays: the course that was opened is in the list, and they are told so.
    control.host.nav.go({ screen: "editor", course: "abcd1234ef" });
    keeps = false;
    say({ type: "course-file", token: "1".repeat(32), name: "sent.zip" });
    await settled();
    expect(control.now().asking).toMatchObject({ going: "leave" });
    control.answer("stay");
    await settled();
    expect(control.host.nav.place()).toEqual({ screen: "editor", course: "abcd1234ef" });
    expect(control.now().panel).toMatchObject({ kind: "told", lines: [`“Sent ${MARKUP}” is in your list of courses.`] });
    asText(drawn(<SlideProgram control={control} />));
  });

  it("a course file chosen while the open course cannot be left, or while the courses are being moved, is never dropped without a word", async () => {
    const { page, say } = program(), control = await open({ page });
    control.host.nav.go({ screen: "editor", course: "abcd1234ef" });
    unkept(control, async () => false);
    say({ type: "closing" });
    await settled();
    say({ type: "course-file", token: "0123456789abcdef0123456789abcdef", name: "sent.zip" });
    await settled();
    expect(control.now().asking).not.toBeNull();
    expect(control.now().panel).toMatchObject({ kind: "told", lines: ["Answer the question about the open course first. Then open the course file again."] });
  });

  it("a line the main process sends is shown without what the bridge puts in front of it", async () => {
    const { page, say } = program(), control = await open({ page });
    say({ type: "said", words: `Refused: The courses folder could not be opened. ${MARKUP}` });
    expect(control.now().panel).toMatchObject({ kind: "told", lines: [`The courses folder could not be opened. ${MARKUP}`] });
    asText(drawn(<SlideProgram control={control} />));
  });

  it("About names the program and its version", async () => {
    const { page, say } = program(), control = await open({ page });
    say({ type: "about" });
    await settled();
    expect(control.now().panel).toMatchObject({ kind: "about", about: { name: "Slide Builder", version: "0.1.0" } });
    const shown = read(drawn(<SlideProgram control={control} />));
    expect(shown).toContain("About Slide Builder");
    expect(shown).toContain("version 0.1.0");
    expect(shown).not.toMatch(/internet|sent anywhere|private|sign in/i);
  });
});

describe("Where courses are kept", () => {
  it("shows the folder, and opens it when asked", async () => {
    const { page, say, root, shown } = program(), control = await open({ page });
    say({ type: "where-kept" });
    await settled();
    expect(control.now().panel).toMatchObject({ kind: "where", where: { path: root, usual: true }, mayMove: true, plan: null });
    await control.openFolder();
    expect(shown).toEqual([root]);
    const refusing = await open({ page: answering(page, { openFolder: async () => { throw refusedBy(`The courses folder could not be opened. ${MARKUP}`); } }) });
    await refusing.whereKept();
    await refusing.openFolder();
    expect(refusing.now().panel).toMatchObject({ kind: "where", said: `The courses folder could not be opened. ${MARKUP}` });
    asText(drawn(<SlideProgram control={refusing} />));
  });

  it("moves the courses once the person has seen what will happen, and then lists them from the new folder", async () => {
    const { page, answers, place, root, place: base } = program(), kept = course("A course to move"), control = await open({ page });
    await page.slideStart(kept.text);
    await control.whereKept();
    await control.plan();
    expect(control.now().panel).toMatchObject({ kind: "where", plan: null, said: "No folder was chosen." });
    answers.folder = join(base, "Another disk");
    await control.plan();
    const panel = control.now().panel;
    if (panel?.kind !== "where" || !panel.plan) throw new Error("no plan was made");
    expect(panel.plan).toMatchObject({ from: root, courses: 1, there: 0, problem: "" });
    const before = control.host.nav.place();
    await control.move("move");
    const after = control.now().panel;
    expect(after).toMatchObject({ kind: "where", busy: false, plan: null, where: { path: panel.plan.to, usual: false } });
    expect(after?.kind === "where" && after.said).toContain("Your courses are now kept in this folder.");
    // The list is shown afresh, from the folder the courses are in now.
    expect(control.host.nav.place()).toEqual({ screen: "list" });
    expect(control.host.nav.place()).not.toBe(before);
    const listed = await control.host.courses.list();
    expect(listed.ok && listed.courses.map(one => one.title)).toEqual(["A course to move"]);
    expect(place).toBe(base);
  });

  it("is not moved while a course is open, and nothing closes the dialog while the courses are being moved", async () => {
    const { page, answers, place } = program();
    let finish: () => void = nothing;
    const control = await open({ page: answering(page, { move: () => new Promise(resolve => { finish = () => resolve({ path: "D:\\Courses", left: true }); }) }) });
    control.host.nav.go({ screen: "editor", course: "abcd1234ef" });
    await control.whereKept();
    expect(control.now().panel).toMatchObject({ kind: "where", mayMove: false });
    expect(read(drawn(<SlideProgram control={control} />))).toContain("close the open course first");
    await control.plan();
    expect(control.now().panel).toMatchObject({ plan: null });
    control.close();
    control.host.nav.go({ screen: "list" });
    await control.whereKept();
    answers.folder = join(place, "Another disk");
    await control.plan();
    const moving = control.move("move");
    expect(control.now().panel).toMatchObject({ busy: true });
    control.close();
    expect(control.now().panel).toMatchObject({ kind: "where", busy: true });
    finish();
    await moving;
    const panel = control.now().panel;
    expect(panel?.kind === "where" && panel.said).toMatch(/spare copies/);
    control.close();
    expect(control.now().panel).toBeNull();
  });

  it("says what a move would do before it is made, with each folder as text", () => {
    const plan = (change: Partial<MoveOffer>): MoveOffer => ({ grant: "g", path: "D:\\New", from: `C:\\${MARKUP}`, to: "D:\\New", courses: 2, there: 0, problem: "", unfinished: false, stuck: false, ...change });
    const show = (change: Partial<MoveOffer>) => drawn(<WhereDialog panel={{ kind: "where", where: { path: `C:\\${MARKUP}`, usual: false }, plan: plan(change), busy: false, said: "", mayMove: true }} onOpenFolder={nothing} onPlan={nothing} onMove={nothing} onForget={nothing} onClose={nothing} />);
    for (const [change, buttons, words] of [
      [{}, ["Move the courses there"], "2 courses"],
      [{ courses: 1 }, ["Move the courses there"], "1 course"],
      [{ there: 3 }, ["Keep courses in that folder"], "3 courses"],
      [{ unfinished: true }, ["Clear those copies and move the courses there"], "did not finish"],
      [{ stuck: true }, ["Keep courses in that folder"], "D:\\New"],
      [{ problem: `Course Builder keeps its courses there. ${MARKUP}`, grant: "" }, [], "cannot be used"],
    ] as [Partial<MoveOffer>, string[], string][]) {
      const html = show(change), shown = read(html);
      asText(html);
      expect(shown).toContain(words);
      for (const label of ["Move the courses there", "Keep courses in that folder", "Clear those copies and move the courses there"]) expect(shown.includes(label), `${JSON.stringify(change)}: ${label}`).toBe(buttons.some(button => button.includes(label)));
      expect(shown).toContain("Leave the courses where they are");
    }
  });
});

describe("The words on the page", () => {
  it("the question before work is left says why, and whether a copy is put aside; staying comes first", () => {
    const html = drawn(<LeaveDialog asking={{ going: "close", why: `This computer's disk is full. ${MARKUP}`, aside: true, trying: false, again: false }} onAnswer={nothing} />);
    asText(html);
    expect(read(html)).toContain("A copy of them is put aside");
    expect([...html.matchAll(/<button[^>]*>([^<]*)/g)].map(found => found[1])).toEqual(["Stay with this course", "Try to save again", "Close without saving"]);
    const lost = read(drawn(<LeaveDialog asking={{ going: "leave", why: "", aside: false, trying: false, again: true }} onAnswer={nothing} />));
    expect(lost).toContain("they are lost");
    expect(lost).toContain("Leave without saving");
    expect(lost).toContain("still could not be saved");
  });

  it("speaks as this program, plainly", () => {
    const sources = ["words.ts", "program.tsx", "control.ts", "index.tsx"].map(name => readFileSync(join(import.meta.dirname, "../../slides/renderer", name), "utf8")).join("\n");
    for (const never of [/pilot/i, /digital twin/i, /scenario/i, /fictional/i, /\bIT\b/, /nothing is sent/i, /internet connection/i]) expect(sources, String(never)).not.toMatch(never);
    expect(sources).not.toMatch(/dangerouslySetInnerHTML|innerHTML|insertAdjacentHTML/);
    const told = drawn(<ToldDialog panel={{ kind: "told", title: MARKUP, lead: "", lines: ["One line."] }} onClose={nothing} />);
    asText(told);
  });
});
