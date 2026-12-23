/**
 * A desktop program's main process, as Course Builder and Slide Builder both run it: one window that shows the
 * program's own pages from the program's own address, with no Node in the page, and a short list of checked calls for
 * everything that touches the computer. It makes no network request of any kind. docs/COURSE-BUILDER-DESKTOP.md
 * explains the design.
 *
 * Everything here is the same for both programs, and is written once so that it stays the same: the switches that
 * keep the engine off the network, the session that refuses every address but the program's own, the one window and
 * where it may go, the menu, the wait for the page before the window closes, the settings written as it closes, the
 * single start, and the check the program makes of itself. What differs is handed in as `program` (main.ts for Course
 * Builder, slides/main/main.ts for Slide Builder): its name, its address, its calls and what answers them.
 */
import { app, BrowserWindow, dialog, ipcMain, Menu, netLog, protocol, screen, session, shell, type MenuItemConstructorOptions } from "electron";
import { randomBytes } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import type { BridgeEvent } from "../shared/bridge";
import type { PageResult, Step } from "../shared/self-check";
import { readNetRecord, type NetRecord } from "./net-record";
import { makeReport, networkStep, placesIn, readPageResult, readyFolder, selfCheckAsked, TIME_LIMIT, writeReport, type Places } from "./self-check";
import { settingsFile, type WindowPlace } from "./settings";

/** The kinds of file a system window offers, as Electron takes them. */
export type Offered = { name: string; extensions: string[] }[];
/** The system's windows, as the shell shows them. In a check of itself the program shows none: each is refused instead. */
export type ShellWindows = {
  /** The Save window, offering a name. Gives back the place chosen, or nothing. */
  save(name: string): Promise<string | undefined>;
  /** The folder window. Gives back the folder chosen, or nothing. */
  folder(title: string, button: string): Promise<string | undefined>;
  /** The Open window for one file. Gives back the file chosen, or nothing. */
  open(title: string, offered: Offered): Promise<string | undefined>;
  /** Shows a folder in the system's file window. */
  show(folder: string): Promise<void>;
};
/** What the shell knows of the computer, for the program's bridge to be built on. */
export type ShellDeps = {
  place(): { path: string; usual: boolean };
  setPlace(path: string): Promise<void>;
  usualPath(): string;
  last(): string | undefined;
  remember(path: string): Promise<void>;
  own: string[];
  aside: string;
  about: { name: string; version: string; parts: string[] };
  closeReady(): void;
  closeHeld(): void;
  windows: ShellWindows;
  /** The file the person chose in the menu's Open window, by the random word the page was told. It is handed over once. */
  chosen(token: string): { path: string; name: string } | undefined;
  /** True in a check of itself: the program keeps to the check's own folder, and asks nothing of the person's own. */
  checking: boolean;
};
/** The main process's side of a program's bridge, as the shell uses it. */
export type Link = {
  calls: Record<string, (...values: never[]) => Promise<unknown>>;
  kept(course: string, file: string): string | undefined | Promise<string | undefined>;
  busy(): boolean;
  idle(): Promise<void>;
  stop(): Promise<void>;
};
/**
 * What the command line asks a program to do with no window: words for what is wrong with the command, or the work,
 * which gives back the code the program ends with. `open` gives the main process's side of the program's bridge once
 * the courses folder is this run's to use, and nothing when another copy of the program is open.
 */
