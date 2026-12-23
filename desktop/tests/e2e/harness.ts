/**
 * What the end-to-end run is made of: starting and stopping the REAL application (Playwright's Electron support),
 * driving it by keyboard, checking each screen with axe, and watching for anything that tries to leave the computer.
 * There is no test framework here: journey.ts is one run from the first start to the last check, in numbered steps.
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";
import type { ElectronApplication, FileChooser, Frame, Page } from "playwright";
import { netRecordEntries, readNetRecord } from "../../main/net-record.ts";

export const desktop = join(dirname(fileURLToPath(import.meta.url)), "../..");
export const repo = join(desktop, "..");
const require = createRequire(join(desktop, "package.json"));
const { _electron } = require("playwright") as typeof import("playwright");
export const electronPath = require("electron") as unknown as string;
const axeSource = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
export const axePath = require.resolve("axe-core/axe.min.js");

// ---- Steps ---------------------------------------------------------------------------------------------------------
let steps = 0;
const failures: string[] = [];
export const stepCount = () => steps;
/** The longest a step may take unless it says otherwise. The package checker on a short course takes well under a minute. */
const STEP_LIMIT = 4 * 60 * 1000;
/** `work`, or a failure once `ms` have passed: a question to a page that has stopped answering never ends by itself. */
export const within = <T>(ms: number, work: Promise<T>, late: string): Promise<T> => {
  let timer: NodeJS.Timeout | undefined;
  return Promise.race([work, new Promise<never>((_, fail) => { timer = setTimeout(() => fail(new Error(late)), ms); })]).finally(() => clearTimeout(timer));
};
/** The application the run has open now, so a step that never ends can say what state its window is in. */
let open: Running | undefined;
/** What the main process can say of its windows and its helper processes, when the page itself has stopped answering. */
export const stateOf = (run: Running) => within(5000, run.app.evaluate(({ app, BrowserWindow }) => JSON.stringify({
  windows: BrowserWindow.getAllWindows().map(one => ({ visible: one.isVisible(), minimized: one.isMinimized(), focused: one.isFocused(), crashed: one.webContents.isCrashed(), loading: one.webContents.isLoading(), zoom: one.webContents.getZoomFactor(), address: one.webContents.getURL() })),
  processes: app.getAppMetrics().map(one => `${one.type}${one.serviceName ? ` ${one.serviceName}` : ""} ${one.pid}: ${Math.round(one.cpu.percentCPUUsage)}% of a processor, ${Math.round(one.memory.workingSetSize / 1024)} MB`),
})), "the main process did not answer either").catch(error => `not known: ${error instanceof Error ? error.message : String(error)}`);
/**
 * One numbered step of the run. A step that fails stops the run: what follows would depend on it. So does a step that
 * never ends, which is failed with what the main process can say about the window.
 */
export async function step<T>(name: string, work: () => Promise<T>, limit = STEP_LIMIT): Promise<T> {
  steps++;
  const started = Date.now();
  try {
    const result = await within(limit, work(), `The step did not finish in ${limit / 60000} minutes.`).catch(async error => {
      if (open && error instanceof Error && error.message.startsWith("The step did not finish")) error.message += `\n  The application: ${await stateOf(open)}`;
      throw error;
    });
    console.log(`ok ${String(steps).padStart(3)}  ${name}  (${Date.now() - started} ms)`);
    return result;
  } catch (error) {
    console.log(`FAILED ${steps}  ${name}`);
    failures.push(name);
    throw error;
  }
}
export function ok(value: unknown, message: string): asserts value { if (!value) throw new Error(message); }
export function same<T>(got: T, expected: T, message: string) {
  if (JSON.stringify(got) !== JSON.stringify(expected)) throw new Error(`${message}\n  expected ${JSON.stringify(expected)}\n  got      ${JSON.stringify(got)}`);
}
export async function until<T>(read: () => Promise<T> | T, good: (value: T) => boolean, message: string, wait = 15000): Promise<T> {
  const end = Date.now() + wait;
  let last: T;
  do { last = await read(); if (good(last)) return last; await new Promise(done => setTimeout(done, 100)); } while (Date.now() < end);
  throw new Error(`${message}\n  last seen: ${JSON.stringify(last)}`);
}

