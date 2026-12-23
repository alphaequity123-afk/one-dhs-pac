/**
 * What Slide Builder's end-to-end run is made of, beside what it shares with Course Builder's (harness.ts): starting
 * the REAL Slide Builder, what its page shows and says, whether a screen fits its window, and the ways of acting that
 * its screens need. slides-journey.ts is the run itself.
 */
import { existsSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import type { Frame, Page } from "playwright";
import type { NetRecord } from "../../main/net-record.ts";
import { PROGRAMS } from "../../scripts/programs.ts";
import { desktop, electronPath, focus, menu, ok, readNetLog, run, until, type Keys, type Places, type Running, type Watch } from "./harness.ts";

const { _electron } = createRequire(join(desktop, "package.json"))("playwright") as typeof import("playwright");
export const program = PROGRAMS["slide-builder"];

// ---- The program ---------------------------------------------------------------------------------------------------
/** Every address a page asked the program for and did not get, in any run. The program brings every file it reads, so this stays empty. */
export const notFound: string[] = [];
let launches = 0;

/** What the system's windows are answered with, and what the program asked the system for (harness.ts reads it as `system`). */
type Asked = { save?: string; folder?: string; open?: string; opened: string[]; external: string[]; asked: string[] };

/** Starts the built Slide Builder with its own data folder and a net log, told on its command line to use the refusing proxy. */
export async function start(places: Places, watch: Watch, more: string[] = []): Promise<Running> {
  const netLog = join(places.work, `net-log-${++launches}.json`);
  const app = await _electron.launch({
    executablePath: electronPath,
    // As root (in a container) the browser engine's own sandbox cannot start: it is turned off for this run only.
    args: [...(process.getuid?.() === 0 ? ["--no-sandbox"] : []), `--user-data-dir=${places.data}`, `--proxy-server=http://127.0.0.1:${watch.port}`, `--log-net-log=${netLog}`, "--net-log-capture-mode=Everything", ...more, program.folder],
    env: { ...process.env, ELECTRON_ENABLE_LOGGING: "1" },
  });
  const errors: string[] = [], page = await app.firstWindow();
  page.on("pageerror", error => errors.push(`page error: ${error.message}`));
  page.on("console", message => { if (message.type() === "error") errors.push(`console: ${message.text()}`); });
  page.on("response", response => { if (response.status() >= 400) notFound.push(`${response.status()} ${response.url()}`); });
  await page.locator('.sb-app:not([data-screen="looking"]) h1').waitFor();
  // Windows the system would show are answered here, and what the program asks the system to open is written down.
  await app.evaluate(({ dialog, shell }) => {
    const state: Asked = { opened: [], external: [], asked: [] };
    (globalThis as unknown as { e2e: Asked }).e2e = state;
    dialog.showSaveDialog = (async (_window: unknown, options: { title?: string; defaultPath?: string }) => { state.asked.push(`save: ${options.title} | ${options.defaultPath}`); return state.save ? { canceled: false, filePath: state.save } : { canceled: true, filePath: "" }; }) as unknown as typeof dialog.showSaveDialog;
    dialog.showOpenDialog = (async (_window: unknown, options: { title?: string; properties?: string[] }) => {
      const folder = (options.properties ?? []).includes("openDirectory"), chosen = folder ? state.folder : state.open;
      state.asked.push(`${folder ? "folder" : "open"}: ${options.title}`);
      return chosen ? { canceled: false, filePaths: [chosen] } : { canceled: true, filePaths: [] };
    }) as unknown as typeof dialog.showOpenDialog;
    shell.openPath = async (path: string) => { state.opened.push(path); return ""; };
    shell.openExternal = async (url: string) => { state.external.push(url); };
  });
  return { app, page, pid: app.process().pid!, errors, netLog };
}
/**
 * The engine's own record of a run that has ended. The engine writes it from a process of its own, which can still be
 * at it when the program has just ended: while there is nothing to read in it yet, it is looked at again, for five
 * seconds. A run that was stopped dead may have left none, or part of one, and what there is of it is all there is.
 */
export async function recordOf(record: string, stoppedDead = false): Promise<NetRecord> {
  const none: NetRecord = { events: 0, network: [], noted: [], addresses: [] };
  for (let tries = 0; ; tries++) {
    const size = existsSync(record) ? statSync(record).size : 0, last = stoppedDead || tries >= 50;
    try {
      const found = size ? readNetLog(record) : none;
      if (found.events || last) return found;
    } catch (error) {
      if (last) throw new Error(`${record} (${size} bytes): ${error instanceof Error ? error.message : String(error)}`);
    }
    await new Promise(done => setTimeout(done, 100));
  }
}
/** When a run has ended. */
export const gone = (run: Running) => new Promise<void>(done => { if (run.app.process().exitCode !== null) done(); else run.app.process().once("exit", () => done()); });
/** Makes the inside of the window this large, in the pixels of a screen at its usual size. */
export async function windowOf(run: Running, width: number, height: number): Promise<void> {
  await run.app.evaluate(({ BrowserWindow }, size) => { BrowserWindow.getAllWindows()[0].setContentSize(size[0], size[1]); }, [width, height]);
  const inside = () => run.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getContentSize());
  await until(inside, size => size[0] === width && size[1] === height, `the window is ${width} by ${height} inside`);
}
/** Chooses one of the program's own dialogs from its menu, and waits for it. */
export async function menuDialog(run: Running, top: string, item: string, title: string): Promise<void> {
  await menu(run, top, item);
  await until(() => heading(run.page), words => words === title, `${top}, ${item} shows “${title}”`);
}

