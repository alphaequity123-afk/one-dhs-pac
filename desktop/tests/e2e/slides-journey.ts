/**
 * Slide Builder's end-to-end run: the REAL program, started as a person starts it, from an empty list of courses to a
 * published one: first by keyboard alone, then with a pointer. Each step is numbered and says what it proved.
 *
 *   node desktop/scripts/run.mjs e2e slide-builder        (SHOTS=/folder also keeps a picture of each screen)
 *
 * What the program does when it is started, and from its command line, is in slides-main.ts, which this run calls.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { SlideCourse } from "../../../lib/slides/schema.ts";
import { zipFile, zipFiles } from "../../main/zip-read.ts";
import { CALLS, GLOBAL } from "../../slides/shared/bridge.ts";
import {
  answer, axe, axePath, axeResults, controls, desktop, focus, keys, makePhotograph, menu, netLogEntries, ok, quit, readNetLog, refusingProxy, repo, report, run, same,
  stateOf, step, stepCount, system, until, within, type Places, type Running,
} from "./harness.ts";
import { choose, edges, fits, gone, heading, hears, menuDialog, notFound, outOfSight, player, program, said, saved, saving, start, still, tabInto, toTab, windowOf } from "./slides-harness.ts";
import { mainSide } from "./slides-main.ts";

const work = mkdtempSync(join(tmpdir(), "slide-builder-e2e-"));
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

const watch = await refusingProxy();
let app: Running | undefined, failed: unknown;
const every: Running[] = [];
const begin = async (own = places) => { const running = await start(own, watch); every.push(running); return running; };
const page = () => app!.page;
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
  const kb = keys(page());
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
    same(from, { x: 672, y: 184, w: 528, h: 480 }, "it fills the place the design keeps for it");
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
    await kb.push(/^Select Picture 1: /);
    await toTab(page(), kb, "Properties", { back: true });
    await screen("The editor, Properties of a picture", "07-editor-with-a-slide-open");
    same(await edges(app!, ".sb-canvas-stage", [93, 107, 120]), ["top", "right", "bottom", "left"], "a line shows where the slide ends, on every side");
  });

  // ---- The preview ----------------------------------------------------------------------------------------------------------
  await step("keyboard: the preview plays the course as learners will see it, and its question is answered (axe, the frame included)", async () => {
    await kb.push("Preview", { back: true });
    await until(() => heading(page()), words => words === `Preview: ${TITLE}`, "the preview opened");
    let frame = await player(page());
    await until(() => frame.locator("main").innerText(), words => words.includes("Their first week") && words.includes("Say hello on the first day."), "it opens at the slide that was open");
    await until(() => frame.locator("main img").evaluate((node: HTMLImageElement) => [node.complete, node.naturalWidth, node.alt]), seen => JSON.stringify(seen) === JSON.stringify([true, 1600, DESCRIPTION]), "with the author's picture and its description");
    await screen("The preview", "08-preview");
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
    await kb.tabTo("Wide screen, 1280 by 800", { back: true });
    await kb.press("ArrowDown", 2);
    same(await page().locator("[data-preview-frame]").evaluate(node => [node.clientWidth, node.clientHeight]), [390, 844], "and the size of a phone");
    frame = await player(page());
    await screen("The preview, reading view on a phone", "10-preview-phone");
    await kb.push("Back to the editor", { back: true });
    await until(() => heading(page()), words => words === `Course: ${TITLE}`, "the editor is back");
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
for (const running of every) await running.app.close().catch(() => undefined);
await watch.stop();
if (!failed && !process.env.KEEP_WORK) rmSync(work, { recursive: true, force: true }); else console.log(`Kept: ${work}`);
console.log(`\naxe: ${axeResults.length} screens checked, ${axeResults.reduce((sum, one) => sum + one.violations, 0)} violations.`);
console.log(`${stepCount()} steps, ${report().failures.length} failed.`);
void [axePath, desktop, menu, menuDialog, mainSide, netLogEntries, outOfSight, quit, readNetLog, renameSync, repo, run, saving, gone, prints];
process.exit(failed ? 1 : 0);