// ---- A proxy that refuses everything and writes down what asked ---------------------------------------------------
// Every run is told on its command line to use this proxy. The application uses no proxy at all (main.ts sets that
// before the engine starts), so it must be asked for nothing: a run that did use a proxy would be written down here.
export type Watch = { port: number; asked: string[]; stop(): Promise<void> };
export async function refusingProxy(): Promise<Watch> {
  const asked: string[] = [];
  const server: Server = createServer((request, response) => { asked.push(`${request.method} ${request.url}`); response.writeHead(502).end(); });
  server.on("connect", (request, socket) => { asked.push(`CONNECT ${request.url}`); socket.end("HTTP/1.1 502 Refused\r\n\r\n"); });
  await new Promise<void>(done => server.listen(0, "127.0.0.1", done));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("The proxy did not start.");
  return { port: address.port, asked, stop: () => new Promise(done => { server.closeAllConnections(); server.close(() => done()); }) };
}

/** The browser engine's own record of its network use, read by the same code the application's self-check uses. */
export const readNetLog = readNetRecord;
/** What each entry of one kind in a net log holds. */
export const netLogEntries = netRecordEntries;

// ---- The application ----------------------------------------------------------------------------------------------
/** `pid` is the program itself: on Windows the test tool starts it through a command window, and has only that one's number. */
export type Running = { app: ElectronApplication; page: Page; pid: number; errors: string[]; netLog: string };
/**
 * Every file of the player or the program's media that a page asked the application for and did not get, in any run.
 * The application brings only the files it reads (scripts/build.mjs), so this must stay empty.
 */
export const notFound: string[] = [];
export type Places = { data: string; courses: string; work: string };
let launches = 0;

/** Starts the built application with its own data folder and a net log, told on its command line to use the refusing proxy. */
export async function start(places: Places, watch: Watch, more: string[] = []): Promise<Running> {
  const netLog = join(places.work, `net-log-${++launches}.json`);
  const app = await _electron.launch({
    executablePath: electronPath,
    // As root (in a container) the browser engine's own sandbox cannot start: it is turned off for this run only.
    args: [...(process.getuid?.() === 0 ? ["--no-sandbox"] : []), `--user-data-dir=${places.data}`, `--proxy-server=http://127.0.0.1:${watch.port}`, `--log-net-log=${netLog}`, "--net-log-capture-mode=Everything", ...more, desktop],
    env: { ...process.env, ELECTRON_ENABLE_LOGGING: "1" },
  });
  const errors: string[] = [];
  const page = await app.firstWindow();
  page.on("pageerror", error => errors.push(`page error: ${error.message}`));
  page.on("console", message => { if (message.type() === "error") errors.push(`console: ${message.text()}`); });
  page.on("response", response => { if (response.status() >= 400 && /^course-builder:\/\/app\/(equity-toolkit-|course-copy\/|media\.json|toolkit-course\.json)/.test(response.url())) notFound.push(`${response.status()} ${response.url()}`); });
  await page.waitForSelector("#cb-title, .course-builder h1");
  await page.waitForSelector(".course-builder h2");
  // Windows the system would show are answered here, and what the application asks the system to open is written down.
  await app.evaluate(({ dialog, shell }) => {
    const state: { save?: string; folder?: string; open?: string; opened: string[]; external: string[]; asked: string[] } = { opened: [], external: [], asked: [] };
    (globalThis as unknown as { e2e: typeof state }).e2e = state;
    dialog.showSaveDialog = (async (_window: unknown, options: { title?: string; defaultPath?: string }) => { state.asked.push(`save: ${options.title} | ${options.defaultPath}`); return state.save ? { canceled: false, filePath: state.save } : { canceled: true, filePath: "" }; }) as unknown as typeof dialog.showSaveDialog;
    dialog.showOpenDialog = (async (_window: unknown, options: { title?: string; properties?: string[] }) => {
      state.asked.push(`open: ${options.title} | ${(options.properties ?? []).join(",")}`);
      const chosen = (options.properties ?? []).includes("openDirectory") ? state.folder : state.open;
      return chosen ? { canceled: false, filePaths: [chosen] } : { canceled: true, filePaths: [] };
    }) as unknown as typeof dialog.showOpenDialog;
    shell.openPath = async (path: string) => { state.opened.push(path); return ""; };
    shell.openExternal = async (url: string) => { state.external.push(url); };
  });
  open = { app, page, pid: await app.evaluate(() => process.pid), errors, netLog };
  app.process().once("exit", () => { if (open?.app === app) open = undefined; });
  return open;
}
type E2E = { save?: string; folder?: string; open?: string; opened: string[]; external: string[]; asked: string[] };
export const system = (run: Running) => run.app.evaluate(() => (globalThis as unknown as { e2e: E2E }).e2e);
export const answer = (run: Running, change: Partial<Pick<E2E, "save" | "folder" | "open">>) => run.app.evaluate((_electron, to) => { Object.assign((globalThis as unknown as { e2e: E2E }).e2e, to); }, change as Record<string, string | undefined>);