// ---- What the page shows and says --------------------------------------------------------------------------------------
/** The heading of what is on the screen now: an open dialog's, or else the screen's own. */
export const heading = (page: Page) => page.evaluate(() => (document.querySelector("dialog[open] h2") ?? document.querySelector(".sb-app h1"))?.textContent?.replace(/\s+/g, " ").trim() ?? "");
/** What was last said, where a screen reader hears it: in the open dialog, or on the screen. */
export const said = (page: Page) => page.evaluate(() => {
  const dialog = document.querySelector("dialog[open]");
  const live = dialog ? dialog.querySelectorAll('[role="status"], [aria-live]') : document.querySelectorAll(".sb-app [data-live]");
  return [...live].map(node => node.textContent?.replace(/\s+/g, " ").trim() ?? "").filter(Boolean).join(" ");
});
/** Waits until something is said. */
export const hears = (page: Page, words: string | RegExp, message: string, wait?: number) =>
  until(() => said(page), now => typeof words === "string" ? now === words : words.test(now), message, wait);
/** The editor's line about saving. */
export const saving = (page: Page) => page.locator("[data-save]").innerText();
export const saved = (page: Page, message: string) => until(() => saving(page), words => words === "Saved", message);
/** The frame of the learner's player inside the preview, once it has drawn a slide or its start page. */
export async function player(page: Page): Promise<Frame> {
  const element = await page.locator("[data-preview-frame]").elementHandle();
  const frame = await element!.contentFrame();
  ok(frame, "the preview has a frame");
  await frame.locator("main :is(h1, h2)").first().waitFor();
  return frame;
}
/** What has the keyboard inside a frame, by its words. */
export const focusIn = (frame: Frame) => frame.evaluate(() => {
  const node = document.activeElement as (HTMLElement & { labels?: NodeListOf<HTMLLabelElement> }) | null;
  return !node || node === document.body ? "" : (node.getAttribute("aria-label") || node.labels?.[0]?.textContent || node.textContent || "").replace(/\s+/g, " ").trim();
});

/** Waits until nothing in the window is still changing its colour or its place, so what is checked is what a person is left looking at. */
export async function still(page: Page): Promise<void> {
  for (const frame of page.frames()) await frame.evaluate(async () => {
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    await Promise.all(document.getAnimations().filter(one => one.effect?.getComputedTiming().iterations !== Infinity).map(one => one.finished.catch(() => undefined)));
  }).catch(() => undefined);
}
/** Nothing on the screen is pushed off its side and no words are cut off by the box they are in: the check for larger text. */
export async function fits(page: Page, screen: string): Promise<void> {
  const problems = await page.evaluate(() => {
    const found: string[] = [], view = document.documentElement, clips = (value: string) => value === "hidden" || value === "clip";
    if (view.scrollWidth > view.clientWidth + 1) found.push(`the page scrolls sideways (${view.scrollWidth} wide in a window of ${view.clientWidth})`);
    const within = document.querySelector("dialog[open]") ?? document.querySelector(".sb-app") ?? document.body;
    for (const node of within.querySelectorAll<HTMLElement>("*")) {
      if (node.matches(".sr-only, .sr-only *, .sb-measure, option, .sb-thumb, .sb-thumb *, iframe") || !node.getClientRects().length) continue;
      if (![...node.childNodes].some(child => child.nodeType === 3 && child.textContent?.trim())) continue;
      const box = node.getBoundingClientRect(), style = getComputedStyle(node), name = `${node.tagName.toLowerCase()} “${node.textContent?.trim().slice(0, 40)}”`;
      if (style.clipPath === "inset(50%)") continue; // Words kept for a screen reader alone.
      if (box.right > view.clientWidth + 1 || box.left < -1) found.push(`${name} runs off the side (${Math.round(box.left)} to ${Math.round(box.right)} of ${view.clientWidth})`);
      if ((clips(style.overflowX) && node.scrollWidth > node.clientWidth + 1) || (clips(style.overflowY) && node.scrollHeight > node.clientHeight + 1)) found.push(`${name} has words cut off`);
    }
    return found;
  });
  if (problems.length) throw new Error(`${screen} does not fit its window:\n  ${problems.slice(0, 20).join("\n  ")}`);
}