export type Quiet<Made> = { problem: string } | { work(open: () => Promise<Made | undefined>): Promise<number> };
export type Program<Made extends Link = Link> = {
  /** The program's name: its window's title, its folder in Documents, and what its words call it. */
  name: string;
  /** The scheme of its own address, <scheme>://app. */
  scheme: string;
  /** Its calls, the channel they come on and the one it tells the page things on (its shared/bridge.ts). */
  calls: readonly string[];
  channel: string;
  events: string;
  /** Builds the main process's side of its bridge. */
  bridge(deps: ShellDeps): Made;
  /** Answers a request to its address (its scheme.ts). */
  respond(request: Request, places: { app: string; kept(course: string, file: string): string | undefined | Promise<string | undefined>; chosen(token: string): { path: string; name: string } | undefined }): Promise<Response>;
  /** Whether its window, or a frame in it, may go to an address (its scheme.ts). */
  mayShow(address: string, top: boolean, alsoTop?: string[]): boolean;
  /** The Save window's title and the kinds it offers, for a file of this name. */
  saveWindow(name: string): { title: string; offered: Offered };
  /** The kinds of file the menu's "Open a course file" offers. */
  courseFiles: Offered;
  /** Its check of itself: the page that runs the first part, the name that part has on the page, and the look at the disk afterwards. */
  selfCheck: { page: string; run: string; onDisk(places: Places, page: PageResult): Step[] | Promise<Step[]> };
  /** What the command line asks it to do with no window, for a program that takes such a command. */
  quiet?(argv: readonly string[]): Quiet<Made> | undefined;
};

/**
 * Starts the program. Called once, as the main process loads, before the engine is ready.
 *
 * What follows, to the end of the file, is this one function. It is set at the margin because it is Course Builder's
 * main process as it was written, line for line, with the program's own names handed in: a change to it can be read
 * against what it was.
 */
export function run<Made extends Link>(program: Program<Made>) {
const ORIGIN = `${program.scheme}://app`;
const payload = join(__dirname, "app");
const ours = (address: string) => address.startsWith(`${ORIGIN}/`) || address.startsWith(`blob:${ORIGIN}/`) || address === "about:blank" || address === "about:srcdoc";

// The application's own address: standard and secure, so its pages have an origin and the features a secure page has.
protocol.registerSchemesAsPrivileged([{ scheme: program.scheme, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, codeCache: true } }]);

// Nothing leaves the computer, and the browser engine asks the network for nothing either. These are set here, before
// the engine starts its network part, because that is when it reads them.
//
// These stop the engine's own background requests (its updates of parts, its reports); the session below refuses
// every address that is not the application's own.
for (const off of ["disable-background-networking", "disable-component-update", "disable-domain-reliability", "disable-client-side-phishing-detection", "disable-sync", "no-pings", "disable-breakpad"]) app.commandLine.appendSwitch(off);
app.commandLine.appendSwitch("disable-features", "MediaRouter,OptimizationHints,Translate,AutofillServerCommunication,CertificateTransparencyComponentUpdater,InterestFeedContentSuggestions,NetworkTimeServiceQuerying");
// No proxy is looked for or used. Windows tells every program to "detect proxy settings automatically" unless a person
// has turned that off, and an engine left to that goes looking as soon as it starts: it asks the network's address
// service for a proxy script, then looks up the name "wpad". With this switch the engine connects directly whatever
// the computer's settings, or any other switch, say; it is set for the engine's own part and for every session.
app.commandLine.appendSwitch("no-proxy-server");
// No name is looked up. Every name is answered "not found" before the engine's resolver or the computer's is asked,
// so nothing in the engine and nothing a page holds can send a name to the network. The application's own address
// needs no lookup: the program's own handler serves it. (^NOTFOUND is the word this engine reads: net/dns/mapped_host_resolver.cc.)
app.commandLine.appendSwitch("host-resolver-rules", "MAP * ^NOTFOUND");

/**
 * Spell check uses a dictionary that comes with the application, copied into the place the browser engine looks before
 * it starts, so it never fetches one. Windows and Linux both read this dictionary; without it the engine would ask for
 * one from the address set below, which is the application's own and holds none.
 */