/** Quits as a person does (File, Quit), so the open course is kept on the way out, and waits for the process to end. */
export async function quit(run: Running): Promise<void> {
  const gone = new Promise<void>(done => run.app.process().once("exit", () => done()));
  await menu(run, "File", "Quit");
  await Promise.race([gone, new Promise((_, fail) => setTimeout(() => fail(new Error("The application did not quit within 20 seconds.")), 20000))]);
}

/** Chooses a command from the application's menu, as a click on it does. */
export async function menu(run: Running, top: string, item: string): Promise<void> {
  const found = await run.app.evaluate(({ Menu }, [topLabel, itemLabel]) => {
    const plain = (label: string) => label.replace(/&/g, "").replace(/…$/, "");
    const entry = Menu.getApplicationMenu()?.items.find(one => plain(one.label) === topLabel)?.submenu?.items.find(one => plain(one.label) === itemLabel && one.visible);
    if (!entry || !entry.enabled) return false;
    entry.click();
    return true;
  }, [top, item]);
  ok(found, `The menu has no ${top} > ${item}.`);
}

// ---- The keyboard --------------------------------------------------------------------------------------------------
export type Focus = { name: string; tag: string; type: string; value: string; checked: boolean; inDialog: boolean };
/** What has the keyboard's attention now, named as a screen reader would name it. */
export const focus = (page: Page): Promise<Focus> => page.evaluate(() => {
  const el = document.activeElement as (HTMLElement & { labels?: NodeListOf<HTMLLabelElement>; value?: string; type?: string; checked?: boolean }) | null;
  if (!el) return { name: "", tag: "", type: "", value: "", checked: false, inDialog: false };
  const labelled = el.getAttribute("aria-labelledby")?.split(/\s+/).map(id => document.getElementById(id)?.textContent ?? "").join(" ");
  const name = (el.getAttribute("aria-label") || labelled || el.labels?.[0]?.textContent || (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" ? "" : el.textContent) || "").replace(/\s+/g, " ").trim();
  return { name, tag: el.tagName.toLowerCase(), type: el.type ?? "", value: typeof el.value === "string" ? el.value : "", checked: Boolean(el.checked), inDialog: Boolean(el.closest("dialog")) };
});
const fits = (name: string, wanted: string | RegExp) => typeof wanted === "string" ? name === wanted : wanted.test(name);

export type Keys = ReturnType<typeof keys>;
/** The keyboard, and nothing but the keyboard: every way of acting here is a key press. */
export function keys(page: Page) {
  let presses = 0;
  // After a key that can change the screen, the application puts the keyboard where the new screen starts, two frames
  // later. A person reads the screen first; the run waits that long before the next key, so no key lands in between.
  const settled = () => page.evaluate(() => new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 40))))).catch(() => undefined);
  const press = async (key: string, times = 1) => {
    for (let n = 0; n < times; n++) { await page.keyboard.press(key); presses++; }
    if (key === "Enter" || key === "Escape") await settled();
  };
  /** Types in place of what the field holds, and makes sure the field took it. */
  const typeOver = async (text: string) => {
    await press("Control+A");
    await page.keyboard.type(text);
    presses += text.length;
    const now = await focus(page);
    if (now.value !== text) throw new Error(`The field ${now.name || `<${now.tag}>`} holds ${JSON.stringify(now.value)} after ${JSON.stringify(text)} was typed in it.`);
  };
  // The system's Open window is answered here. Listening from the start means it is never shown for real.
  let chosen: ((chooser: FileChooser) => void) | undefined;
  page.on("filechooser", chooser => chosen?.(chooser));
  /** Tabs until the control with this name has the keyboard. `next` starts from the control after the one that has it now. */
  async function tabTo(wanted: string | RegExp, options: { back?: boolean; next?: boolean; most?: number } = {}): Promise<Focus> {
    const seen: string[] = [];
    for (let n = 0; n <= (options.most ?? 700); n++) {
      if (n > 0 || options.next) await press(options.back ? "Shift+Tab" : "Tab");
      const now = await focus(page);
      if (fits(now.name, wanted)) return now;
      seen.push(now.name || `<${now.tag}>`);
    }
    throw new Error(`The Tab key never reached ${String(wanted)}. It passed: ${[...new Set(seen)].slice(0, 80).join(" | ")}`);
  }
  return {
    press, tabTo,
    get presses() { return presses; },
    /** Types into the field that has the keyboard, in place of what it holds. */
    write: typeOver,
    async type(text: string) { await page.keyboard.type(text); presses += text.length; },
    /** Tabs to a field and writes in it. */
    async fill(wanted: string | RegExp, text: string, options: { back?: boolean; next?: boolean } = {}) { await tabTo(wanted, options); await typeOver(text); },
    /** Tabs to a button and presses it with Enter. */
    async push(wanted: string | RegExp, options: { back?: boolean; next?: boolean } = {}) { const at = await tabTo(wanted, options); ok(at.tag === "button" || at.tag === "summary" || at.tag === "a", `${at.name} is a ${at.tag}, not something Enter presses.`); await press("Enter"); },
    /** Tabs to a file field, opens the system's Open window with the keyboard, and answers it with these files. */
    async chooseFiles(wanted: string | RegExp, files: string[], options: { back?: boolean; next?: boolean } = {}) {
      const at = await tabTo(wanted, options);
      ok(at.tag === "input" && at.type === "file", `${at.name} is not a file field.`);
      const chooser = new Promise<FileChooser>((done, fail) => { chosen = done; setTimeout(() => fail(new Error(`Enter on ${at.name} did not open the system's Open window.`)), 15000); });
      await press("Enter");
      await (await chooser).setFiles(files);
      chosen = undefined;
    },
  };
}