/** The sides of a box that are really drawn as a line of this colour (red, green, blue), read from the window's own picture. */
export async function edges(run: Running, selector: string, colour: readonly [number, number, number]): Promise<string[]> {
  await run.page.locator(selector).scrollIntoViewIfNeeded();
  await still(run.page);
  const box = await run.page.locator(selector).evaluate(node => { const { left, top, right, bottom } = node.getBoundingClientRect(); return { left, top, right, bottom }; });
  return run.app.evaluate(async ({ BrowserWindow }, { box, colour }) => {
    const image = await BrowserWindow.getAllWindows()[0].webContents.capturePage(), { width, height } = image.getSize(), pixels = image.toBitmap();
    const is = (x: number, y: number) => { const at = (Math.round(y) * width + Math.round(x)) * 4; return x >= 0 && y >= 0 && x < width && y < height && [2, 1, 0].every((part, n) => Math.abs(pixels[at + part] - colour[n]) < 24); };
    // A line can be drawn a pixel to either side of where it is measured, and is looked for in a few places along the side.
    const near = [-2, -1, 0, 1, 2], along = [0.05, 0.1, 0.45, 0.9, 0.95], across = (part: number) => box.left + (box.right - box.left) * part, down = (part: number) => box.top + (box.bottom - box.top) * part;
    const drawn = (point: (part: number, off: number) => [number, number]) => along.every(part => near.some(off => is(...point(part, off))));
    return Object.entries({
      top: drawn((part, off) => [across(part), box.top + off]), right: drawn((part, off) => [box.right + off, down(part)]),
      bottom: drawn((part, off) => [across(part), box.bottom + off]), left: drawn((part, off) => [box.left + off, down(part)]),
    }).filter(([, is]) => is).map(([side]) => side);
  }, { box, colour });
}

/** Where the control that has the keyboard is, when it is not wholly in sight; nothing when it is. */
export const outOfSight = (page: Page) => page.evaluate(() => {
  const node = document.activeElement as HTMLElement | null;
  if (!node || node === document.body || node.tagName === "IFRAME") return undefined;
  const box = node.getBoundingClientRect();
  // The page keeps 24 pixels free above and below what has the keyboard. What is taller than the room left cannot be
  // shown whole, such as a slide in a small window at 200%; its start must be.
  const whole = box.height <= innerHeight - 48 ? box.top >= -2 && box.bottom <= innerHeight + 2 : box.top >= -2 && box.top < innerHeight - 40;
  return whole && box.left >= -2 && box.right <= innerWidth + 2 ? undefined : `${node.tagName.toLowerCase()} “${(node.getAttribute("aria-label") || (node as HTMLInputElement).labels?.[0]?.textContent || node.textContent || "").trim().slice(0, 50)}” (${Math.round(box.left)},${Math.round(box.top)} to ${Math.round(box.right)},${Math.round(box.bottom)} in ${innerWidth} by ${innerHeight})`;
});

/**
 * Fills the disk the courses are on, or makes room on it again. The program's own data is on another disk, as when the
 * courses are kept on a shared drive: only a file going into place in the courses folder is refused.
 */
export const fillDisk = (run: Running, courses: string, full: boolean) => run.app.evaluate((_electron, { courses, full }) => {
  type Rename = (from: string, to: string) => Promise<void>;
  const files = process.getBuiltinModule("node:fs/promises") as unknown as { rename: Rename }, was = globalThis as { renameBefore?: Rename };
  const rename = was.renameBefore ??= files.rename;
  files.rename = !full ? rename : async (from, to) => {
    if (String(to).startsWith(courses)) throw Object.assign(new Error("ENOSPC: no space left on device, rename"), { code: "ENOSPC" });
    await rename(from, to);
  };
}, { courses, full });

// ---- Acting by keyboard ------------------------------------------------------------------------------------------------
/** Chooses in a list by its words, with the arrow keys. */
export async function choose(page: Page, kb: Keys, list: string | RegExp, words: string, options: { back?: boolean; next?: boolean } = {}): Promise<void> {
  await kb.tabTo(list, options);
  const now = () => page.evaluate(() => { const node = document.activeElement as HTMLSelectElement; return node.tagName === "SELECT" ? { at: node.selectedIndex, words: [...node.options].map(option => option.label) } : undefined; });
  const seen = await now();
  ok(seen, `${String(list)} is a list to choose from`);
  const to = seen.words.indexOf(words);
  ok(to >= 0, `${String(list)} offers “${words}”: ${seen.words.join(" | ")}`);
  if (to !== seen.at) await kb.press(to > seen.at ? "ArrowDown" : "ArrowUp", Math.abs(to - seen.at));
  const after = await now();
  ok(after?.at === to, `the arrow keys chose “${words}” (now “${after?.words[after.at]}”)`);
}