function placeDictionaries() {
  try {
    const from = join(__dirname, "dictionaries"), to = join(app.getPath("userData"), "Dictionaries");
    if (!existsSync(from)) return;
    mkdirSync(to, { recursive: true });
    for (const name of readdirSync(from)) if (name.endsWith(".bdic") && !existsSync(join(to, name))) copyFileSync(join(from, name), join(to, name));
  } catch { /* Spell check then marks nothing; the application works as before. */ }
}

let window: BrowserWindow | null = null;
const unseen = async (): Promise<never> => { throw new Error("Refused: the self-check opens no window."); };
const ZOOMS = [0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3];
/** How long a page that does not answer is waited for before the window closes, counted only while no call is at work. */
const CLOSE_WAIT = 8000;
/** The longest the application waits, after its window has closed, for a call that is still at work. */
const QUIT_WAIT = 60_000;

/**
 * "<The program>.exe" --self-check <folder>: the application checks itself and ends (self-check.ts). It keeps its
 * courses and its own data inside <folder>, so a person's courses and settings are never read or changed, and it
 * shows no window. The data folder is set before anything else is done, which is also what lets the check run while
 * the program is open.
 */
type Checking = { places: Places; started: number; ready: Step; refused: string[]; shown: boolean };
const asked = selfCheckAsked(process.argv);
let check: Checking | undefined;
if (asked && "folder" in asked) {
  const places = placesIn(asked.folder);
  check = { places, started: Date.now(), ready: readyFolder(places), refused: [], shown: false };
  if (check.ready.result === "pass") app.setPath("userData", places.data);
}
const checkAbout = () => ({
  name: app.getName(), version: app.getVersion(), electron: process.versions.electron, chromium: process.versions.chrome, node: process.versions.node,
  platform: process.platform, arch: process.arch, system: process.getSystemVersion(), packaged: app.isPackaged,
});
/** Writes the self-check's report and ends the application: code 0 when everything passed, 1 when anything did not. */
function endSelfCheck(checking: Checking, steps: Step[], outbound: number): never {
  const report = makeReport(checkAbout(), checking.places, checking.started, steps, outbound, checking.shown);
  let written = true;
  try { writeReport(checking.places, report); } catch (error) { written = false; console.error(`The report could not be written: ${error instanceof Error ? error.message : String(error)}`); }
  for (const step of steps) console.log(`${step.result === "pass" ? "passed" : "FAILED"}  ${step.step}: ${step.reason}`);
  console.log(`${report.passed ? "The self-check passed" : "The self-check did not pass"}. ${written ? `The report is ${checking.places.report}` : "No report was written"}.`);
  app.exit(report.passed && written ? 0 : 1);
  return process.exit(report.passed && written ? 0 : 1);
}

/** A command the program takes with no window, if this is one. It says so to a copy that is already open, which leaves its own window as it is. */
const quiet = asked ? undefined : program.quiet?.(process.argv);
const isQuiet = (told: unknown) => Boolean(told) && (told as { quiet?: unknown }).quiet === true;

if (asked && "problem" in asked) { console.error(asked.problem); app.exit(2); }
else if (check && check.ready.result === "fail") endSelfCheck(check, [check.ready], 0);
else if (quiet && "problem" in quiet) { console.error(quiet.problem); app.exit(2); }
else if (quiet) void quiet.work(async () => app.requestSingleInstanceLock({ quiet: true }) ? app.whenReady().then(start) : undefined).then(code => app.exit(code), () => app.exit(1));
// A second start shows the window that is already open, so one folder of courses is never open twice.
else if (!app.requestSingleInstanceLock()) app.quit(); else {
  app.on("second-instance", (_event, _argv, _from, told) => { if (window && !isQuiet(told)) { if (window.isMinimized()) window.restore(); window.show(); window.focus(); } });
  placeDictionaries();
  void app.whenReady().then(start);
}