// ---- Screens --------------------------------------------------------------------------------------------------------
export const status = (page: Page) => page.locator(".cb-status").first().innerText();
export const heading = (page: Page) => page.evaluate(() => [...document.querySelectorAll("dialog[open] h2, .course-builder h2")].filter(el => (el as HTMLElement).offsetParent !== null).map(el => el.textContent?.trim() ?? ""));
/** The controls on the screen, for a failure's report. */
export const controls = (page: Page) => page.evaluate(() => {
  const within = document.querySelector("dialog[open]") ?? document;
  return [...within.querySelectorAll("button, a[href], input, select, textarea, summary, iframe")].filter(el => (el as HTMLElement).offsetParent !== null).map(el => {
    const field = el as HTMLInputElement;
    return `${el.tagName.toLowerCase()}${field.type ? `[${field.type}]` : ""} ${JSON.stringify((el.getAttribute("aria-label") || field.labels?.[0]?.textContent || el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 90))}${field.disabled ? " (off)" : ""}`;
  });
});

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
export const axeResults: { screen: string; violations: number; rules: string[] }[] = [];
/** Checks the screen that is showing, frames included, against WCAG 2.1 A and AA. Any violation stops the run. */
export async function axe(page: Page, screen: string): Promise<void> {
  const inject = async (frame: Frame) => { if (!await frame.evaluate(() => "axe" in window).catch(() => true)) await frame.evaluate(axeSource).catch(() => undefined); };
  for (const frame of page.frames()) await inject(frame);
  const result = await page.evaluate(async tags => {
    const run = (window as unknown as { axe: { run(context: unknown, options: unknown): Promise<{ violations: { id: string; help: string; nodes: { target: unknown[]; failureSummary?: string }[] }[]; passes: unknown[] }> } }).axe.run;
    const found = await run(document, { runOnly: { type: "tag", values: tags }, iframes: true, resultTypes: ["violations", "passes"] });
    return { passes: found.passes.length, violations: found.violations.map(one => ({ id: one.id, help: one.help, nodes: one.nodes.map(node => `${JSON.stringify(node.target)} ${node.failureSummary ?? ""}`.slice(0, 400)) })) };
  }, TAGS);
  axeResults.push({ screen, violations: result.violations.length, rules: result.violations.map(one => one.id) });
  ok(result.passes > 0, `axe checked nothing on ${screen}.`);
  if (result.violations.length) throw new Error(`axe found ${result.violations.length} violation(s) on ${screen}:\n${result.violations.map(one => `  ${one.id}: ${one.help}\n    ${one.nodes.join("\n    ")}`).join("\n")}`);
}

/** Nothing on the screen is pushed off its side, cut off, or laid over its neighbour: the check for larger text. */
export async function fitsItsWindow(page: Page, screen: string): Promise<void> {
  const problems = await page.evaluate(() => {
    const found: string[] = [];
    const view = document.documentElement;
    if (view.scrollWidth > view.clientWidth + 1) found.push(`the page scrolls sideways (${view.scrollWidth} wide in a window of ${view.clientWidth})`);
    const within = document.querySelector("dialog[open]") ?? document.querySelector(".course-builder") ?? document.body;
    for (const el of within.querySelectorAll<HTMLElement>("button, a[href], input:not(.cb-visually-hidden), select, textarea, h1, h2, h3, label, legend, summary, p")) {
      if (el.offsetParent === null || el.closest(".cb-visually-hidden")) continue;
      const box = el.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) continue;
      const name = `${el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 40)}"`;
      if (box.right > view.clientWidth + 1 || box.left < -1) found.push(`${name} runs off the side (${Math.round(box.left)} to ${Math.round(box.right)} of ${view.clientWidth})`);
      // Words that do not fit inside their own button or heading are cut off.
      if ((el.tagName === "BUTTON" || /^H\d$/.test(el.tagName)) && el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflow !== "visible") found.push(`${name} has words cut off`);
    }
    return found;
  });
  if (problems.length) throw new Error(`At this text size, ${screen} does not fit:\n  ${problems.slice(0, 20).join("\n  ")}`);
}

