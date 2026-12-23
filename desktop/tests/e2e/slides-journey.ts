/**
 * Slide Builder's end-to-end run: the REAL program, started as a person starts it, from an empty list of courses to a
 * published one: first by keyboard alone, then with a pointer. Each step is numbered and says what it proved.
 *
 *   node desktop/scripts/run.mjs e2e slide-builder        (SHOTS=/folder also keeps a picture of each screen)
 *
 * What the program does when it is started, and from its command line, is in slides-main.ts, which this run calls.
 */
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { placeholderFor } from "../../../lib/slides/designs.ts";
import type { SlideCourse } from "../../../lib/slides/schema.ts";
import { zipFile, zipFiles } from "../../main/zip-read.ts";
import { CALLS, GLOBAL } from "../../slides/shared/bridge.ts";
import { answer, axe, axePath, axeResults, controls, desktop, focus, keys, makePhotograph, menu, ok, quit, realKeys, refusingProxy, repo, report, run, same, stateOf, step as numbered, stepCount, system, until, within, type Places, type Running } from "./harness.ts";
import { allAtOnce, choose, drag, edges, fillDisk, fits, focusIn, gone, heading, hears, menuDialog, notFound, onSlide, outOfSight, player, program, recordOf, said, saved, saving, start, still, tabInto, toTab, windowOf } from "./slides-harness.ts";
import { mainSide } from "./slides-main.ts";

const work = mkdtempSync(join(tmpdir(), "slides-e2e-"));
/** Where the courses are moved to. Its path is short: a folder is turned down when files in it could have paths longer than Windows programs open. */
const elsewhere = mkdtempSync(join(tmpdir(), "e-"));
/** Folders of a run's own: the program's data, and a Documents folder its courses are kept in. */
const placesFor = (name: string): Places => {
  const own: Places = { work, data: join(work, name, "application data"), courses: join(work, name, "Documents", "Slide Builder") };
  mkdirSync(own.data, { recursive: true });
  writeFileSync(join(own.data, "settings.json"), JSON.stringify({ coursesFolder: own.courses }));
  return own;
};
const places = placesFor("main");
const shots = process.env.SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
/** A picture of the window as it is drawn, taken by the program itself, so larger text shows as a person sees it. */
const picture = async (running: Running, name: string) => {
  if (!shots) return;
  const png = await running.app.evaluate(async ({ BrowserWindow }) => (await BrowserWindow.getAllWindows()[0].webContents.capturePage()).toPNG().toString("base64"));
  writeFileSync(join(shots, `${name}.png`), Buffer.from(png, "base64"));
};
const sha256 = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
/** Every file under a folder, by its path there. */
const everyFile = (folder: string): string[] => existsSync(folder) ? readdirSync(folder, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? everyFile(join(folder, entry.name)).map(name => `${entry.name}/${name}`) : [entry.name]).sort() : [];
const prints = (folder: string) => Object.fromEntries(everyFile(folder).map(name => [name, sha256(readFileSync(join(folder, name)))]));

// ---- A courses folder, read from the disk and not by the program ---------------------------------------------------------
const folderOf = (course: string, own = places) => join(own.courses, "Slide courses", course);
const kept = (own = places) => existsSync(join(own.courses, "Slide courses")) ? readdirSync(join(own.courses, "Slide courses")).sort() : [];
const onDisk = (course: string, own = places) => (JSON.parse(readFileSync(join(folderOf(course, own), "course.json"), "utf8")) as { file: { course: SlideCourse } }).file.course;
const slidesOf = (course: SlideCourse) => course.sections.flatMap(section => section.slides);
/** The words of a slide's text, as the course keeps them. */
const wordsOf = (slide: SlideCourse["sections"][number]["slides"][number]) => slide.objects.flatMap(object => object.kind === "text" ? object.paragraphs.map(paragraph => paragraph.runs.map(part => "text" in part ? part.text : "").join("")) : []);
/** Files a write left half-made anywhere in a run's folders. There must never be one once the program has said that it is done. */
const halfMade = (own = places) => [...everyFile(own.courses), ...everyFile(own.data)].filter(name => name.endsWith(".tmp"));

const TITLE = "Meeting a new colleague", SUMMARY = "What a new colleague needs in their first week, and one thing you can do for them.";
const NAME = "meeting-a-new-colleague";
const photograph = makePhotograph(join(work, "mine", "Field at the edge of town.png"));
const DESCRIPTION = "A green field under a wide blue sky, at the edge of a town.";
/** What two recordings say, and the recordings: an MP3, and an M4A marked the way many phones mark theirs. */
const SAID = "The deadline is real. We need the guidance ready, and we also need to know whether people can use it. What can we check before we send it?";
const [spoken, onPhone] = [["First week.mp3", "public/audio/organizational-culture/c1.mp3"], ["Voice 001.m4a", "tests/fixtures/slides/voice-recording.m4a"]].map(([name, from]) => { const path = join(work, "mine", name); copyFileSync(join(repo, from), path); return path; });

/** A document learners take away: what the author calls it, what its button says, and what a learner's copy of it is called. */
const sheet = join(work, "mine", "Planning sheet.pdf"), GET = "Download Planning sheet (PDF)", TAKEN = "Planning-sheet.pdf";
copyFileSync(join(repo, "public/equity-toolkit-player/downloads/Equity-Analysis-Planning-Sheet.pdf"), sheet);

const watch = await refusingProxy();
let app: Running | undefined, failed: unknown;
const every: Running[] = [], processes: ReturnType<Running["app"]["process"]>[] = [];
const begin = async (own = places) => { const running = await start(own, watch); every.push(running); processes.push(running.app.process()); return running; };
const page = () => app!.page;
/** One numbered step. The page must come through it with no error of its own, whatever else the step looks for. */
const step = <T>(name: string, act: () => Promise<T>, limit?: number) => numbered(name, async () => { const made = await act(); same(app?.errors ?? [], [], "the page's own errors"); return made; }, limit);
/** The screen that is showing, as a person meets it: axe finds nothing, everything fits the window, and a picture is kept when it has a name. */
const screen = async (name: string, file?: string) => { await still(page()); await axe(page(), name); await fits(page(), name); if (file) await picture(app!, file); };