const TABS = ["Properties", "Objects", "Panels", "Reading order", "Narration", "Values", "Course media", "Course"];
/** Goes to a tab of the slide details: Tab reaches the one that is open, and the arrow keys move along them. */
export async function toTab(page: Page, kb: Keys, name: string, options: { back?: boolean } = {}): Promise<void> {
  const open = await page.locator('.sb-side [role="tab"][aria-selected="true"]').innerText();
  await kb.tabTo(open, options);
  await kb.press("ArrowRight", (TABS.indexOf(name) - TABS.indexOf(open) + TABS.length) % TABS.length);
  ok((await focus(page)).name === name, `the keyboard is on the ${name} tab`);
}

/** A real key press on the program's window, as from a keyboard (x-keys.py): the way the menu's own keys are reached. */
export async function realKeys(running: Running, chord: string): Promise<void> {
  const at = await running.app.evaluate(({ BrowserWindow }) => { const window = BrowserWindow.getAllWindows()[0]; window.focus(); const box = window.getBounds(); return [box.x + Math.round(box.width / 2), box.y + Math.round(box.height / 2)]; });
  const pressed = await run("python3", [join(desktop, "tests/e2e/x-keys.py"), String(at[0]), String(at[1]), chord]);
  ok(pressed.code === 0, `The key press could not be made: ${pressed.out}`);
}

/**
 * Keys that come faster than the page can draw what they do: one key held down on a slow computer, or words put in by
 * dictation. All of them are sent at once, so each is waiting for the page when it is done with the one before.
 */
export async function allAtOnce(page: Page, sent: { held: "ArrowRight" | "ArrowLeft"; times: number } | { words: string }): Promise<void> {
  const session = await page.context().newCDPSession(page), send = (event: Record<string, unknown>) => session.send("Input.dispatchKeyEvent", event as Parameters<typeof session.send<"Input.dispatchKeyEvent">>[1]);
  if ("held" in sent) {
    const key = { key: sent.held, code: sent.held, windowsVirtualKeyCode: sent.held === "ArrowLeft" ? 37 : 39 };
    await Promise.all([...Array.from({ length: sent.times }, (_, n) => send({ type: "rawKeyDown", autoRepeat: n > 0, ...key })), send({ type: "keyUp", ...key })]);
  } else await Promise.all([...sent.words].flatMap(letter => [send({ type: "keyDown", key: letter, text: letter }), send({ type: "keyUp", key: letter })]));
  await session.detach();
}

/** Presses Tab until something in the frame has the keyboard and fits, as a learner would. */
export async function tabInto(kb: Keys, frame: Frame, wanted: string | RegExp, options: { back?: boolean; most?: number } = {}): Promise<string> {
  const seen: string[] = [];
  for (let n = 0; n < (options.most ?? 120); n++) {
    const now = await focusIn(frame);
    if (typeof wanted === "string" ? now === wanted : wanted.test(now)) return now;
    if (now) seen.push(now.slice(0, 60));
    await kb.press(options.back ? "Shift+Tab" : "Tab");
  }
  throw new Error(`The Tab key never reached ${String(wanted)} in the preview. It passed: ${[...new Set(seen)].slice(0, 60).join(" | ")}`);
}

// ---- Acting by mouse ---------------------------------------------------------------------------------------------------
type Point = readonly [x: number, y: number];
/** Where a place on the slide is in the window. A slide is 1280 units wide on the canvas, whatever its size on the screen. */
export async function onSlide(page: Page, [x, y]: Point): Promise<Point> {
  const box = await page.locator(".sb-canvas-layer").boundingBox();
  ok(box, "the canvas is on the screen");
  return [box.x + x * box.width / 1280, box.y + y * box.width / 1280];
}
/** Drags with the pointer from one place in the window to another, by way of the places between them. With `free`, Alt is held, so nothing on the slide pulls at what is dragged. */
export async function drag(page: Page, from: Point, to: Point, options: { free?: boolean } = {}): Promise<void> {
  await page.mouse.move(...from);
  await page.mouse.down();
  if (options.free) await page.keyboard.down("Alt");
  await page.mouse.move((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, { steps: 6 });
  await page.mouse.move(...to, { steps: 6 });
  await page.mouse.up();
  if (options.free) await page.keyboard.up("Alt");
}