// ---- Files of the author's own -------------------------------------------------------------------------------------
const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (bytes: Buffer) => { let c = 0xffffffff; for (const byte of bytes) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type: string, data: Buffer) => { const body = Buffer.concat([Buffer.from(type), data]); const out = Buffer.alloc(body.length + 8); out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc(body), body.length + 4); return out; };
/** A photograph of the author's own, made here: a plain picture of sky over a field, as a PNG file. */
export function makePhotograph(path: string, width = 1600, height = 1000): string {
  const rows = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    const at = y * (width * 3 + 1);
    for (let x = 0; x < width; x++) {
      const sky = y < height * 0.6, shade = Math.round(40 * (y / height) + 10 * Math.sin(x / 37));
      rows[at + 1 + x * 3] = sky ? 110 + shade : 60 + shade;
      rows[at + 2 + x * 3] = sky ? 160 + shade : 120 + shade;
      rows[at + 3 + x * 3] = sky ? 215 : 60;
    }
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0); head.writeUInt32BE(height, 4); head[8] = 8; head[9] = 2;
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", head), chunk("IDAT", deflateSync(rows)), chunk("IEND", Buffer.alloc(0))]));
  return path;
}

/** Runs a command to its end and gives back what it printed. */
export function run(command: string, args: string[], options: { cwd?: string; env?: NodeJS.ProcessEnv; wait?: number } = {}): Promise<{ code: number; out: string }> {
  return new Promise((done, fail) => {
    const child = spawn(command, args, { cwd: options.cwd, env: options.env ?? process.env });
    let out = "";
    child.stdout.on("data", part => { out += String(part); });
    child.stderr.on("data", part => { out += String(part); });
    const timer = setTimeout(() => { child.kill("SIGKILL"); fail(new Error(`${command} did not finish in time.\n${out.slice(-2000)}`)); }, options.wait ?? 600000);
    child.on("error", fail);
    child.on("exit", code => { clearTimeout(timer); done({ code: code ?? 1, out }); });
  });
}

/**
 * What another program finds in a zip, so that what this one writes is not read by its own code alone: unzip, and on
 * Windows the tar that comes with it. `inZip` gives the words of one file, `zipNames` every name, `unzipTo` all of it.
 */
const windowsTar = process.platform === "win32" ? join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe") : undefined;
export const inZip = async (zip: string, name: string) => { const got = await (windowsTar ? run(windowsTar, ["-xOf", zip, name]) : run("unzip", ["-p", zip, name])); ok(got.code === 0, `${name} is not in ${zip}`); return got.out; };
export const zipNames = async (zip: string) => (await (windowsTar ? run(windowsTar, ["-tf", zip]) : run("unzip", ["-Z1", zip]))).out.trim().split(/\r?\n/);
export const unzipTo = async (zip: string, folder: string) => { const done = await (windowsTar ? run(windowsTar, ["-xf", zip, "-C", folder]) : run("unzip", ["-q", zip, "-d", folder])); ok(done.code === 0, `${zip} did not unzip: ${done.out.slice(-500)}`); };

/** A real key press on the program's window, as from a keyboard (x-keys.py, windows-keys.ps1): the way the menu's own keys are reached. */
export async function realKeys(running: Running, chord: string): Promise<void> {
  const at = await running.app.evaluate(({ BrowserWindow }) => { const window = BrowserWindow.getAllWindows()[0]; window.focus(); const box = window.getBounds(); return [box.x + Math.round(box.width / 2), box.y + Math.round(box.height / 2)]; });
  const pressed = await (process.platform === "win32"
    ? run("powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", join(desktop, "tests/e2e/windows-keys.ps1"), "-Program", String(running.pid), "-Chord", chord])
    : run("python3", [join(desktop, "tests/e2e/x-keys.py"), String(at[0]), String(at[1]), chord]));
  ok(pressed.code === 0, `The key press could not be made: ${pressed.out}`);
}

export const report = () => ({ steps, failures });