try {
  // ---- The first start -----------------------------------------------------------------------------------------------------
  app = await step("Slide Builder starts in a window of its own, with an empty list of courses, and says where courses are kept", async () => {
    const running = await begin(), about = JSON.parse(readFileSync(join(program.folder, "package.json"), "utf8")) as { version: string };
    same(await running.page.title(), "Slide Builder", "the window's title");
    same(await running.app.evaluate(({ app: electron }) => [electron.getName(), electron.getVersion()]), ["Slide Builder", about.version], "the program's name and version");
    same(await running.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length), 1, "one window");
    same(await heading(running.page), "Your slide courses", "the page's heading");
    await running.page.getByText("There are no slide courses yet. Start a new course, or start from a slide script.").waitFor();
    same(await running.page.locator("[data-found]").innerText(), `Your courses are kept in a new folder: ${places.courses}`, "the new folder is named");
    // A person has done nothing yet, so nothing on the page is marked as chosen.
    same(await running.page.evaluate(() => document.activeElement === document.body), true, "nothing has the keyboard");
    await windowOf(running, 1440, 900);
    return running;
  });

  await step("the page has no Node, no Electron, and only the bridge's calls", async () => {
    const seen = await page().evaluate(name => {
      const own = window as unknown as Record<string, unknown>, bridge = (own[name] ?? {}) as Record<string, unknown>;
      return { node: ["require", "process", "module", "Buffer", "courseBuilderDesktop"].map(one => typeof own[one]), origin: location.origin, secure: isSecureContext, bridge: Object.keys(bridge).sort(), kinds: [...new Set(Object.values(bridge).map(value => typeof value))] };
    }, GLOBAL);
    same(seen.node, Array(5).fill("undefined"), "no Node in the page, and nothing of Course Builder's");
    same([seen.origin, seen.secure], ["slide-builder://app", true], "the program's own secure address");
    same(seen.bridge, [...CALLS, "listen"].sort(), "the bridge offers exactly its listed calls");
    same(seen.kinds, ["function"], "the bridge is calls only");
  });

  await step("the window is isolated and sandboxed, with web security on and no Node integration", async () => {
    const preferences = await app!.app.evaluate(({ BrowserWindow }) => {
      // What the window was really made with, as Electron itself reports it (the call is Electron's own, though not in its typings).
      const contents = BrowserWindow.getAllWindows()[0].webContents, now = (contents as unknown as { getLastWebPreferences(): Record<string, unknown> }).getLastWebPreferences();
      return Object.fromEntries(["contextIsolation", "sandbox", "webSecurity", "nodeIntegration", "nodeIntegrationInSubFrames", "nodeIntegrationInWorker", "allowRunningInsecureContent", "webviewTag"].map(name => [name, now[name]]));
    });
    same(preferences, { contextIsolation: true, sandbox: true, webSecurity: true, nodeIntegration: false, nodeIntegrationInSubFrames: false, nodeIntegrationInWorker: false, allowRunningInsecureContent: false, webviewTag: false }, "the window's settings");
  });

  await step("nothing is loaded from outside, a link opens in the person's own browser, and no address reaches a file outside the program", async () => {
    const tried = await page().evaluate(async () => {
      const load = (tag: "img" | "script", src: string) => new Promise<string>(done => { const node = document.createElement(tag); node.onload = () => done("loaded"); node.onerror = () => done("refused"); node.src = src; document.head.append(node); });
      const inline = document.createElement("script");
      inline.textContent = "window.inlineRan = true";
      document.head.append(inline);
      const status = (address: string, method = "GET") => fetch(address, { method }).then(response => response.status, () => 0);
      return {
        outside: [await fetch("https://example.com/outside.json").then(() => "loaded", () => "refused"), await load("img", "https://example.com/outside.png"), await load("script", "https://example.com/outside.js")],
        inline: "inlineRan" in window, policy: (await fetch("/")).headers.get("content-security-policy") ?? "",
        above: await status("/../../../../etc/passwd"), hidden: await status("/..%2f..%2fetc%2fpasswd"), written: await status("/", "POST"), courseBuilder: await status("/kept/anything/at-all.png"),
      };
    });
    same([tried.outside, tried.inline], [["refused", "refused", "refused"], false], "each way out is refused, and no script runs from the page's own text");
    ok(tried.policy.startsWith("default-src 'none'; script-src 'self';"), `the page is served with its policy: ${tried.policy}`);
    same([tried.above, tried.hidden, tried.written, tried.courseBuilder], [404, 400, 405, 404], "an address above the program's folder, one spelled in percent signs, a write, and Course Builder's own address");
    await page().evaluate(() => { for (const address of ["https://dsd.peopleaccessculture.com/learn", "file:///etc/passwd", "javascript:alert(1)", "ms-settings:privacy"]) window.open(address); });
    await until(async () => (await system(app!)).external, list => list.length > 0, "the https link was handed to the system");
    same((await system(app!)).external, ["https://dsd.peopleaccessculture.com/learn"], "and only that one");
    same(await app!.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length), 1, "no new window");
    // What those tries wrote down is expected; anything after this is not.
    app!.errors.length = 0; notFound.length = 0;
  });
  await step("screen: the list of courses, with none in it (axe)", async () => { await screen("The list, empty", "01-list-empty"); });

  // ---- A course written by keyboard alone ------------------------------------------------------------------------------------
  let kb = keys(page());
  const id = await step("keyboard: a course is started from its title, opens, and is on the disk", async () => {
    await kb.fill("Title of the new course", TITLE);
    await kb.press("Enter");
    await until(() => heading(page()), words => words === `Course: ${TITLE}`, "the course opened");
    await until(() => focus(page()), now => now.tag === "h1", "the keyboard is at the start of the screen");
    same(await page().title(), `${TITLE} - Slide Builder`, "the window names the course");
    await saved(page(), "the editor says the course is saved");
    same(kept().length, 1, "one course is in the courses folder");
    const [course] = kept(), now = onDisk(course);
    same([now.id, now.title, now.slug, slidesOf(now).map(slide => [slide.title, slide.design])], [course, TITLE, NAME, [[TITLE, "title"]]], "the course file holds the course, with its first slide");
    return course;
  });
  const course = () => onDisk(id);
  /** The files the course names, out of all that are kept with it: one that was chosen and undone stays in its folder, to be used again, and goes along with no copy. */
  const usedFiles = () => {
    const kept = prints(join(folderOf(id), "files")), named = course().media.flatMap(item => item.src ? [item.src.slice("bucket:".length)] : []).sort();
    ok(named.every(name => kept[name]) && named.length < Object.keys(kept).length, `the course uses some of the files kept with it: ${named.length} of ${Object.keys(kept).length}`);
    return Object.fromEntries(named.map(name => [name, kept[name]]));
  };

  await step("keyboard: the course is given its summary, and is for One DSD until its author says otherwise (axe)", async () => {
    await toTab(page(), kb, "Course");
    await kb.fill("Summary for the start slide", SUMMARY);
    await kb.tabTo("One DSD");
    same((await focus(page())).checked, true, "One DSD is chosen");
    await until(() => course().summary, words => words === SUMMARY, "the summary is on the disk");
    await screen("The editor, Course details", "02-editor-course");
  });

  await step("keyboard: the words of the first slide are written", async () => {
    await toTab(page(), kb, "Objects", { back: true });
    await kb.push(/^Select Subtitle: /);
    await toTab(page(), kb, "Properties", { back: true });
    await kb.fill("Words", "For anyone who works beside someone new.");
    await until(() => wordsOf(slidesOf(course())[0]), words => words[0] === "For anyone who works beside someone new.", "the words are on the disk");
    const drawn = page().frameLocator(".sb-canvas-stage iframe").locator("#frame");
    await drawn.getByText("For anyone who works beside someone new.").waitFor();
  });

  await step("keyboard: a slide is added, and given its title and words", async () => {
    await choose(page(), kb, "Design of the new slide", "Text and picture", { back: true });
    await kb.push("Add slide");
    await until(() => page().locator("#sb-slide-heading").innerText(), words => words === "Slide: New slide", "the new slide is open");
    await toTab(page(), kb, "Properties");
    await kb.fill("Slide title", "Their first week");
    await toTab(page(), kb, "Objects", { back: true });
    await kb.push(/^Select Words: /);
    await toTab(page(), kb, "Properties", { back: true });
    await kb.fill("Words", "Say hello on the first day. Ask what would help, and **listen** to the answer.");
    await until(() => slidesOf(course())[1], slide => slide?.title === "Their first week" && wordsOf(slide)[0]?.startsWith("Say hello") === true, "the slide is on the disk");
  });

  const image = readFileSync(photograph), src = `bucket:${sha256(image)}.png`;
  await step("keyboard: a picture of the author's own is chosen in the system's Open window, and kept with the course as it was", async () => {
    await toTab(page(), kb, "Course media", { back: true });
    // The window is closed without a choice: nothing happens, and nothing is said to be wrong.
    await kb.push("Choose a file");
    await until(async () => (await system(app!)).asked, asked => asked.at(-1) === "open: Choose a file to add", "the system's Open window was asked for");
    same([await page().locator("[data-media]").count(), await page().locator(".sb-side .sb-problem").count()], [0, 0], "closing it adds nothing and says nothing");
    await answer(app!, { open: photograph });
    await kb.press("Enter");
    await page().locator("[data-media]").waitFor();
    const [item] = await until(() => course().media, media => media.length === 1, "the picture is in the course on the disk");
    same([item.src, item.kind, item.type, item.bytes, item.width, item.height], [src, "picture", "image/png", image.length, 1600, 1000], "with what was measured");
    same(sha256(readFileSync(join(folderOf(id), "files", src.slice(7)))), sha256(image), "the file kept with the course is the author's, byte for byte");
    await screen("The editor, Course media with a picture", "03-editor-media");
  });

  await step("keyboard: the picture is put on the slide, where the design has a place for it, and the arrow keys move and resize it", async () => {
    await toTab(page(), kb, "Objects", { back: true });
    await choose(page(), kb, "Object to add", "Picture");
    await kb.push("Add object");
    const on = () => slidesOf(course())[1].objects.find(object => object.kind === "picture")?.box;
    const from = await until(on, box => box !== undefined, "the picture is on the slide");
    same(from, placeholderFor("text-and-picture", "picture")!.box, "it fills the place the design keeps for it");
    const shown = page().frameLocator(".sb-canvas-stage iframe").locator("#frame img");
    await until(() => shown.evaluate((node: HTMLImageElement) => node.complete && node.naturalWidth), width => width === 1600, "the canvas draws the author's picture");
    await kb.tabTo(/^Slide canvas: /, { back: true });
    await kb.press("ArrowLeft", 2);
    await kb.press("Shift+ArrowDown");
    await kb.press("Alt+ArrowUp", 4);
    await until(on, box => JSON.stringify(box) === JSON.stringify({ ...from!, x: from!.x - 2, y: from!.y + 10, h: from!.h - 4 }), "two to the left, ten down, and four shorter");
    // Undo takes one press back at a time, and Redo puts it back.
    await kb.press("Control+z");
    await until(on, box => box?.h === from!.h - 3, "Ctrl+Z puts one press back");
    await kb.press("Control+Shift+z");
    await until(on, box => box?.h === from!.h - 4, "Ctrl+Shift+Z makes it again");
    await kb.push("Undo", { back: true });
    await hears(page(), /^Undone: /, "the Undo button says what it undid");
    await until(on, box => box?.h === from!.h - 3, "and undoes it");
    await kb.push("Redo", { next: true });
    await until(on, box => box?.h === from!.h - 4, "Redo makes it again");
  });

  // ---- The check -----------------------------------------------------------------------------------------------------------
  await step("keyboard: the check names the picture with no description, goes to its field, and is done with it once it is described (axe)", async () => {
    await kb.push("Check", { back: true });
    const panel = page().locator("#sb-check-panel");
    await until(() => focus(page()), now => now.tag === "h2" && now.name === "Check", "the keyboard goes to the check");
    const items = await until(() => panel.locator("[data-check]").allInnerTexts(), all => all.some(one => one.includes("has no description")), "the check says what to look at");
    ok(items.some(one => one.startsWith("Slide 2, “Their first week”:")), `each item says where it is: ${items.join(" | ")}`);
    same(await panel.locator("h3").first().innerText(), "Stops publishing", "and what stops publishing comes first");
    await screen("The check", "04-check");
    await kb.push(/has no description and is not marked decorative/);
    await until(() => focus(page()), now => now.name === "Description" && now.tag === "textarea", "Enter goes to the field to change");
    await kb.write(DESCRIPTION);
    await until(() => slidesOf(course())[1].objects.find(object => object.kind === "picture"), object => object?.kind === "picture" && object.alt === DESCRIPTION, "the description is on the disk");
    await kb.push("Check again", { back: true });
    await until(() => panel.innerText(), words => words.endsWith("Nothing to look at. The course is ready to publish."), "the check has nothing left to name");
    await kb.push("Close the check", { back: true });
    await until(() => focus(page()), now => now.name === "Check", "closing the check gives the keyboard back to its button");
  });

  await step("keyboard: a section is added, with a practice question of the author's own", async () => {
    await choose(page(), kb, "Design of the new slide", "Practice");
    await kb.push("Add section");
    await until(() => course().sections.length, count => count === 2, "the section is there");
    // A new section starts with a slide of its own, which the practice slide is put after.
    await kb.push(/^\d+\. New slide/);
    await kb.push("Add slide", { back: true });
    await until(() => slidesOf(course()).at(-1)?.design, design => design === "practice", "the practice slide is there");
    await toTab(page(), kb, "Properties");
    await kb.fill("Slide title", "What would you do?");
    await toTab(page(), kb, "Objects", { back: true });
    await kb.push(/^Select Practice question: /);
    await toTab(page(), kb, "Properties", { back: true });
    await kb.fill("Question", "A new colleague looks unsure on their first day. What would you do first?");
    for (const [words, feedback] of [["Ask what would help", "They know best what they need."], ["Leave them to settle in", "They may not know who to ask."], ["Send them the handbook", "It helps later, once they know someone."]]) {
      await kb.fill("Words", words, { next: true });
      await kb.fill("Feedback", feedback, { next: true });
    }
    const question = await until(() => slidesOf(course()).at(-1)?.objects.find(object => object.kind === "question"), object => object?.kind === "question" && object.question.type === "choose-one" && object.question.choices[2].feedback.startsWith("It helps"), "the question is on the disk");
    ok(question?.kind === "question" && question.question.type === "choose-one", "it is a question with one answer");
    same(question.question.choices.map(choice => [choice.text, choice.fits ?? false, choice.feedback]), [["Ask what would help", true, "They know best what they need."], ["Leave them to settle in", false, "They may not know who to ask."], ["Send them the handbook", false, "It helps later, once they know someone."]], "with its choices, the one that fits, and what each one says");
  });

  await step("screen: every tab of the editor, with a slide open (axe on each)", async () => {
    await toTab(page(), kb, "Properties", { back: true });
    await screen("The editor, Properties of a question", "05-editor-question");
    for (const [n, tab] of ["Objects", "Panels", "Reading order", "Narration", "Values", "Course media", "Course"].entries()) {
      await toTab(page(), kb, tab);
      await screen(`The editor, ${tab}`, `06-${n + 1}-editor-${tab.toLowerCase().replace(/ /g, "-")}`);
    }
    // The slide with the picture, with the picture chosen: the editor as an author has it most of the time.
    await kb.push(/^2\. Their first week/, { back: true });
    await toTab(page(), kb, "Objects");
    await kb.push(/^Select Picture: /);
    await toTab(page(), kb, "Properties", { back: true });
    await screen("The editor, Properties of a picture", "07-editor-with-a-slide-open");
    same(await edges(app!, ".sb-canvas-stage", [93, 107, 120]), ["top", "right", "bottom", "left"], "a line shows where the slide ends, on every side");
  });

  await step("an arrow key held down, and words that come faster than the page can draw them, are all taken", async () => {
    const third = () => slidesOf(course())[2], words = () => third().objects.find(object => object.kind === "text")!;
    await kb.push(/^3\. New slide/, { back: true });
    await toTab(page(), kb, "Objects");
    await kb.push(/^Select Words: /);
    await toTab(page(), kb, "Properties", { back: true });
    await kb.tabTo(/^Slide canvas: /, { back: true });
    const from = words().box;
    await allAtOnce(page(), { held: "ArrowRight", times: 75 });
    await until(() => words().box, box => box.x === from.x + 75, "each of the 75 moves is made");
    await allAtOnce(page(), { held: "ArrowLeft", times: 75 });
    await until(() => words().box, box => box.x === from.x, "and each of the 75 back");
    const said = "Write to them before their first day. Say who will meet them, where, and at what time. Ask if there is anything they would like in place when they arrive, and see that it is there.";
    await kb.tabTo("Words");
    await kb.press("Control+a");
    await allAtOnce(page(), { words: said });
    same((await focus(page())).value, said, "every letter is in the field");
    await until(() => wordsOf(third())[0], now => now === said, "and on the disk");
    await saved(page(), "and the page says so");
    await kb.push(/^2\. Their first week/, { back: true });
  });

  // ---- Recordings and their captions ------------------------------------------------------------------------------------------
  const narrationOf = (n: number) => slidesOf(course())[n].narration, mediaOf = (name?: string) => course().media.find(item => item.id === name);
  const heard = page().locator(".sb-audio");
  /** Gives the slide that is open a narration: its script, and a recording chosen in the system's Open window. */
  const narrate = async (n: number, file: string, type: string) => {
    await toTab(page(), kb, "Narration");
    await kb.push("Add narration");
    await kb.fill("Script", SAID);
    await answer(app!, { open: file });
    await kb.push("Choose a recording");
    const narration = await until(() => narrationOf(n), now => Boolean(now?.media), "the slide has the recording"), item = mediaOf(narration!.media)!, bytes = readFileSync(file);
    same([narration!.script, item.src, item.kind, item.type, item.bytes], [SAID, `bucket:${sha256(bytes)}.${file.split(".").at(-1)}`, "audio", type, bytes.length], "with its script, as it was on the author's computer");
    ok(Math.abs(item.seconds! - 10.4) < 0.1, `it is as long as it is: ${item.seconds} seconds`);
    await until(() => heard.evaluate((node: HTMLAudioElement) => node.duration), length => Math.abs(length - item.seconds!) < 0.1, "and the editor can play it");
    return item.seconds!;
  };
  await step("keyboard: a slide is given a recording of the author's own, and captions made from its script; each is heard, saved as a file and marked as checked (axe)", async () => {
    const files = course().media.length;
    const long = await narrate(1, spoken, "audio/mpeg");
    same(course().media.length, files + 1, "one file more is in the course");
    await kb.push("Make captions from the script");
    const cues = (await until(() => mediaOf(narrationOf(1)!.captions)?.cues, all => Boolean(all?.length), "captions are made"))!;
    same(cues.map(cue => cue.text.replace(/\n/g, " ")).join(" "), SAID, "they are the words of the script, every one");
    ok(cues[0].start === 0 && Math.abs(cues.at(-1)!.end - long) < 0.1, `from the recording's start to its end: ${JSON.stringify(cues)}`);
    await kb.push("Play cue");
    await until(() => heard.evaluate((node: HTMLAudioElement) => !node.paused && node.currentTime > 0.2), playing => playing, "the first is played");
    await until(() => heard.evaluate((node: HTMLAudioElement) => node.paused), done => done, "and it stops by itself");
    const stopped = await heard.evaluate((node: HTMLAudioElement) => node.currentTime);
    ok(stopped >= cues[0].end && stopped < cues[0].end + 0.7, `where the next one starts: ${stopped} for ${cues[0].end}`);
    const copy = join(work, "mine", "First week.vtt");
    await answer(app!, { save: copy });
    await kb.push("Download the captions (WebVTT)", { back: true });
    await until(() => existsSync(copy) ? readFileSync(copy, "utf8") : "", words => words.startsWith("WEBVTT") && words.includes("The deadline is real."), "they are saved as a file where the author said");
    await answer(app!, { save: undefined });
    await kb.tabTo("Captions checked against the recording", { back: true });
    await kb.press("Space");
    await until(() => narrationOf(1)!.captionsChecked, checked => checked === true, "and marked as checked");
    await screen("The editor, Narration with a recording", "07-3-editor-narration");
  });
  await step("keyboard: the next slide is given a recording made on a phone, and captions from a file (axe)", async () => {
    await kb.push(/^3\. New slide/, { back: true });
    await narrate(2, onPhone, "audio/mp4");
    const captions = join(work, "mine", "Voice 001.srt"), lines: [string, string, string][] = [["00:00:00,000", "00:00:01,900", "The deadline is real."], ["00:00:01,900", "00:00:07,000", "We need the guidance ready, and we also\nneed to know whether people can use it."], ["00:00:07,000", "00:00:10,300", "What can we check before we send it?"]];
    writeFileSync(captions, lines.map(([from, to, words], n) => `${n + 1}\n${from} --> ${to}\n${words}\n`).join("\n"));
    await kb.chooseFiles("Import captions", [captions]);
    await kb.push("Import");
    const cues = await until(() => mediaOf(narrationOf(2)!.captions)?.cues, all => all?.length === 3, "the captions are the file's");
    same(cues, [{ start: 0, end: 1.9, text: lines[0][2] }, { start: 1.9, end: 7, text: lines[1][2] }, { start: 7, end: 10.3, text: lines[2][2] }], "with its words and its times");
    await screen("The editor, Narration with captions from a file", "07-4-editor-narration-captions");
    await kb.push(/^2\. Their first week/, { back: true });
  });

  // ---- A document for learners -----------------------------------------------------------------------------------------------
  await step("keyboard: a document of the author's own gets a Download button on the slide, and a place under More, in one step of Undo (axe)", async () => {
    const offered = () => ({ buttons: slidesOf(course())[1].objects.flatMap(object => object.kind === "button" ? [object] : []), files: course().downloads, documents: course().media.filter(item => item.kind === "document") });
    const counts = () => JSON.stringify(Object.values(offered()).map(all => all.length));
    await toTab(page(), kb, "Objects", { back: true });
    await choose(page(), kb, "Object to add", "Download button");
    await screen("The editor, a Download button for a course with no document", "07-6-editor-download-button");
    await answer(app!, { open: undefined });
    await kb.push("Choose a document");
    await until(async () => (await system(app!)).asked.at(-1), asked => asked === "open: Choose a file to add", "the system's Open window was asked for");
    same([counts(), await page().locator(".sb-side .sb-problem").count(), (await focus(page())).name], ["[0,0,0]", 0, "Choose a document"], "closing it adds nothing, says nothing is wrong, and the keyboard stays");
    // A picture is not a document: the page says what can be chosen.
    await answer(app!, { open: photograph });
    await kb.press("Enter");
    const [why] = await until(() => page().locator(".sb-side .sb-problem").allInnerTexts(), all => all.length === 1, "a picture is refused");
    same([counts(), /Word|PDF/.test(why)], ["[0,0,0]", true], `and the reason says what a document is: “${why}”`);
    await answer(app!, { open: sheet });
    await kb.press("Enter");
    await until(counts, now => now === "[1,1,1]", "the button is on the slide, and its file is in the course");
    const { buttons: [button], files: [file], documents: [item] } = offered(), bytes = readFileSync(sheet);
    same([button.label, button.when, file.title, file.media], [GET, [{ then: [{ do: "download", file: file.id }] }], "Planning sheet", item.id], "the button is named after the file and hands it over, and learners find it under More too");
    same([item.src, item.type, item.bytes, sha256(readFileSync(join(folderOf(id), "files", item.src!.slice(7))))], [`bucket:${sha256(bytes)}.pdf`, "application/pdf", bytes.length, sha256(bytes)], "the file kept with the course is the author's, byte for byte");
    await screen("The editor, a Download button just added", "07-7-editor-download-button-added");
    await kb.push("Undo", { back: true });
    await until(counts, now => now === "[0,0,0]", "one Undo takes back the button and its file");
    await kb.push("Redo");
    await until(counts, now => now === "[1,1,1]", "and Redo brings both back");
    await toTab(page(), kb, "Course media");
    ok((await page().locator(".sb-side").innerText()).includes("Learners find it under More, in Downloads and links."), "Course media says where learners find it");
    await screen("The editor, Course media with a document", "07-8-editor-media-document");
    await toTab(page(), kb, "Narration", { back: true });
    await saved(page(), "the course is saved");
  });

  // ---- The preview ----------------------------------------------------------------------------------------------------------
  await step("keyboard: in the preview the narration plays when it is asked to, its captions follow it, and the next slide's then goes on by itself (axe, the frame included)", async () => {
    await kb.push("Preview", { back: true });
    await until(() => heading(page()), words => words === `Preview: ${TITLE}`, "the preview opened");
    const frame = await player(page()), title = (words: string) => until(() => frame.locator("#slide-title").innerText(), now => now === words, `“${words}” is showing`);
    const now = () => frame.locator("main audio").evaluate((node: HTMLAudioElement) => ({ playing: !node.paused && !node.ended, time: node.currentTime })), caption = () => frame.locator("#caption-band").innerText();
    await title("Their first week");
    same([await now(), await caption()], [{ playing: false, time: 0 }, ""], "nothing is heard until it is asked for");
    await tabInto(kb, frame, "Play narration");
    await kb.press("Enter");
    await until(now, ({ playing, time }) => playing && time > 0.3, "the recording plays");
    await until(caption, words => words === "The deadline is real.", "with its first caption under the slide");
    await screen("The preview, a slide's narration playing", "07-5-preview-narration");
    // On to its last words with the keyboard, and to the next slide once it has ended.
    await tabInto(kb, frame, "Position");
    await kb.press("End");
    await kb.press("ArrowLeft", 2);
    await until(caption, words => words.endsWith("before we send it?"), "its last caption comes with its last words");
    await until(now, ({ playing }) => !playing, "it ends");
    await tabInto(kb, frame, "Next");
    await kb.press("Enter");
    await title("New slide");
    await until(now, ({ playing, time }) => playing && time > 0.3, "the next slide's recording, the one made on a phone, plays by itself");
    await until(caption, words => words === "The deadline is real.", "with the captions of its file");
    await tabInto(kb, frame, "Pause narration", { back: true });
    await kb.press("Enter");
    await until(now, ({ playing }) => !playing, "and it stops when it is asked to");
    await kb.push("Back to the editor", { back: true });
    await until(() => heading(page()), words => words === `Course: ${TITLE}`, "the editor is back");
    await kb.push(/^2\. Their first week/, { back: true });
  });
  await step("keyboard: the preview plays the course as learners will see it, and its question is answered (axe, the frame included)", async () => {
    await kb.push("Preview", { back: true });
    await until(() => heading(page()), words => words === `Preview: ${TITLE}`, "the preview opened");
    let frame = await player(page());
    await until(() => frame.locator("main").innerText(), words => words.includes("Their first week") && words.includes("Say hello on the first day."), "it opens at the slide that was open");
    await until(() => frame.locator("main img").evaluate((node: HTMLImageElement) => [node.complete, node.naturalWidth, node.alt]), seen => JSON.stringify(seen) === JSON.stringify([true, 1600, DESCRIPTION]), "with the author's picture and its description");
    await screen("The preview", "08-preview");
    // A file is handed over in the published course; here the page says so, and the course stays where it is.
    const says = () => page().locator("[data-preview-says]").innerText(), lead = await says(), inform = "A download saves its file in the published course. The preview does not save files.";
    await tabInto(kb, frame, GET);
    await kb.press("Enter");
    await until(says, words => words === inform, "the page says that the preview saves no files");
    same([(await system(app!)).asked.filter(asked => asked.startsWith("save:")).length, await focusIn(frame), await frame.locator("#slide-title").innerText()], [1, GET, "Their first week"], "none is saved, and the course is where it was");
    await screen("The preview, a download pressed", "08-1-preview-download");
    await tabInto(kb, frame, "Slide text");
    await kb.press("Enter");
    await until(says, words => words === lead, "the next thing done in the course takes the words away again");
    await kb.press("Escape");
    await choose(page(), kb, "Open at slide", "4. What would you do?");
    frame = await until(() => player(page()), one => one.url().includes(encodeURIComponent(slidesOf(course())[3].id)), "the preview went to the question");
    await until(() => frame.locator("main").innerText(), words => words.includes("What would you do first?"), "the question is shown");
    // Its choices may come in any order, so the one wanted is found by its words.
    await tabInto(kb, frame, /(Ask what would help|Leave them to settle in|Send them the handbook)$/);
    for (let n = 0; n < 3 && !(await tabInto(kb, frame, /./)).includes("Ask what would help"); n++) await kb.press("ArrowDown");
    await kb.press("Space");
    await tabInto(kb, frame, "Check my answer");
    await kb.press("Enter");
    await until(() => frame.locator("main").innerText(), words => words.includes("They know best what they need."), "the feedback the author wrote is shown");
    await screen("The preview, a question answered", "09-preview-question");
    // Reading view, and the size of a phone.
    await kb.tabTo("Slide view", { back: true });
    await kb.press("ArrowDown");
    await until(async () => (await player(page())).url(), address => address.includes("view=reading"), "the arrow keys choose reading view");
    await kb.tabTo("Wide screen", { back: true });
    await kb.press("ArrowDown", 2);
    same(await page().locator("[data-preview-frame]").evaluate(node => [node.clientWidth, node.clientHeight]), [390, 844], "and the size of a phone");
    frame = await player(page());
    await screen("The preview, reading view on a phone", "10-preview-phone");
    await kb.push("Back to the editor", { back: true });
    await until(() => heading(page()), words => words === `Course: ${TITLE}`, "the editor is back");
    same(await page().locator(".sb-slide-heading").innerText(), "Slide: What would you do?", "at the slide the preview was at");
  });

  // ---- Publishing ------------------------------------------------------------------------------------------------------------
  const published = join(places.courses, "Published", TITLE), names = [`${NAME}-scorm12.zip`, `${NAME}-web.zip`, `${NAME}.slide-course.zip`];
  /** What a package's start page says of the application the course is for: in its header, and in the address its links open. */
  const front = (file: string) => { const words = Buffer.from(zipFile(readFileSync(file), "index.html") ?? "").toString("utf8"); return { application: /<strong>(One D[SH][SD])<\/strong>/.exec(words)?.[1], site: /data-site="([^"]*)"/.exec(words)?.[1] }; };
  const holds = (file: string, name: string) => zipFiles(readFileSync(file)).some(one => one.name === name);
  const DSD = { application: "One DSD", site: "https://dsd.peopleaccessculture.com" }, DHS = { application: "One DHS", site: "https://dhs.peopleaccessculture.com" };
  await step("keyboard: the course is published: three files, where the page says they are, and what each is for (axe)", async () => {
    await kb.push("Publish");
    same(await heading(page()), "Publish this course", "the Publish dialog");
    await hears(page(), /^Nothing stops publishing\. /, "the check ran, and nothing stops publishing");
    await page().getByText("No versions yet.").waitFor();
    await screen("Publish, before", "11-publish");
    await kb.push("Publish a new version");
    await hears(page(), "Version 1 is published. It will not change; publishing again makes a new version.", "the page says it is published", 60000);
    same(await page().locator("[data-published-folder] .sb-where").innerText(), published, "it says where the files are");
    same(everyFile(published), names, "the three files are there, and nothing else is");
    same((await page().locator("[data-published-folder] li").allInnerTexts()).sort(), [
      `${NAME}-scorm12.zip The TrainLink file (SCORM 1.2). Add it to a learning system such as TrainLink as it is, without unzipping it.`,
      `${NAME}-web.zip The web copy. Unzip it and open index.html to see the course in a browser, or put its files on any web server.`,
      `${NAME}.slide-course.zip The course file. Keep it: it opens in Slide Builder again at any time, with everything in the course.`,
    ], "and what each one is for");
    same([front(join(published, names[0])), front(join(published, names[1]))], [DSD, DSD], "both packages are One DSD's, in their header and their links");
    same([holds(join(published, names[0]), "imsmanifest.xml"), holds(join(published, names[1]), "imsmanifest.xml")], [true, false], "the TrainLink file has its manifest, and the web copy has none");
    same(names.slice(0, 2).map(name => sha256(zipFile(readFileSync(join(published, name)), `downloads/${TAKEN}`) ?? new Uint8Array())), [sha256(readFileSync(sheet)), sha256(readFileSync(sheet))], "both hold the author's document, under the name learners get it by");
    same(halfMade(), [], "no file is half-made");
    await screen("Publish, a version published", "12-published");
    await kb.push("Open the folder");
    await until(async () => (await system(app!)).opened, opened => opened.at(-1) === published, "Open the folder hands that folder to the system");
  });

  await step("keyboard: a version's package is saved again wherever the author chooses, the same as the one that was published", async () => {
    const copy = join(work, "mine", "A copy for a colleague.zip");
    // The Save window is closed without a choice first: nothing is saved, and nothing is said to be wrong.
    const before = await said(page());
    await kb.push("Download the TrainLink file (SCORM 1.2) of version 1");
    await until(async () => (await system(app!)).asked, asked => /^save: Save the published file \| .*meeting-a-new-colleague-scorm12\.zip$/.test(asked.at(-1) ?? ""), "the system's Save window offers its name");
    same([await said(page()), existsSync(copy)], [before, false], "closing it saves nothing and says nothing");
    await answer(app!, { save: copy });
    await kb.press("Enter");
    await hears(page(), `Saved ${NAME}-scorm12.zip.`, "the page says it is saved");
    same(sha256(readFileSync(copy)), sha256(readFileSync(join(published, names[0]))), "it is the same file");
    await kb.press("Escape");
    await until(() => focus(page()), now => now.name === "Publish", "closing the dialog gives the keyboard back to its button");
  });

  // ---- The same course by mouse --------------------------------------------------------------------------------------------------
  // Each click here is the pointer's own, at the middle of what is clicked, and what is there has to take it.
  const pictureOn = () => slidesOf(course())[1].objects.find(object => object.kind === "picture")!.box;
  const undo = page().getByRole("button", { name: "Undo", exact: true });
  await step("by mouse: the picture is chosen on the slide, moved and made smaller, and Undo puts it back", async () => {
    await page().locator(`[data-slide-button="${slidesOf(course())[1].id}"]`).click();
    await until(() => page().locator("#sb-slide-heading").innerText(), words => words === "Slide: Their first week", "a click opens the slide");
    await page().locator(".sb-canvas-stage").scrollIntoViewIfNeeded();
    const from = pictureOn(), middle = [from.x + from.w / 2, from.y + from.h / 2] as const;
    await page().mouse.click(...await onSlide(page(), middle));
    await until(() => page().locator(".sb-canvas-stage .sb-selected").count(), count => count === 1, "a click on the picture chooses it");
    ok((await page().locator(".sb-editor").innerText()).includes("1 object selected: Picture."), "and the page says so in words");
    // Dragged as it is, it goes to the nearest line of the grid, or in line with something else on the slide.
    await drag(page(), await onSlide(page(), middle), await onSlide(page(), [middle[0] - 43, middle[1] + 5]));
    const moved = await until(pictureOn, box => box.x !== from.x, "it moves with the pointer");
    ok(Math.abs(moved.x - (from.x - 43)) <= 12 && Math.abs(moved.y - (from.y + 5)) <= 12 && moved.w === from.w && moved.h === from.h, `it is where it was dropped, the same size: ${JSON.stringify(moved)}`);
    // Its lower right corner is dragged with Alt held, so it stops exactly where the pointer does.
    const corner = [moved.x + moved.w, moved.y + moved.h] as const;
    await drag(page(), await onSlide(page(), corner), await onSlide(page(), [corner[0] - 120, corner[1] - 100]), { free: true });
    const smaller = await until(pictureOn, box => box.w !== moved.w, "its corner moves with the pointer");
    ok(smaller.x === moved.x && smaller.y === moved.y && Math.abs(smaller.w - (moved.w - 120)) <= 2 && Math.abs(smaller.h - (moved.h - 100)) <= 2, `its corner is where it was dropped: ${JSON.stringify(smaller)}`);
    await undo.click();
    await until(pictureOn, box => JSON.stringify(box) === JSON.stringify(moved), "Undo gives it its size back");
    await undo.click();
    await until(pictureOn, box => JSON.stringify(box) === JSON.stringify(from), "and then its place");
  });

  await step("by mouse and by keyboard: a slide's words are written a line at a time, and its photograph is chosen where it goes, each undone in one step (axe)", async () => {
    await page().getByLabel("Design of the new slide").selectOption({ label: "Words on navy beside a photograph" });
    await page().getByRole("button", { name: "Add slide", exact: true }).click();
    const added = await until(() => slidesOf(course()).find(slide => slide.design === "words-on-navy"), slide => slide !== undefined, "the slide is there");
    const now = () => slidesOf(course()).find(slide => slide.id === added!.id)!;
    const lines = () => now().objects.flatMap(object => object.kind === "shape" ? (object.paragraphs ?? []).map(line => [line.style, line.runs.map(part => part.text).join("")]) : []);
    const middleOf = (role: "title" | "body") => { const { x, y, w, h } = placeholderFor("words-on-navy", role)!.box; return onSlide(page(), [x + w / 2, y + h / 2]); };
    const started = lines();
    await page().mouse.dblclick(...await middleOf("body"));
    await until(() => focus(page()), at => at.name === "Words" && at.tag === "textarea", "two clicks on the words go to their field");
    await kb.write("Say hello\nAsk what would help\nIntroduce the team");
    await until(lines, all => JSON.stringify(all) === JSON.stringify([["body", "Say hello"], ["body", "Ask what would help"], ["body", "Introduce the team"]]), "what is typed takes the place of the words the slide started with, a paragraph for each line");
    // Bold and a link, for the words selected in the box: no marks are typed.
    const runs = () => now().objects.flatMap(object => object.kind === "shape" ? (object.paragraphs ?? []).at(-1)?.runs ?? [] : []);
    await kb.press("Shift+Home");
    await kb.press("Control+b");
    await until(runs, all => JSON.stringify(all) === JSON.stringify([{ text: "Introduce the team", strong: true }]), "Ctrl+B makes the selected words bold, in the course's file");
    await kb.press("Control+k");
    await page().getByRole("dialog", { name: "Link" }).waitFor();
    await kb.write("mn.gov/dhs");
    await screen("The editor, a link's address", "07-0-editor-link");
    await kb.press("Enter");
    await until(runs, all => JSON.stringify(all) === JSON.stringify([{ text: "Introduce the team", strong: true, href: "https://mn.gov/dhs" }]), "Ctrl+K makes them a link, and its address gets its https:");
    await until(() => focus(page()), at => at.name === "Words" && at.tag === "textarea", "the keyboard is in the box again");
    await undo.click();
    await undo.click();
    await until(runs, all => JSON.stringify(all) === JSON.stringify([{ text: "Introduce the team" }]), "each is one step of Undo");
    await undo.click();
    await until(lines, all => JSON.stringify(all) === JSON.stringify(started), "one more takes back all of the typing");
    await page().getByRole("button", { name: "Redo", exact: true }).click();
    await choose(page(), kb, "Style", "Bulleted list");
    await until(lines, all => all.length === 3 && all.every(([style]) => style === "list"), "one choice makes every line a row of a list");
    // The place the design keeps for a photograph is the next stop after the slide.
    const media = course().media.length, place = page().locator("[data-picture-place]");
    await kb.tabTo(/^Slide canvas: /, { back: true });
    await kb.press("Tab");
    same((await focus(page())).name, "Choose a picture", "the button that chooses the photograph comes right after the slide");
    await screen("The editor, a photograph's place", "07-1-editor-photograph-place");
    await answer(app!, { open: undefined });
    await kb.press("Enter");
    await until(async () => (await system(app!)).asked.at(-1), asked => asked === "open: Choose a file to add", "the system's Open window was asked for");
    same([await place.count(), await place.locator(".sb-problem").count(), (await focus(page())).name], [1, 0, "Choose a picture"], "closing it changes nothing, says nothing is wrong, and the keyboard stays");
    const other = makePhotograph(join(work, "mine", "Another field.png"), 900, 1200);
    await answer(app!, { open: other });
    await kb.press("Enter");
    const pictures = () => now().objects.flatMap(object => object.kind === "picture" ? [object] : []);
    const [put] = await until(pictures, all => all.length === 1, "the photograph is on the slide");
    same([put.box, put.role, course().media.length, course().media.find(item => item.id === put.media)?.src], [placeholderFor("words-on-navy", "picture")!.box, "picture", media + 1, `bucket:${sha256(readFileSync(other))}.png`], "in the place kept for it, and in the course's media");
    await until(() => focus(page()), at => at.name === "Description" && at.tag === "textarea", "the keyboard goes on to its description");
    await kb.write("Another green field.");
    await until(() => pictures()[0].alt, words => words === "Another green field.", "the description is on the disk");
    await screen("The editor, a photograph just chosen", "07-2-editor-photograph");
    await undo.click();
    await undo.click();
    await until(() => [pictures().length, course().media.length], counts => JSON.stringify(counts) === JSON.stringify([0, media]), "two Undos take back the description and the photograph, and nothing of it is left in the course's media");
    same(await place.count(), 1, "its place is there again");
    // The title is written the same way; then the slide is taken away again.
    await page().mouse.dblclick(...await middleOf("title"));
    await until(() => focus(page()), at => at.name === "Slide title", "two clicks on the title go to its field");
    await kb.write("The first morning");
    await until(() => now().title, words => words === "The first morning", "the slide has its title");
    await page().getByRole("button", { name: "More for slide The first morning", exact: true }).click();
    await page().getByRole("menuitem", { name: "Delete", exact: true }).click();
    await until(() => slidesOf(course()).some(slide => slide.id === added!.id), there => !there, "and it is deleted again");
    await saved(page(), "the course is saved");
  });

  await step("by mouse: a slide is duplicated, renamed and deleted from its menu, and Undo brings it back (axe on the menu and the dialog)", async () => {
    const titles = () => slidesOf(course()).map(slide => slide.title), before = titles();
    const choose = async (slide: string, item: string) => {
      await page().getByRole("button", { name: `More for slide ${slide}`, exact: true }).click();
      await page().getByRole("menuitem", { name: item, exact: true }).click();
    };
    await choose("What would you do?", "Duplicate");
    await until(titles, now => now.length === before.length + 1, "Duplicate makes another slide like it");
    const [copy] = titles().slice(-1);
    await page().getByRole("button", { name: `More for slide ${copy}`, exact: true }).last().click();
    await page().getByRole("menuitem", { name: "Rename", exact: true }).waitFor();
    await screen("The editor, a slide's menu", "13-slide-menu");
    await page().getByRole("menuitem", { name: "Rename", exact: true }).click();
    await until(() => heading(page()), words => words === "Rename the slide", "Rename asks for the new title");
    await screen("Rename the slide");
    await page().locator("dialog[open]").getByLabel("Slide title", { exact: true }).fill("What would you ask?");
    await page().locator("dialog[open]").getByRole("button", { name: "Apply", exact: true }).click();
    await until(titles, now => now.at(-1) === "What would you ask?", "the slide has its new title");
    await choose("New slide", "Delete");
    await until(titles, now => !now.includes("New slide"), "Delete takes the slide away");
    await hears(page(), "Deleted slide “New slide”. Undo is available", "and the page says so, and how it is brought back");
    await undo.click();
    await until(titles, now => now.includes("New slide"), "Undo brings it back");
    await choose("New slide", "Delete");
    await until(titles, now => JSON.stringify(now) === JSON.stringify([TITLE, "Their first week", "What would you do?", "What would you ask?"]), "and it is deleted for good");
    await saved(page(), "the course is saved");
  });

  await step("by mouse: the course is for One DHS now, is published again, and its packages say One DHS; version 1 still says One DSD", async () => {
    await page().getByRole("tab", { name: "Course", exact: true }).click();
    await page().getByLabel("One DHS", { exact: true }).click();
    await until(() => course().application, value => value === "dhs", "the course file says which application the course is for");
    await saved(page(), "the course is saved");
    await page().getByRole("button", { name: "Publish", exact: true }).click();
    await hears(page(), /^Nothing stops publishing\. /, "nothing stops publishing");
    await page().getByRole("button", { name: "Publish a new version", exact: true }).click();
    await hears(page(), "Version 2 is published. It will not change; publishing again makes a new version.", "version 2 is published", 60000);
    same([front(join(published, names[0])), front(join(published, names[1]))], [DHS, DHS], "both packages are One DHS's, in their header and their links");
    same(await page().locator("[data-version]").evaluateAll(rows => rows.map(row => (row as HTMLElement).dataset.version)), ["2", "1"], "both versions are listed, newest first");
    const first = join(work, "mine", "Version 1.zip");
    await answer(app!, { save: first });
    await page().locator('[data-version="1"] [data-download="web"]').click();
    await hears(page(), `Saved ${NAME}-web.zip.`, "version 1 is saved again");
    same(front(first), DSD, "it is as it was published");
    await page().locator("dialog[open]").getByRole("button", { name: "Close", exact: true }).click();
    same(halfMade(), [], "no file is half-made");
  });

  await step("the packages are the ones the website's own export makes from the same course, byte for byte", async () => {
    const version = JSON.parse(readFileSync(join(folderOf(id), "published", "2.json"), "utf8")) as { file: unknown }, source = join(work, `${NAME}.slides.json`), out = join(repo, "dist", "courses");
    writeFileSync(source, JSON.stringify(version.file));
    const had = existsSync(out);
    const made = await run(process.execPath, ["scripts/courses/export.ts", source, "--media", join(folderOf(id), "files")], { cwd: repo, wait: 120000 });
    same(made.code, 0, `the export finished:\n${made.out.slice(-1500)}`);
    const mine = names.slice(0, 2).map(name => sha256(readFileSync(join(published, name)))), theirs = names.slice(0, 2).map(name => sha256(readFileSync(join(out, name))));
    for (const name of names.slice(0, 2)) rmSync(join(out, name), { force: true });
    if (!had) rmSync(join(repo, "dist"), { recursive: true, force: true });
    same(mine, theirs, "the TrainLink file and the web copy");
  });
  await step("a learner can take the published course, by keyboard, in both packages (scripts/slides/check-packages.mjs)", async () => {
    const checked = await run(process.execPath, ["scripts/slides/check-packages.mjs", join(work, `${NAME}.slides.json`), "--media", join(folderOf(id), "files")], { cwd: repo, wait: 600000, env: { PLAYWRIGHT: join(desktop, "tests/e2e/browser.cjs"), AXE: axePath } });
    same(checked.code, 0, `the package checker passed:\n${checked.out.slice(-3000)}`);
    console.log(`      ${checked.out.trim().split("\n").at(-1)}`);
  }, 600000);

  // ---- A course file ------------------------------------------------------------------------------------------------------------------
  const file = join(work, "mine", "To send to a colleague.slide-course.zip");
  const list = async () => { await kb.push("Your slide courses", { back: true }); await until(() => heading(page()), words => words === "Your slide courses", "the list is showing"); await page().locator("[data-course-table]").waitFor(); };
  const secondId = await step("keyboard: the course is saved as a file, and the file opens as a second course, the same as the first, with its picture", async () => {
    await answer(app!, { save: file, open: file });
    await kb.push("Download the course file");
    await hears(page(), "The course file is saved.", "the page says the file is saved");
    ok((await system(app!)).asked.at(-1)!.startsWith("save: Save the course file | ") && existsSync(file), "it is where the system's Save window said");
    await list();
    await kb.push("Open a course file");
    await until(() => heading(page()), words => words === `Course: ${TITLE}`, "the course file opened as a course");
    const other = kept().find(one => one !== id);
    ok(other && kept().length === 2, `there are two courses now: ${kept().join(", ")}`);
    // An id of its own is all that is different.
    const { id: mine, ...was } = course(), { id: theirs, ...now } = onDisk(other);
    same([mine, theirs], [id, other], "each course has its own id");
    same(now, was, "the second course is the same as the first");
    same(prints(join(folderOf(other), "files")), usedFiles(), "with the author's picture, byte for byte, and no file the course does not use");
    same(existsSync(join(folderOf(other), "published")), false, "and it starts with no published version of its own");
    return other;
  });

  await step("a course file that cannot be opened says why, as text and nothing else, from the list and from the menu (axe)", async () => {
    await list();
    // A file from someone else, with markup where its words should be, and a box that is no box.
    const strange = join(work, "mine", "From someone else.slides.json"), mark = "<img src=x onerror=\"window.marked=1\"><b>bold</b>";
    const broken = JSON.parse(JSON.stringify({ format: "slides", ...(JSON.parse(readFileSync(join(folderOf(id), "course.json"), "utf8")) as { file: object }).file })) as { course: SlideCourse };
    slidesOf(broken.course)[1].title = mark;
    slidesOf(broken.course)[1].objects[0].box = { x: -9000, y: 0, w: 10, h: 10 };
    writeFileSync(strange, JSON.stringify(broken));
    await answer(app!, { open: strange });
    await kb.push("Open a course file");
    const words = await until(() => page().locator(".sb-problems").innerText(), said => said.length > 0, "the page says why");
    ok(words.includes(mark), `it quotes the file, markup and all: ${words}`);
    ok(words.endsWith("box.x: This must be at least 0."), `and says in plain words what is wrong: ${words}`);
    same(await page().evaluate(() => [document.querySelectorAll(".sb-problems img, .sb-problems b").length, "marked" in window]), [0, false], "and the markup is words on the page, not a part of it");
    await screen("The list, a course file refused", "14-file-refused");
    await menu(app!, "File", "Open a course file");
    await until(() => heading(page()), title => title === "The course file was not opened", "from the menu it is said in a dialog");
    ok((await page().locator("dialog[open]").innerText()).includes(mark), "in the same words");
    same(await page().evaluate(() => [document.querySelectorAll("dialog[open] img, dialog[open] b").length, "marked" in window]), [0, false], "as text there too");
    await screen("A course file refused, from the menu");
    await kb.press("Escape");
    same(kept().length, 2, "nothing was added");
  });

  await step("by mouse: in the list, a course is duplicated, deleted and restored, and each time the page says so (axe)", async () => {
    const rows = page().locator("[data-course-table] tbody tr");
    const click = (which: string, name: string) => rows.filter({ has: page().locator(`[data-course-link="${which}"]`) }).getByRole("button", { name: new RegExp(`^${name}`) }).click();
    same(await rows.count(), 2, "two courses are listed");
    await click(id, "Duplicate");
    await hears(page(), `Made a copy: “${TITLE} (copy)”.`, "a copy is made, and the page says what it is called");
    same([await rows.count(), kept().length], [3, 3], "it is in the list and on the disk");
    const copy = kept().find(one => one !== id && one !== secondId)!;
    same(prints(join(folderOf(copy), "files")), usedFiles(), "with the picture");
    await click(copy, "Delete");
    await hears(page(), `Deleted “${TITLE} (copy)”. You can restore it from Deleted courses.`, "it is deleted, and the page says how it is brought back");
    same(await rows.count(), 2, "it is not in the list");
    await screen("The list, with a deleted course", "15-list");
    await page().locator(`[data-restore="${copy}"]`).click();
    await hears(page(), `Restored “${TITLE} (copy)”.`, "it is restored");
    same(await rows.count(), 3, "it is in the list again");
    await click(copy, "Delete");
    await until(() => rows.count(), count => count === 2, "and is deleted again");
  });

  // ---- The menu ------------------------------------------------------------------------------------------------------------------------
  await step("the menu is plain: File, Edit, View and Help, each command with a letter or a key of its own", async () => {
    const shown = await app!.app.evaluate(({ Menu }) => Menu.getApplicationMenu()!.items.map(top => ({ label: top.label, items: top.submenu!.items.filter(item => item.visible && item.type !== "separator").map(item => `${item.label}${item.accelerator ? ` [${item.accelerator}]` : ""}`) })));
    same(shown.map(top => top.label), ["&File", "&Edit", "&View", "&Help"], "the menus");
    same(shown[0].items, ["&New course [CmdOrCtrl+N]", "&Open a course file… [CmdOrCtrl+O]", "Open the &courses folder", "&Where courses are kept", "&Quit [CmdOrCtrl+Q]"], "File");
    same(shown[1].items.map(item => item.replace(/&/g, "").replace(/ \[.*$/, "")), ["Undo", "Redo", "Cut", "Copy", "Paste", "Delete", "Select All"], "Edit");
    same(shown[2].items.map(item => item.replace(/^(&?)Toggle Full Screen.*$|^&Full screen.*$/, "&Full screen")), ["&Larger text [CmdOrCtrl+Plus]", "&Smaller text [CmdOrCtrl+-]", "&Actual size [CmdOrCtrl+0]", "&Full screen"], "View");
    same(shown[3].items, ["&About Slide Builder"], "Help");
  });
  const zoom = () => app!.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.getZoomFactor());
  /** Opens a course from the list, by keyboard. Two courses here have the same title, so the one wanted is known by where its link goes. */
  const openCourse = async (which: string, title = TITLE) => {
    const on = () => page().evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.courseLink);
    for (let n = 0; await on() !== which; n++) { ok(n < 60, `the Tab key never reached the link to “${title}”`); await kb.press("Tab"); }
    await kb.press("Enter");
    await until(() => heading(page()), words => words === `Course: ${title}`, "the course opened");
  };
  await step("real keys: Ctrl+Z undoes on the slide, Ctrl+N goes to a new course, Ctrl+O shows the Open window, and Ctrl with plus, minus and zero change the text size", async () => {
    await openCourse(id);
    await kb.push(/^2\. Their first week/);
    await toTab(page(), kb, "Objects");
    await kb.push(/^Select Picture: /);
    await kb.tabTo(/^Slide canvas: /, { back: true });
    const from = pictureOn();
    await kb.press("ArrowRight");
    await until(pictureOn, box => box.x === from.x + 1, "an arrow key moves the picture");
    // The keys below are pressed on the window itself, so they meet the program's menu before the page.
    await realKeys(app!, "ctrl+z");
    await until(pictureOn, box => box.x === from.x, "Ctrl+Z puts it back");
    await realKeys(app!, "ctrl+n");
    await until(() => heading(page()), words => words === "Your slide courses", "Ctrl+N shows the list");
    await until(() => focus(page()), now => now.name === "Title of the new course", "with the keyboard in the title of a new course");
    await realKeys(app!, "ctrl+equal");
    await until(zoom, factor => Math.abs(factor - 1.1) < 0.001, "Ctrl and = makes the text larger");
    await realKeys(app!, "ctrl+shift+plus");
    await until(zoom, factor => Math.abs(factor - 1.25) < 0.001, "Ctrl and + makes it larger again");
    await realKeys(app!, "ctrl+minus");
    await until(zoom, factor => Math.abs(factor - 1.1) < 0.001, "Ctrl and - makes it smaller");
    await realKeys(app!, "ctrl+0");
    await until(zoom, factor => factor === 1, "Ctrl and 0 is the actual size");
    const asked = (await system(app!)).asked.length;
    await answer(app!, { open: undefined });
    await realKeys(app!, "ctrl+o");
    await until(async () => (await system(app!)).asked, all => all.length === asked + 1 && all.at(-1) === "open: Open a course file", "Ctrl+O shows the system's Open window");
    same([await heading(page()), await page().locator("dialog[open]").count()], ["Your slide courses", 0], "and closing it without a choice changes nothing");
  });
  await step("menu: the courses folder is handed to the system to open, and About says the program's name and version (axe)", async () => {
    await menu(app!, "File", "Open the courses folder");
    await until(async () => (await system(app!)).opened, opened => opened.at(-1) === places.courses, "Open the courses folder");
    await menuDialog(app!, "Help", "About Slide Builder", "About Slide Builder");
    ok((await page().locator("dialog[open]").innerText()).includes("Slide Builder, version 0.1.0"), "the name and the version");
    await screen("About", "16-about");
    await kb.press("Escape");
    await until(() => page().locator("dialog[open]").count(), open => open === 0, "Esc closes it");
  });

  // ---- Where courses are kept ----------------------------------------------------------------------------------------------------------
  const settings = join(places.data, "settings.json");
  await step("menu: Where courses are kept shows the folder; the courses are moved only when none is open, and only after the person is told what will happen (axe)", async () => {
    await openCourse(id);
    await menuDialog(app!, "File", "Where courses are kept", "Where courses are kept");
    const dialog = page().locator("dialog[open]");
    same(await page().locator("[data-where-path]").innerText(), places.courses, "the folder is shown");
    ok((await dialog.innerText()).includes("To move the courses to another place, close the open course first.") && await page().locator("[data-plan-move]").count() === 0, "with a course open, no move is offered, and the page says why");
    await kb.press("Escape");
    await list();
    await menuDialog(app!, "File", "Where courses are kept", "Where courses are kept");
    await screen("Where courses are kept", "17-where-courses-are-kept");
    await answer(app!, { folder: undefined });
    await kb.push("Move the courses to another place");
    await until(() => page().locator("[data-where-said]").innerText(), words => words === "No folder was chosen.", "closing the folder window changes nothing");
    // The folder chosen has something else in it, so the courses get a folder of their own inside it.
    writeFileSync(join(elsewhere, "Something else.txt"), "Not a course.");
    await answer(app!, { folder: elsewhere });
    await kb.push("Move the courses to another place", { back: true });
    await page().locator("[data-move-plan]").waitFor();
    const plan = await page().locator("[data-move-plan]").innerText();
    // The deleted course can still be restored, so it goes along with the two that are listed.
    ok(plan.startsWith("Move the courses?") && plan.includes(places.courses) && plan.includes(join(elsewhere, "Slide Builder")) && plan.includes("Your 3 courses, with their versions and files, and everything you have published, will be copied to the folder you chose."), `the plan is spelled out: ${plan}`);
    await screen("Where courses are kept, before a move", "18-before-a-move");
    await kb.push("Leave the courses where they are");
    await until(() => page().locator("[data-move-plan]").count(), count => count === 0, "the plan is put away");
    same([existsSync(join(elsewhere, "Slide Builder")), kept().length], [false, 3], "and nothing was moved");
  });
  await step("keyboard: the courses are moved to another folder, every file the same, and the old copies are taken away", async () => {
    const before = prints(places.courses), from = places.courses, to = join(elsewhere, "Slide Builder");
    await kb.push("Move the courses to another place", { back: true });
    await page().locator("[data-move-plan]").waitFor();
    await kb.push("Move the courses there");
    await until(() => page().locator("[data-where-said]").innerText(), words => words === "Your courses are now kept in this folder.", "the page says they are moved", 60000);
    places.courses = to;
    same(prints(to), before, "every file is in the new folder, the same as it was");
    same(everyFile(from), [], "nothing is left in the old one");
    same((JSON.parse(readFileSync(settings, "utf8")) as { coursesFolder: string }).coursesFolder, to, "the program remembers the new folder");
    same(await page().locator("[data-where-path]").innerText(), to, "and shows it");
    same(readFileSync(join(elsewhere, "Something else.txt"), "utf8"), "Not a course.", "what else was there is as it was");
    await kb.press("Escape");
    same(await page().locator("[data-course-link]").count(), 2, "the courses are still in the list");
  });

  // ---- Closed, and started again -----------------------------------------------------------------------------------------------------------
  await step("the program is closed while words are being typed, started again, and everything is there", async () => {
    await openCourse(id);
    // The list says where each slide is now: the slide before this one was deleted, so it is the third. The number kept
    // with its learners' progress, which no screen shows, is still its own.
    await kb.push(/^3\. What would you do\?/);
    same(slidesOf(course())[2].number, 4, "a slide keeps its own number in the course's file");
    await toTab(page(), kb, "Properties");
    await kb.fill("Slide title", "What would you do first?");
    // At once, with nothing saved yet: the last words are kept on the way out.
    const typed = slidesOf(course())[2].title;
    await quit(app!); app = undefined;
    ok(typed !== "What would you do first?", "the program was closed before the words were saved");
    const was = course();
    same(slidesOf(was).map(slide => slide.title), [TITLE, "Their first week", "What would you do first?", "What would you ask?"], "the words typed last are on the disk");
    same([halfMade(), existsSync(join(places.data, "Courses not kept")) ? readdirSync(join(places.data, "Courses not kept")) : []], [[], []], "with nothing half-made, and nothing put aside");
    app = await begin();
    await windowOf(app, 1440, 900);
    same([await heading(page()), await page().locator("[data-course-link]").count(), await page().locator("[data-found]").count()], ["Your slide courses", 2, 0], "the courses are listed, and there is nothing to be told");
  });
  kb = keys(page());
  await step("keyboard: the course opens as it was left: its words, its picture, its question and its published versions", async () => {
    await openCourse(id);
    await kb.push(/^2\. Their first week/);
    const drawn = page().frameLocator(".sb-canvas-stage iframe").locator("#frame");
    await until(() => drawn.locator("img").evaluate((node: HTMLImageElement) => [node.complete, node.naturalWidth]), seen => JSON.stringify(seen) === "[true,1600]", "the author's picture is drawn");
    ok((await drawn.innerText()).includes("Ask what would help, and listen to the answer."), "with the words beside it");
    await kb.push(/^3\. What would you do first\?/);
    await toTab(page(), kb, "Objects");
    await kb.push(/^Select Practice question: /);
    await toTab(page(), kb, "Properties", { back: true });
    await kb.tabTo("Question");
    same((await focus(page())).value, "A new colleague looks unsure on their first day. What would you do first?", "the question is in its field");
    await kb.push("Publish", { back: true });
    await until(() => page().locator("[data-version]").count(), count => count === 2, "both published versions are listed");
    await kb.press("Escape");
    await saved(page(), "and nothing was changed by opening it");
    await list();
    await picture(app!, "19-list-with-courses");
  });

  // ---- Larger text -------------------------------------------------------------------------------------------------------------------------
  await step("a small screen and larger text: in a window of 1280 by 720 at 200%, every screen fits, starts in sight, and has nothing cut off (axe on each)", async () => {
    await windowOf(app!, 1280, 720);
    for (let n = 0; n < 5; n++) await menu(app!, "View", "Larger text");
    await until(zoom, factor => factor === 2, "the text is at 200%");
    const large = async (name: string) => { same(await outOfSight(page()), undefined, `${name}: what has the keyboard is in sight`); await screen(`${name}, at 200%`, `20-200-${name.toLowerCase().replace(/[^a-z]+/g, "-")}`); };
    /** Every control the Tab key lands on is in sight: none is left under the edge of the window, or of the panel it is in. */
    const inSight = async (name: string, times: number) => {
      const hidden: string[] = [];
      for (let n = 0; n < times; n++) { await kb.press("Tab"); const where = await outOfSight(page()); if (where) hidden.push(where); }
      same(hidden, [], `${name}: each of the next ${times} controls the Tab key landed on was in sight`);
    };
    await large("The list");
    await inSight("The list", 20);
    await menuDialog(app!, "File", "Where courses are kept", "Where courses are kept");
    await large("Where courses are kept");
    await kb.press("Escape");
    await openCourse(id);
    await large("The editor");
    await inSight("The editor", 60);
    await kb.push(/^2\. Their first week/, { back: true });
    for (const tab of ["Objects", "Panels", "Reading order", "Narration", "Values", "Course media", "Course", "Properties"]) { await toTab(page(), kb, tab, { back: tab !== "Objects" }); await large(`The editor, ${tab}`); }
    await kb.push(/More for slide Their first week$/, { back: true });
    await large("A slide's menu");
    await kb.press("Escape");
    await kb.push("Check", { back: true });
    await until(() => focus(page()), now => now.tag === "h2", "the check opens");
    await large("The check");
    await kb.push("Close the check");
    await kb.push("Publish");
    await hears(page(), /^Nothing stops publishing\. /, "the Publish dialog is ready");
    await until(() => page().locator("[data-version]").count(), count => count === 2, "with both published versions");
    await large("Publish");
    await kb.press("Escape");
    await kb.push("Preview", { back: true });
    await until(() => heading(page()), words => words === `Preview: ${TITLE}`, "the preview opens");
    await player(page());
    await large("The preview");
    await kb.push("Back to the editor", { back: true });
    await until(() => heading(page()), words => words === `Course: ${TITLE}`, "the editor is back");
    await list();
    await menu(app!, "View", "Actual size");
    await until(zoom, factor => factor === 1, "the text is its actual size again");
  }, 600000);
  await step("the program quits from its menu", async () => { await quit(app!); app = undefined; });

  // ---- When the courses folder is not there ---------------------------------------------------------------------------------------------------
  // Each run below has folders of its own, beside the main run's, so nothing here touches the courses above.
  /** Starts a course by keyboard, from the list of courses, and gives its id. */
  const startCourse = async (title: string, own: Places) => {
    const before = kept(own);
    await kb.fill("Title of the new course", title);
    await kb.press("Enter");
    await until(() => heading(page()), words => words === `Course: ${title}`, `“${title}” opened`);
    await saved(page(), "it is saved");
    return kept(own).find(one => !before.includes(one))!;
  };
  /** Starts the program in the folders of a run, with the keyboard ready. */
  const beginIn = async (own: Places) => { app = await begin(own); await windowOf(app, 1440, 900); kb = keys(page()); };
  await step("a courses folder that is not where it was: the page says so and makes nothing in its place, and Look again opens it once it is back (axe)", async () => {
    const own = placesFor("missing");
    await beginIn(own);
    const course = await startCourse("Kept on a drive", own);
    await quit(app!); app = undefined;
    const before = prints(own.courses), away = `${own.courses} (not connected)`;
    // The drive is unplugged, or the folder is renamed.
    renameSync(own.courses, away);
    await beginIn(own);
    same(await heading(page()), "The courses folder is not where it was", "the page says the folder is not there");
    const says = await page().locator("[data-trouble]").innerText();
    ok(says.includes(`Your courses were kept in ${own.courses}. That folder is not there now, and Slide Builder has not made a new one in its place.`), `it says what happened: ${says}`);
    same([existsSync(own.courses), await page().locator("[data-course-table]").count(), says.includes("There are no slide courses yet")], [false, 0, false], "no empty folder is made, and no empty list is shown");
    const ways = await page().locator("[data-way]").allInnerTexts();
    same([ways[0], ways[1], ways.at(-1)], ["Look again", "Choose the folder your courses are in", "Start with an empty courses folder there"], "the ways on, the one that changes nothing first");
    await screen("The courses folder is not where it was", "21-courses-folder-not-there");
    await kb.push("Look again");
    await page().waitForTimeout(500);
    same([await heading(page()), existsSync(own.courses)], ["The courses folder is not where it was", false], "while it is still gone, looking again asks again, and makes nothing");
    renameSync(away, own.courses);
    await kb.push("Look again", { back: true });
    await page().locator(`[data-course-link="${course}"]`).waitFor();
    same(prints(own.courses), before, "every file in the folder is as it was");
    await until(() => focus(page()), now => now.tag === "h1" && now.name === "Your slide courses", "and the keyboard is at the start of the list");
    await quit(app!); app = undefined;
  });

  // ---- A course that cannot be saved --------------------------------------------------------------------------------------------------------------
  await step("a course that cannot be saved is never shown as saved: the program goes on trying, asks before it closes, puts a copy aside, and offers it at the next visit (axe)", async () => {
    const own = placesFor("not-kept");
    await beginIn(own);
    const course = await startCourse("Not lost", own), aside = join(own.data, "Courses not kept", `${course}.slides.json`);
    const words = "Slide title", first = "Typed while the disk was full", second = "Typed before the window was closed";
    await toTab(page(), kb, "Properties");
    await fillDisk(app!, own.courses, true);
    await kb.fill(words, first);
    await until(() => page().locator("[data-save]").getAttribute("data-save"), state => state === "error", "the page says the change is not saved", 30000);
    same(await saving(page()), "Not saved yet. This computer's disk is full. Make room on it. Trying again.", "it says why, and that it goes on trying");
    await until(() => existsSync(aside) ? readFileSync(aside, "utf8") : "", text => text.includes(first), "a copy is put aside in the program's own data");
    await screen("The editor, a change that is not saved", "22-not-saved");
    await fillDisk(app!, own.courses, false);
    await until(() => saving(page()), now => now === "Saved", "once there is room again it saves by itself, and says so", 30000);
    same([slidesOf(onDisk(course, own))[0].title, existsSync(aside)], [first, false], "the words are in the course, and the copy put aside is gone");
    // The disk is full again, and the program is closed: it asks, and nothing is lost whatever the answer.
    await fillDisk(app!, own.courses, true);
    await kb.fill(words, second);
    await until(() => page().locator("[data-save]").getAttribute("data-save"), state => state === "error", "it is not saved again", 30000);
    await menu(app!, "File", "Quit");
    await until(() => heading(page()), title => title === "Close without the last changes?", "the page asks before the window closes", 30000);
    const asks = await page().locator("[data-leave]").innerText();
    ok(asks.includes("The last changes to this course could not be saved.") && asks.includes("A copy of them is put aside on this computer. You are offered it the next time you open this course."), `it says what would happen: ${asks}`);
    await until(() => focus(page()), now => now.name === "Stay with this course", "the keyboard starts on the choice that loses nothing");
    await screen("Close without the last changes?", "23-close-without-the-last-changes");
    await kb.press("Enter");
    await until(() => page().locator("dialog[open]").count(), open => open === 0, "the question is put away");
    same([await page().locator('[data-field="slide-title"]').inputValue(), await app!.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)], [second, 1], "and the course is still open, with the words in it");
    await menu(app!, "File", "Quit");
    await until(() => heading(page()), title => title === "Close without the last changes?", "it asks again", 30000);
    const left = gone(app!);
    await kb.tabTo("Close without saving");
    // The window closes on this key, before the key is let go.
    await page().keyboard.press("Enter").catch(() => undefined);
    await within(30000, left, "The program did not close when it was told to.");
    app = undefined;
    ok(readFileSync(aside, "utf8").includes(second), "the copy put aside is there after closing");
    same([slidesOf(onDisk(course, own))[0].title, halfMade(own)], [first, []], "the course on the disk is as it was last saved, with nothing half-made beside it");
    await beginIn(own);
    await kb.push("Not lost");
    await page().getByRole("heading", { name: "Changes from your last visit" }).waitFor();
    await screen("The editor, changes from the last visit", "24-changes-from-the-last-visit");
    await kb.push("Use the kept changes");
    await until(() => slidesOf(onDisk(course, own))[0].title, title => title === second, "the copy is used, and saved");
    await until(() => existsSync(aside), there => !there, "and is not kept a second time");
    await quit(app!); app = undefined;
  });

  // ---- A course that cannot be read -----------------------------------------------------------------------------------------------------------------
  await step("a course whose file was cut short is named on the page while the others stay listed, and is listed again once its file is whole (axe)", async () => {
    const own = placesFor("unread");
    await beginIn(own);
    const whole = await startCourse("Reads whole", own);
    await list();
    const cut = await startCourse("Cut short", own);
    await quit(app!); app = undefined;
    const file = join(folderOf(cut, own), "course.json"), good = readFileSync(file), half = good.subarray(0, Math.floor(good.length / 2));
    writeFileSync(file, half);
    await beginIn(own);
    await page().locator("[data-unread]").waitFor();
    const says = await page().locator("[data-unread]").innerText();
    ok(says.startsWith("One course could not be read") && says.includes(file), `the page names the file, and why: ${says}`);
    same(await page().locator("[data-course-link]").evaluateAll(links => links.map(link => (link as HTMLElement).dataset.courseLink)), [whole], "the course that reads is listed, and the other is not shown as if it were whole");
    ok(readFileSync(file).equals(half), "the file is as it was");
    await screen("The list, a course that could not be read", "25-could-not-be-read");
    writeFileSync(file, good);
    await kb.push("Try again");
    await page().locator(`[data-course-link="${cut}"]`).waitFor();
    same(await page().locator("[data-unread]").count(), 0, "nothing is said to be unread any more");
    await quit(app!); app = undefined;
  });

  // ---- In every run above ----------------------------------------------------------------------------------------------------------------------------
  await step("in every run above, the page had no error of its own, every file it asked for was there, and no network request left the program", async () => {
    same(every.flatMap(running => running.errors), [], "the pages' own errors");
    same(notFound, [], "nothing was asked for that the program does not have");
    const seen = await Promise.all(every.map(running => recordOf(running.netLog)));
    same([seen.flatMap(one => one.network), seen.flatMap(one => one.addresses), watch.asked], [[], [], []], "no request, no name looked up, no connection, and nothing asked of the proxy");
    same(seen.filter(one => !one.events).length, 0, "each run's own record has entries in it, so an empty one is not taken for a quiet one");
  });

  // ---- The main process's side (slides-main.ts) ------------------------------------------------------------------------------------------------------------
  // The command line, a second start, twenty stops in the middle of a write, the check the program makes of itself, and
  // the delivery as the installer unpacks it.
  await mainSide({ work, watch });
} catch (error) {
  failed = error;
  console.log(`\n${error instanceof Error ? error.stack ?? error.message : String(error)}`);
  if (app) {
    const tell = async (what: string, read: () => Promise<unknown>) => console.log(`  ${what}: ${JSON.stringify(await within(5000, read(), "no answer").catch(problem => String(problem)))}`);
    await tell("the heading", () => heading(page()));
    await tell("last said", () => said(page()));
    await tell("saving", () => page().locator("[data-save]").allInnerTexts());
    await tell("the keyboard", () => focus(page()));
    await tell("the controls", () => controls(page()));
    console.log(`  the program: ${await stateOf(app)}`);
    if (app.errors.length) console.log(`  the page's errors:\n    ${app.errors.join("\n    ")}`);
    await picture(app, "failed").catch(() => undefined);
  }
}
// Every program has been closed by now, unless a step failed. Then one may be asking about changes that are not saved.
for (const child of processes) child.kill("SIGKILL");
await watch.stop();
if (failed || process.env.KEEP_WORK) console.log(`Kept: ${work} and ${elsewhere}`);
else for (const folder of [work, elsewhere]) rmSync(folder, { recursive: true, force: true });
console.log(`\naxe: ${axeResults.length} screens checked, ${axeResults.reduce((sum, one) => sum + one.violations, 0)} violations.`);
console.log(`${stepCount()} steps, ${report().failures.length} failed.`);
process.exit(failed ? 1 : 0);
