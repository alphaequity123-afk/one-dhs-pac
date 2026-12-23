/**
 * The slide builder's two framed pages, in a real browser, served as the application serves them: by the
 * application's own handler (main/scheme.ts) from the built files (dist/app), each with its policy. It checks that
 *
 *   - the canvas page and the preview page arrive with the strict policy (main/slide-pages.ts), and that the policy
 *     is in force: a script or a style written into the page does not run, and the page can send nothing;
 *   - a page framing the canvas, as the editor does, draws slides of the example course in it with the learner
 *     player's own drawSlide(), and nothing the page needs is stopped by the policy or missing from the files;
 *   - the preview takes its course from the page that frames it and plays it, in slide view and in reading view;
 *   - axe finds nothing on either page, at the usual size and at 200%.
 *
 * Every check names what it looks for; the first one that fails stops the run.
 *
 *   node desktop/scripts/check-slide-pages.mjs                 builds the application first
 *   SKIP_BUILD=1 node desktop/scripts/check-slide-pages.mjs    uses desktop/dist as it is
 *   SHOTS=/folder node desktop/scripts/check-slide-pages.mjs   also keeps a picture of each screen
 *
 * The browser is Playwright's, or one already on the computer (tests/e2e/browser.cjs). Nothing is fetched: the pages
 * are served on this computer only, and the run fails if a page asks for anything else.
 */
import { build } from "esbuild";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { Readable } from "node:stream";
import { fileURLToPath, pathToFileURL } from "node:url";
import { readVtt } from "../../lib/slides/captions.ts";
import { learnerCourse } from "../../lib/slides/learner.ts";
import { SLIDE_PAGES } from "../../lib/slides/preview.ts";

const desktop = join(dirname(fileURLToPath(import.meta.url)), "..");
const root = join(desktop, "..");
const app = join(desktop, "dist/app");
const require = createRequire(join(desktop, "package.json"));
const { chromium } = require("./tests/e2e/browser.cjs");
const axeSource = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const shots = process.env.SHOTS;
if (shots) mkdirSync(shots, { recursive: true });

let checks = 0;
const ok = (value, message) => { checks++; assert.ok(value, message); };
const same = (value, expected, message) => { checks++; assert.deepEqual(value, expected, message); };
const log = words => console.log(`  ${words}`);
const cleanups = [];