async function start(): Promise<Made | undefined> {
  // The self-check's record of the engine's own network use starts before anything else does.
  const recording = check ? await netLog.startLogging(check.places.record, { captureMode: "default" }).then(() => true, () => false) : false;
  // Names are never looked up over a secure channel to a public name service, nor by the engine's own resolver. The
  // rule set above already answers every name itself; this holds the engine's own settings to the same, whatever a
  // later engine takes as its usual settings. It can only be set once the application is ready.
  app.configureHostResolver({ secureDnsMode: "off", enableBuiltInResolver: false });
  const settings = settingsFile(app.getPath("userData"));
  await settings.load();
  // In a self-check the courses folder is the check's own, and the person's Documents folder is not asked for.
  const usual = check ? check.places.courses : join(app.getPath("documents"), program.name);
  const place = () => ({ path: settings.get().coursesFolder ?? usual, usual: !settings.get().coursesFolder || settings.get().coursesFolder === usual });
  const send = (event: BridgeEvent) => { if (window && !window.isDestroyed()) window.webContents.send(program.events, event); };

  // Course files chosen from the menu's Open window: each is read once, through the application's address, by a random word.
  const chosen = new Map<string, { path: string; name: string; until: number }>();
  const takeChosen = (token: string) => { const found = chosen.get(token); chosen.delete(token); return found && found.until > Date.now() ? found : undefined; };
  // Closing: the page is asked to keep the open course, and answers that it is kept (the window closes) or that it
  // could not be kept (the window stays open and the page asks the person what to do).
  let mayClose = false, askedToClose = false, closing: NodeJS.Timeout | undefined;
  const finishClosing = () => { clearInterval(closing); closing = undefined; askedToClose = false; mayClose = true; if (window && !window.isDestroyed()) window.close(); };
  const holdOpen = () => { clearInterval(closing); closing = undefined; askedToClose = false; };

  const link = program.bridge({
    checking: Boolean(check),
    chosen: takeChosen,
    place,
    setPlace: path => settings.set({ coursesFolder: path === usual ? undefined : path }),
    usualPath: () => usual,
    // The folder courses were last opened in is remembered, also when it is the usual one: Windows can move Documents.
    last: () => settings.get().lastFolder,
    remember: path => settings.set({ lastFolder: path }),
    // Courses are never kept inside the folder the program runs from: an update or a removal replaces everything in it.
    own: [dirname(app.getPath("exe")), __dirname],
    // A course that could not be kept in the courses folder is set aside here, in the application's own data.
    aside: join(app.getPath("userData"), "Courses not kept"),
    about: { name: app.getName(), version: app.getVersion(), parts: [`Electron ${process.versions.electron}`, `Chromium ${process.versions.chrome}`] },
    closeReady: finishClosing,
    closeHeld: holdOpen,
    // A self-check shows nothing, nor does a command with no window, so a call that would open one of the system's windows is refused instead.
    windows: check || quiet ? { save: unseen, folder: unseen, open: unseen, show: unseen } : {
      async save(name) {
        const { title, offered } = program.saveWindow(name);
        const result = await dialog.showSaveDialog(window!, { title, defaultPath: join(app.getPath("documents"), name), filters: offered, properties: ["showOverwriteConfirmation", "createDirectory"] });
        return result.canceled || !result.filePath ? undefined : result.filePath;
      },
      async open(title, offered) {
        const result = await dialog.showOpenDialog(window!, { title, buttonLabel: "Open", properties: ["openFile"], filters: offered });
        return result.canceled || !result.filePaths[0] ? undefined : result.filePaths[0];
      },
      async folder(title, button) {
        const result = await dialog.showOpenDialog(window!, { title, buttonLabel: button, properties: ["openDirectory", "createDirectory"] });
        return result.canceled || !result.filePaths[0] ? undefined : result.filePaths[0];
      },
      async show(folder) { mkdirSync(folder, { recursive: true }); const failed = await shell.openPath(folder); if (failed) throw new Error("The folder could not be opened."); },
    },
  });

  // A command with no window needs the courses folder and nothing more: no session, no page and no menu.
  if (quiet) return link;

  // The session: the application's own address and nothing else, no permission beyond the clipboard, no downloads.
  const here = session.defaultSession;
  protocol.handle(program.scheme, request => program.respond(request, {
    app: payload,
    kept: (course, file) => { try { return link.kept(course, file); } catch { return undefined; } },
    chosen: takeChosen,
  }));
  here.webRequest.onBeforeRequest((details, callback) => {
    const cancel = !(ours(details.url) || details.url.startsWith("data:") || details.url.startsWith("devtools:"));
    if (cancel) check?.refused.push(details.url);
    callback({ cancel });
  });
  const CLIPBOARD = new Set(["clipboard-read", "clipboard-sanitized-write"]);
  here.setPermissionRequestHandler((contents, permission, callback) => callback(CLIPBOARD.has(permission) && ours(contents.getURL())));
  here.setPermissionCheckHandler((_contents, permission, origin) => CLIPBOARD.has(permission) && `${origin}/`.startsWith(`${ORIGIN}/`));
  here.on("will-download", event => event.preventDefault());
  here.setSpellCheckerLanguages(["en-US"]);
  // If a dictionary were ever missing, it would be asked for at the application's own address, which has none: never from outside.
  here.setSpellCheckerDictionaryDownloadURL(`${ORIGIN}/dictionaries/`);

  // Every call the page makes is answered only for the builder's own page, in the window's main frame.
  for (const name of program.calls) ipcMain.handle(`${program.channel}:${name}`, (event, ...args: unknown[]) => {
    const frame = event.senderFrame;
    if (!window || !frame || event.sender !== window.webContents || frame !== window.webContents.mainFrame || !frame.url.startsWith(`${ORIGIN}/`)) throw new Error(`Refused: ${program.name} did not understand that request.`);
    return (link.calls[name] as (...values: unknown[]) => Promise<unknown>)(...args);
  });

  // The window stays on the builder's pages. Another address opens in the person's own browser, and only http or https.
  app.on("web-contents-created", (_event, contents) => {
    contents.setWindowOpenHandler(({ url }) => {
      try { const to = new URL(url); if (to.protocol === "https:" || to.protocol === "http:") setImmediate(() => void shell.openExternal(to.href)); } catch { /* Not an address. */ }
      return { action: "deny" };
    });
    // The window stays on the builder's own page, and a frame in it shows only the pages the program frames (its
    // scheme.ts, mayShow): a file an author added, or any other address of the application, is never opened as a page.
    const alsoTop = check ? [`/${program.selfCheck.page}`] : [];
    contents.on("will-navigate", event => { if (!program.mayShow(event.url, true, alsoTop)) event.preventDefault(); });
    contents.on("will-frame-navigate", event => { if (!program.mayShow(event.url, event.isMainFrame, alsoTop)) event.preventDefault(); });
    contents.on("will-redirect", event => { if (!ours(event.url)) event.preventDefault(); });
    contents.on("will-attach-webview", event => event.preventDefault());
  });

  // The window, where and as large as it was left, if that place is still on a screen.
  const kept = settings.get().window;
  const onScreen = (at: WindowPlace) => at.x !== undefined && at.y !== undefined && screen.getAllDisplays().some(({ workArea }) => at.x! < workArea.x + workArea.width - 80 && at.x! + at.width > workArea.x + 80 && at.y! >= workArea.y - 10 && at.y! < workArea.y + workArea.height - 80);
  window = new BrowserWindow({
    width: kept?.width ?? 1280, height: kept?.height ?? 860, ...(kept && onScreen(kept) ? { x: kept.x, y: kept.y } : {}),
    minWidth: 480, minHeight: 360, show: false, title: program.name, backgroundColor: "#ffffff",
    // Windows draws an .ico best, in the title bar and on the taskbar; the installed program file itself is left as it came.
    icon: join(__dirname, process.platform === "win32" ? "icon.ico" : "icon.png"),
    webPreferences: {
      preload: join(__dirname, "preload.cjs"), contextIsolation: true, sandbox: true, nodeIntegration: false, nodeIntegrationInSubFrames: false, nodeIntegrationInWorker: false,
      webSecurity: true, allowRunningInsecureContent: false, webviewTag: false, navigateOnDragDrop: false, spellcheck: true, devTools: !app.isPackaged,
    },
  });
  const own = window;
  if (kept?.maximized && !check) own.maximize();
  const zoom = (factor: number) => { own.webContents.setZoomFactor(factor); void settings.set({ zoom: factor }); };
  const step = (by: number) => { const now = own.webContents.getZoomFactor(), at = ZOOMS.reduce((best, value, index) => Math.abs(value - now) < Math.abs(ZOOMS[best] - now) ? index : best, 0); zoom(ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, at + by))]); };
  own.webContents.on("did-finish-load", () => own.webContents.setZoomFactor(settings.get().zoom ?? 1));
  // A self-check never shows the window; if anything showed it, the check says so and does not pass.
  if (check) own.on("show", () => { check.shown = true; }); else own.once("ready-to-show", () => own.show());
  const keepPlace = () => { if (own.isDestroyed() || own.isMinimized() || own.isFullScreen()) return; const { x, y, width, height } = own.getNormalBounds(); void settings.set({ window: { x, y, width, height, ...(own.isMaximized() ? { maximized: true } : {}) } }); };
  let placing: NodeJS.Timeout | undefined;
  for (const change of ["resize", "move", "maximize", "unmaximize"] as const) own.on(change as "resize", () => { clearTimeout(placing); placing = setTimeout(keepPlace, 400); });
  // Closing waits for the page to keep the open course. A page that does not answer does not hold the window open for
  // ever: it is given eight seconds in which no call of its own is at work. A course being written to the disk is
  // never cut short by this: while a call is at work the window waits, however long the disk takes.
  own.on("close", event => {
    if (mayClose) { clearTimeout(placing); keepPlace(); return; }
    event.preventDefault();
    if (askedToClose) return;
    askedToClose = true;
    send({ type: "closing" });
    let quiet = Date.now();
    closing = setInterval(() => { if (link.busy()) quiet = Date.now(); else if (Date.now() - quiet >= CLOSE_WAIT) finishClosing(); }, 250);
  });
  own.webContents.on("render-process-gone", () => { mayClose = true; });
  own.on("closed", () => { window = null; });
  // The application ends only when every call still at work has finished and the settings are written (the window's
  // place is kept as it closes), so a file being written is whole and no unfinished file is left behind.
  app.on("window-all-closed", () => { void Promise.race([Promise.all([link.idle(), settings.settled()]), new Promise(done => setTimeout(done, QUIT_WAIT))]).then(() => link.stop()).finally(() => app.quit()); });

  const openCourseFile = async () => {
    const result = await dialog.showOpenDialog(own, { title: "Open a course file", buttonLabel: "Open", properties: ["openFile"], filters: program.courseFiles });
    if (result.canceled || !result.filePaths[0]) return;
    const token = randomBytes(16).toString("hex");
    chosen.set(token, { path: result.filePaths[0], name: basename(result.filePaths[0]), until: Date.now() + 5 * 60 * 1000 });
    send({ type: "course-file", token, name: basename(result.filePaths[0]) });
  };
  const openFile = () => void openCourseFile().catch(() => send({ type: "said", words: "The Open window could not be shown. Try again." }));
  const menu: MenuItemConstructorOptions[] = [
    { label: "&File", submenu: [
      { label: "&New course", accelerator: "CmdOrCtrl+N", click: () => send({ type: "new-course" }) },
      { label: "&Open a course file…", accelerator: "CmdOrCtrl+O", click: openFile },
      { type: "separator" },
      { label: "Open the &courses folder", click: () => void (link.calls.openFolder as () => Promise<unknown>)().catch((error: unknown) => send({ type: "said", words: error instanceof Error && error.message ? error.message : "The courses folder could not be opened." })) },
      { label: "&Where courses are kept", click: () => send({ type: "where-kept" }) },
      { type: "separator" },
      { label: "&Quit", accelerator: "CmdOrCtrl+Q", click: () => own.close() },
    ] },
    { label: "&Edit", submenu: [{ role: "undo" }, { role: "redo" }, { type: "separator" }, { role: "cut" }, { role: "copy" }, { role: "paste" }, { role: "delete" }, { type: "separator" }, { role: "selectAll" }] },
    { label: "&View", submenu: [
      { label: "&Larger text", accelerator: "CmdOrCtrl+Plus", click: () => step(1) },
      { label: "Larger text", accelerator: "CmdOrCtrl+=", visible: false, acceleratorWorksWhenHidden: true, click: () => step(1) },
      { label: "&Smaller text", accelerator: "CmdOrCtrl+-", click: () => step(-1) },
      { label: "&Actual size", accelerator: "CmdOrCtrl+0", click: () => zoom(1) },
      { type: "separator" },
      { label: "&Full screen", role: "togglefullscreen" },
    ] },
    { label: "&Help", submenu: [{ label: `&About ${app.getName()}`, click: () => send({ type: "about" }) }] },
  ];
  Menu.setApplicationMenu(check ? null : Menu.buildFromTemplate(menu));
  if (!check) { await own.loadURL(`${ORIGIN}/`); return undefined; }

  // The self-check: the page writes and publishes a course with the builder's own code, and the disk is then looked at from here.
  const checking = check, steps: Step[] = [checking.ready];
  let page: PageResult = { steps: [] }, timer: NodeJS.Timeout | undefined;
  const late = new Promise<never>((_resolve, reject) => { timer = setTimeout(() => reject(new Error(`It did not finish in ${TIME_LIMIT / 60000} minutes.`)), TIME_LIMIT); });
  try {
    const stopped = Promise.race([late, new Promise<never>((_resolve, reject) => { own.webContents.once("render-process-gone", (_event, details) => reject(new Error(`The page stopped working (${details.reason}).`))); })]);
    await Promise.race([own.loadURL(`${ORIGIN}/${program.selfCheck.page}`), stopped]);
    page = readPageResult(await Promise.race([own.webContents.executeJavaScript(`window.${program.selfCheck.run}()`), stopped]));
    steps.push(...page.steps);
    if (!page.steps.length) steps.push({ step: "The page wrote and published a course", result: "fail", reason: "The page gave back no steps." });
  } catch (error) {
    steps.push({ step: "The page wrote and published a course", result: "fail", reason: `The page did not finish. ${error instanceof Error ? error.message : String(error)}` });
  }
  // The look at the disk has what is left of the same time. A look that is over at once is reported even when there is none left.
  try { steps.push(...await Promise.race([program.selfCheck.onDisk(checking.places, page), late])); } catch (error) {
    steps.push({ step: "The files on the disk were looked at", result: "fail", reason: error instanceof Error ? error.message : String(error) });
  } finally { clearTimeout(timer); }
  await link.stop().catch(() => undefined);
  let record: NetRecord | { problem: string };
  try {
    if (!recording) throw new Error("The record could not be started.");
    await netLog.stopLogging();
    record = readNetRecord(checking.places.record);
  } catch (error) { record = { problem: error instanceof Error ? error.message : String(error) }; }
  const network = networkStep(checking.refused, record);
  const shown = checking.shown || own.isVisible();
  checking.shown = shown;
  steps.push(network.step, { step: "No window was shown", result: shown ? "fail" : "pass", reason: shown ? "The application's window was shown during the check." : "The application's window stayed hidden from start to finish." });
  endSelfCheck(checking, steps, network.outbound);
}
}