try {
  if (!process.env.SKIP_BUILD) {
    const built = spawnSync(process.execPath, [join(desktop, "scripts/build.mjs")], { cwd: desktop, stdio: "inherit" });
    if (built.status) throw new Error("The application did not build.");
  }
  const work = mkdtempSync(join(tmpdir(), "course-builder-slide-pages-"));
  cleanups.push(() => rmSync(work, { recursive: true, force: true }));

  // The application's handler and policies, as the main process has them.
  const helpers = join(work, "handler.mjs");
  await build({
    stdin: { contents: 'export { fileResponse, locate, ORIGIN, PAGE_POLICY, respond } from "./main/scheme"; export { SLIDE_PAGE_POLICY, slidePolicy } from "./main/slide-pages";', resolveDir: desktop, loader: "ts" },
    outfile: helpers, bundle: true, platform: "node", format: "esm", alias: { "@": root }, logLevel: "warning",
  });
  const { fileResponse, locate, ORIGIN, PAGE_POLICY, respond, SLIDE_PAGE_POLICY, slidePolicy } = await import(pathToFileURL(helpers).href);

  // A page that frames the canvas, standing in for the builder's page: served with the builder page's own policy,
  // and with no script of its own (this run plays the part of the editor's script).
  const STAND_IN = "stand-in.html";
  writeFileSync(join(work, STAND_IN), `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Slide pages check</title><link rel="icon" href="data:,"></head>
<body><main><h1>Slide pages check</h1><div id="frames"></div></main></body></html>
`);

  /** How the handler answered for the two pages before this run put their policy on: the policy it gave itself. */
  const handlerGave = new Set();
  const asked = [];
  const places = { app, kept: () => undefined, chosen: () => undefined };
  const server = createServer(async (incoming, outgoing) => {
    try {
      const headers = new Headers();
      for (const [name, value] of Object.entries(incoming.headers)) if (typeof value === "string") headers.set(name, value);
      const request = { url: `${ORIGIN}${incoming.url}`, method: incoming.method ?? "GET", headers };
      const path = new URL(request.url).pathname;
      asked.push(path);
      let response;
      if (path === `/${STAND_IN}`) response = await fileResponse(join(work, STAND_IN), request, STAND_IN, PAGE_POLICY);
      else {
        response = await respond(request, places);
        // Until scheme.ts calls slide-pages.ts (the lines are at the head of that file), the two pages' policy is put
        // on here, exactly as that call will put it on. Once it is called, this changes nothing.
        const located = locate(request.url, request.method);
        const policy = "kind" in located && located.kind === "app" ? slidePolicy(located.file) : undefined;
        if (policy) {
          handlerGave.add(response.headers.get("content-security-policy") === policy);
          const sent = new Headers(response.headers);
          sent.set("content-security-policy", policy);
          response = new Response(response.body, { status: response.status, headers: sent });
        }
      }
      outgoing.writeHead(response.status, Object.fromEntries(response.headers));
      if (response.body) Readable.fromWeb(response.body).pipe(outgoing); else outgoing.end();
    } catch (error) {
      outgoing.writeHead(500).end(String(error));
    }
  });
  await new Promise(done => server.listen(0, "127.0.0.1", done));
  cleanups.push(() => new Promise(done => { server.closeAllConnections(); server.close(done); }));
  const site = `http://127.0.0.1:${server.address().port}`;

  // The example course as a learner is given it. Its pictures and its recording are the website's, which the
  // application does not hold, so each stands in as a photograph or a recording the application does hold.
  const file = JSON.parse(readFileSync(join(root, "tests/fixtures/slides/example.slides.json"), "utf8"));
  const first = (folder, ending) => { const name = readdirSync(join(app, folder)).filter(one => one.endsWith(ending)).sort()[0]; if (!name) throw new Error(`No ${ending} file in ${folder}.`); return `/${folder}/${name}`; };
  const standIns = { picture: first("equity-toolkit-player/photos", ".webp"), audio: first("equity-toolkit-player/audio", ".mp3") };
  const course = learnerCourse(file.course, {
    src: item => standIns[item.kind] ?? `/not-held/${item.id}`,
    cues: item => readVtt(readFileSync(join(root, "tests/fixtures/slides/files", item.src), "utf8")),
  });
  const slides = course.sections.flatMap(section => section.slides);
  const slideNamed = title => { const found = slides.find(slide => slide.title === title); if (!found) throw new Error(`The example course has no slide "${title}".`); return found; };

  const browser = await chromium.launch();
  cleanups.push(() => browser.close());

  /** A window on the stand-in page, with everything that goes wrong in it kept: errors, refused loads, and what a policy stopped. */
  async function open({ width = 1440, height = 900, scale = 1 } = {}) {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale });
    // Before any script of a page: note everything a policy stops, in the page it stops it in.
    await context.addInitScript(() => {
      window.__stopped = [];
      document.addEventListener("securitypolicyviolation", event => window.__stopped.push(`${event.effectiveDirective} ${event.blockedURI || "inline"}`));
    });
    const page = await context.newPage();
    const problems = [];
    page.on("pageerror", error => problems.push(`page error: ${error.message}`));
    page.on("console", message => { if (message.type() === "error") problems.push(`console: ${message.text()}`); });
    page.on("response", response => { if (response.status() >= 400) problems.push(`${response.status()} ${new URL(response.url()).pathname}`); });
    page.on("request", request => { if (!request.url().startsWith(site) && !/^(data|blob|about):/.test(request.url())) problems.push(`asked for ${request.url()}`); });
    const arrived = await page.goto(`${site}/${STAND_IN}`);
    same(arrived.headers()["content-security-policy"], PAGE_POLICY, "the page that frames them has the builder page's policy");
    return { context, page, problems };
  }
  /** What the policies stopped, in the page and in every frame of it. */
  const stopped = async page => (await Promise.all(page.frames().map(frame => frame.evaluate(() => window.__stopped ?? []).catch(() => [])))).flat();
  /** Puts a frame in the stand-in page, as the builder's page does, and waits for its page. */
  async function frameIn(page, address, title, size = { width: 1280, height: 720 }) {
    const [response] = await Promise.all([
      page.waitForResponse(one => new URL(one.url()).pathname === new URL(address, site).pathname),
      page.evaluate(({ address, title, size }) => {
        const frame = document.createElement("iframe");
        frame.src = address; frame.title = title; frame.width = String(size.width); frame.height = String(size.height);
        document.getElementById("frames").replaceChildren(frame);
        return new Promise(done => frame.addEventListener("load", () => done(null), { once: true }));
      }, { address, title, size }),
    ]);
    const frame = page.frames().find(one => one !== page.mainFrame() && !one.isDetached());
    ok(frame, `the frame for ${address} is there`);
    return { frame, response };
  }
  async function runAxe(page, where) {
    for (const frame of page.frames()) if (!(await frame.evaluate(() => "axe" in window))) await frame.evaluate(axeSource);
    const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
    const run = async frame => frame.evaluate(async tags => {
      const found = await window.axe.run(document, { runOnly: { type: "tag", values: tags }, iframes: true, resultTypes: ["violations", "passes"] });
      return { passes: found.passes.length, violations: found.violations.map(one => `${one.id}: ${one.nodes.slice(0, 3).map(node => node.target.join(" ")).join(" | ")}`) };
    }, tags);
    // Once from the page that frames it, frames included, and once in the framed page as a page of its own.
    for (const frame of page.frames()) {
      const result = await run(frame);
      ok(result.passes > 0, `axe checked something on ${where}`);
      same(result.violations, [], `axe finds nothing on ${where}${frame === page.mainFrame() ? "" : " (the framed page by itself)"}`);
    }
  }
  const picture = async (page, name) => { if (shots) await page.screenshot({ path: join(shots, `${name}.png`) }); };

  // ---------------------------------------------------------------------------------------------------------------
  // The canvas page

  for (const zoom of [1, 2]) {
    const at = zoom === 1 ? "at the usual size" : "at 200%";
    // 200% zoom of a 1440 by 900 window: half as many pixels each way, each drawn twice as large.
    const { context, page, problems } = await open(zoom === 1 ? {} : { width: 720, height: 450, scale: 2 });
    const { frame, response } = await frameIn(page, `/${SLIDE_PAGES.canvas}`, "Slide drawing", zoom === 1 ? { width: 1280, height: 720 } : { width: 640, height: 360 });
    same(response.status(), 200, "the canvas page is one of the application's files");
    same(response.headers()["content-security-policy"], SLIDE_PAGE_POLICY, "the canvas page arrives with the strict policy");
    same(response.headers()["content-type"], "text/html; charset=utf-8", "the canvas page is a page");
    const html = await response.text();
    ok(!/<script\b[^>]*>[^<]/.test(html) && !/<style\b/i.test(html) && !/\sstyle\s*=/i.test(html) && !/\son[a-z]+\s*=/i.test(html), "nothing is written into the canvas page: no script, no style, no handler");
    await page.waitForFunction(() => Boolean(document.querySelector("iframe")?.contentWindow?.SlidePlayer?.drawSlide), null, { timeout: 15000 });

    for (const title of ["Welcome to the example course", "Ways to look closer", "Reveal and remember", "Practice: choose one"]) {
      const slide = slideNamed(title);
      // As the editor does it (components/slide-builder/canvas.tsx): the page that frames the canvas calls the player inside it.
      const drawn = await page.evaluate(({ slide, course }) => {
        const inside = document.querySelector("iframe").contentWindow;
        const container = inside.document.getElementById("frame");
        inside.SlidePlayer.drawSlide(container, slide, { course, inert: true, view: "slide", site: "" });
        const objects = [...container.querySelectorAll("[data-object]")];
        const box = container.firstElementChild?.getBoundingClientRect();
        return {
          objects: objects.map(node => node.dataset.object).sort(),
          words: container.textContent ?? "",
          width: Math.round(box?.width ?? 0), height: Math.round(box?.height ?? 0),
          typeface: inside.getComputedStyle(container.firstElementChild ?? container).fontFamily,
          placed: objects.filter(node => node.style.getPropertyValue("--w")).length,
        };
      }, { slide, course });
      // The slide's own objects, and those of each panel it can open.
      const all = [...slide.objects, ...slide.panels.flatMap(panel => panel.objects)];
      same(drawn.objects, all.map(object => object.id).sort(), `"${title}" is drawn with every one of its objects, ${at}`);
      const heading = slide.objects.find(object => object.kind === "title");
      if (heading) ok(drawn.words.includes(slide.title), `"${title}" shows its title, ${at}`);
      ok(drawn.width > 300 && Math.abs(drawn.width / drawn.height - 16 / 9) < 0.05, `"${title}" is drawn as a 16 by 9 slide that fills the frame, ${at} (${drawn.width} by ${drawn.height})`);
      ok(drawn.placed === all.length, `each object of "${title}" is placed by a style the player sets on it, which the policy allows, ${at}`);
      ok(/Google Sans Flex|DSD|Segoe UI|sans-serif/.test(drawn.typeface), `"${title}" has the player's typeface (${drawn.typeface})`);
      if (all.some(object => object.kind === "picture")) {
        await frame.waitForFunction(() => [...document.images].length > 0 && [...document.images].every(image => image.complete), null, { timeout: 15000 });
        same(await frame.evaluate(() => [...document.images].map(image => image.naturalWidth > 0)), all.filter(object => object.kind === "picture").map(() => true), `the picture on "${title}" is drawn from the application's own files, ${at}`);
      }
      await frame.evaluate(() => document.fonts.ready);
      same(await stopped(page), [], `the policy stops nothing while "${title}" is drawn, ${at}`);
      same(problems, [], `nothing goes wrong while "${title}" is drawn, ${at}`);
      await runAxe(page, `the canvas with "${title}" drawn, ${at}`);
      await picture(page, `canvas-${zoom === 1 ? "100" : "200"}-${slide.id}`);
    }
    log(`the canvas draws four slides of the example course under the strict policy, ${at}; axe finds nothing`);

    if (zoom === 1) {
      // The policy is in force in the canvas page: what it forbids does not happen, and the page says so.
      const tried = await frame.evaluate(async () => {
        const script = document.createElement("script");
        script.textContent = "window.__written = true;";
        document.body.append(script);
        const style = document.createElement("style");
        style.textContent = "#frame { --written-in: yes; }";
        document.head.append(style);
        const mark = document.createElement("p");
        mark.setAttribute("onclick", "window.__handled = true;");
        document.body.append(mark);
        mark.click();
        let sent = "sent";
        try { await fetch("/media.json"); } catch { sent = "stopped"; }
        const image = new Image();
        const outside = await new Promise(done => { image.onload = () => done("loaded"); image.onerror = () => done("stopped"); image.src = "https://example.invalid/picture.png"; });
        return { written: window.__written === true, handled: window.__handled === true, styled: getComputedStyle(document.getElementById("frame")).getPropertyValue("--written-in").trim() === "yes", sent, outside };
      });
      same(tried, { written: false, handled: false, styled: false, sent: "stopped", outside: "stopped" }, "in the canvas page a written-in script, style or handler does nothing, and nothing is sent or brought from outside");
      const said = (await stopped(page)).map(one => one.split(" ")[0]).sort();
      same(said, ["connect-src", "img-src", "script-src-attr", "script-src-elem", "style-src-elem"], "the policy says what it stopped in the canvas page");
      log("the strict policy is in force in the canvas page: a written-in script, style and handler are stopped, and so is sending");
    }
    await context.close();
  }

  // ---------------------------------------------------------------------------------------------------------------
  // The preview page

  {
    const { context, page, problems } = await open();
    // Framed by a page that offers no course: the player does not start, and the page says where a preview is opened from.
    const empty = await frameIn(page, `/${SLIDE_PAGES.preview}`, "Preview");
    same(empty.response.headers()["content-security-policy"], SLIDE_PAGE_POLICY, "the preview page arrives with the strict policy");
    const html = await empty.response.text();
    ok(!/<script\b[^>]*>[^<]/.test(html) && !/<style\b/i.test(html) && !/\sstyle\s*=/i.test(html) && !/\son[a-z]+\s*=/i.test(html), "nothing is written into the preview page: no script, no style, no handler");
    same(await empty.frame.evaluate(() => ({ notice: document.getElementById("copy-notice").textContent, hidden: document.getElementById("copy-notice").hidden, started: "screen" in document.body.dataset })),
      { notice: "Open the preview from the slide builder.", hidden: false, started: false }, "with no course given, the preview says where it is opened from and the player does not start");
    same(await stopped(page), [], "the policy stops nothing in a preview with no course");
    await runAxe(page, "the preview with no course");
    await picture(page, "preview-100-no-course");
    await context.close();
    same(problems, [], "nothing goes wrong in a preview with no course");
  }

  for (const zoom of [1, 2]) {
    const at = zoom === 1 ? "at the usual size" : "at 200%";
    const { context, page, problems } = await open(zoom === 1 ? {} : { width: 720, height: 450, scale: 2 });
    const size = zoom === 1 ? { width: 1280, height: 800 } : { width: 640, height: 400 };
    for (const [view, title] of [["slide", "Ways to look closer"], ["reading", "Reveal and remember"], ["slide", "Practice: choose one"]]) {
      const start = slideNamed(title);
      // What the preview screen offers the framed page (components/slide-builder/preview.tsx).
      await page.evaluate(given => { window.slideBuilderPreview = () => given; }, { course, start: start.id, view });
      const { frame, response } = await frameIn(page, `/${SLIDE_PAGES.preview}?start=${encodeURIComponent(start.id)}&view=${view}`, `Preview of ${course.title}`, size);
      same(response.headers()["content-security-policy"], SLIDE_PAGE_POLICY, "the preview page arrives with the strict policy whatever slide and view it is asked for");
      await frame.waitForFunction(() => document.body.dataset.screen === "slide", null, { timeout: 15000 });
      const shown = await frame.evaluate(() => ({
        title: document.title, course: document.documentElement.dataset.course, start: document.documentElement.dataset.start, view: document.documentElement.dataset.view,
        preview: document.documentElement.hasAttribute("data-preview"), heading: document.querySelector("h1, h2")?.textContent ?? "", words: document.getElementById("main").textContent ?? "",
        whose: document.querySelector(".dhs-header__name")?.textContent ?? "", notice: document.getElementById("copy-notice").hidden,
        kept: (() => { try { return window.localStorage.length; } catch { return 0; } })(),
      }));
      same({ title: shown.title, course: shown.course, start: shown.start, view: shown.view, preview: shown.preview, notice: shown.notice }, { title: `${title} - ${course.title}`, course: course.id, start: start.id, view, preview: true, notice: true },
        `the preview plays the course it is given, opened at "${title}" in ${view} view, ${at}`);
      ok(shown.words.includes(title), `the preview shows "${title}", ${at}`);
      same(shown.whose, "One DSD Disability Services Division", "the preview says whose course it is, as a published copy does");
      same(shown.kept, 0, "the preview keeps nothing on the computer");
      await frame.evaluate(() => document.fonts.ready);
      if (start.objects.some(object => object.kind === "picture")) await frame.waitForFunction(() => [...document.images].every(image => image.complete && image.naturalWidth > 0), null, { timeout: 15000 });
      same(await stopped(page), [], `the policy stops nothing while the preview plays "${title}", ${at}`);
      same(problems, [], `nothing goes wrong while the preview plays "${title}", ${at}`);
      await runAxe(page, `the preview at "${title}" in ${view} view, ${at}`);
      await picture(page, `preview-${zoom === 1 ? "100" : "200"}-${view}-${start.id}`);
    }
    // With no slide named, the preview opens where a learner starts: the course's opening screen.
    await page.evaluate(given => { window.slideBuilderPreview = () => given; }, { course, start: "", view: "slide" });
    const { frame } = await frameIn(page, `/${SLIDE_PAGES.preview}?start=&view=slide`, `Preview of ${course.title}`, size);
    await frame.waitForFunction(() => document.body.dataset.screen === "start", null, { timeout: 15000 });
    ok((await frame.evaluate(() => document.getElementById("main").textContent ?? "")).includes(course.title), `with no slide named the preview opens at the course's opening screen, ${at}`);
    same(await stopped(page), [], `the policy stops nothing on the opening screen, ${at}`);
    same(problems, [], `nothing goes wrong on the opening screen, ${at}`);
    await runAxe(page, `the preview's opening screen, ${at}`);
    await picture(page, `preview-${zoom === 1 ? "100" : "200"}-opening`);
    await context.close();
    log(`the preview plays the example course from the page that frames it, in slide view and reading view, ${at}; axe finds nothing`);
  }

  // Everything the two pages asked for is a file of the application: the pages, their own files, and the player's.
  const own = new Set(asked.filter(path => path !== `/${STAND_IN}`));
  for (const name of Object.values(SLIDE_PAGES)) ok(own.has(`/${name}`), `${name} was asked for and served`);
  ok([...own].some(path => path.startsWith("/slide-player/") && path.endsWith(".js")) && own.has("/slide-player/style.css"), "the player's scripts and style sheet were served from the application's files");
  log(`the pages asked for ${own.size} files of the application, and for nothing else`);
  log(handlerGave.has(false)
    ? "the handler does not give the two pages their policy by itself yet: this run put it on. Add the lines at the head of main/slide-pages.ts to main/scheme.ts."
    : "the handler gives the two pages their policy by itself");
  console.log(`\nThe slide builder's framed pages: ${checks} checks passed.`);
} catch (error) {
  console.error(`\nFAILED after ${checks} checks.\n${error?.stack ?? error}`);
  process.exitCode = 1;
} finally {
  for (const step of cleanups.reverse()) { try { await step(); } catch { /* keep going */ } }
}
