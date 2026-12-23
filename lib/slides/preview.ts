/**
 * The two pages the slide builder shows in frames, for a host with no website behind it (Course Builder on a person's
 * own computer): the page the canvas draws a slide in, and the owner's preview. On the website a server writes both
 * (app/manage/slide-builder/api/canvas, and the preview page with the course written into it). Here they are fixed
 * files, made once by a build:
 *
 *   slide-canvas.html, slide-canvas.css    the player's style sheets and scripts and no course. The editor calls
 *                                          SlidePlayer.drawSlide() in it, so it must come from the same place as the
 *                                          builder's page.
 *   slide-preview.html, slide-preview.js   the learner player's own page. Its course is not written into it: the
 *                                          script asks the builder page that frames it (PREVIEW_GIVE in host.ts).
 *
 * Neither page holds a script, a style or a handler written inside it: each script and style is a file beside it. So
 * the pages can be served with a policy that runs nothing written into a page, and words an author typed can never
 * run as script there. Both are made from the player's page as the packager writes it (playerPage in
 * scripts/courses/package/slides.ts), so they load what a learner's copy loads; when that page changes into something
 * these cannot be made from, slidePageFiles() stops and says so.
 *
 * Nothing here needs Node or a website.
 */
import { APPLICATIONS } from "./applications.ts";
import { PREVIEW_GIVE } from "./host.ts";

/** The four files, by the name each has beside the builder's page. */
export const SLIDE_PAGES = {
  canvas: "slide-canvas.html",
  canvasStyle: "slide-canvas.css",
  preview: "slide-preview.html",
  previewScript: "slide-preview.js",
} as const;

/**
 * The canvas page's own rules: the slide fills the frame with no border, a panel being worked on shows, and the
 * numbers of the reading order sit on the slide. The website's canvas page has the same rules written into it
 * (app/manage/slide-builder/api/canvas/route.ts); tests/slides-desktop-pages.test.ts holds the two equal.
 */
export const CANVAS_RULES = `html,body{margin:0;padding:0;background:transparent;overflow:hidden}.frame{max-width:none}.stage{border:0}.panel.is-shown,dialog.panel.is-shown{display:block!important}
.reading-number{position:absolute;z-index:5;display:flex;align-items:center;justify-content:center;min-width:calc(40 * var(--unit));height:calc(40 * var(--unit));padding:0 calc(6 * var(--unit));border-radius:calc(20 * var(--unit));background:#003865;color:#fff;font-weight:700;font-size:calc(24 * var(--unit));box-shadow:0 0 0 2px #fff}
`;

/** Where the player's page says whose course it is: the words in its header. */
const WHOSE = "dhs-header__name";

/**
 * Runs in the preview page before the player's scripts. The builder page that frames this one gives the learner's
 * copy of the course, the slide to open at and the view. With no course given, the player does not start and the page
 * says where a preview is opened from.
 *
 * The page is made once, for every course, so the script also says whose course this one is, as a published copy
 * does: the header's words and the address the course's links open are those of the application the course names
 * (lib/slides/applications.ts), or One DSD's when it names none.
 *
 * A program on a person's own computer saves no file from this page. So the page stops a download, and tells the
 * builder page of each press, which then says where a download works. The website's preview is another page, made by a
 * server, and its downloads work.
 */
export const PREVIEW_SCRIPT = `(function () {
  var give = null, given = null;
  try { give = window.parent && window.parent !== window ? window.parent.${PREVIEW_GIVE} : null; } catch (error) { give = null; }
  try { given = typeof give === "function" ? give() : null; } catch (error) { given = null; }
  if (!given || !given.course) {
    var notice = document.getElementById("copy-notice");
    if (notice) { notice.hidden = false; notice.textContent = "Open the preview from the slide builder."; }
    return;
  }
  var page = document.documentElement;
  page.dataset.course = given.course.id;
  if (given.start) page.dataset.start = given.start;
  page.dataset.view = given.view === "reading" ? "reading" : "slide";
  document.title = given.course.title;
  var sites = ${JSON.stringify(APPLICATIONS)};
  var named = given.course.application;
  var site = typeof named === "string" && Object.prototype.hasOwnProperty.call(sites, named) ? sites[named] : sites.dsd;
  page.dataset.site = site.address;
  var whose = document.querySelector(".${WHOSE}");
  if (whose) {
    var name = document.createElement("strong");
    name.textContent = site.name;
    whose.textContent = "";
    whose.appendChild(name);
    whose.appendChild(document.createTextNode(" " + site.organization));
  }
  window.SLIDE_COURSE = given.course;
  document.addEventListener("click", function (event) {
    var download = event.target.closest("a[download]") !== null;
    if (download) event.preventDefault();
    if (typeof given.pressed === "function") given.pressed(download);
  }, true);
})();
`;

/** Whose course the previewed page says it is, and where its links to the application lead. */
export type PreviewSite = { name: string; organization: string; address: string };

/**
 * What to ask playerPage() for, to make these pages from: the player's files at the application's own addresses, the
 * owner's preview (nothing is kept past the visit), and an empty script where a course would be written in, which is
 * where the preview's own script goes.
 */
export const previewPageOptions = (site: PreviewSite) => ({ course: { id: "", title: "Slide preview" }, site, scorm: false, assets: "/", data: { inline: "" }, preview: {} });

/** Where the course is written into the player's page. */
const COURSE = "<script></script>";
const SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script>/g;
const changed = (how: string) => new Error(`The slide player's page has changed: ${how}. See lib/slides/preview.ts.`);

/** A page with nothing written inside it that a strict policy would stop. */
function strict(page: string): string {
  for (const [, attributes, inside] of page.matchAll(SCRIPT)) if (inside || !/\bsrc="\/[^"]+"/.test(attributes)) throw changed("it holds a script that is not a file of the application");
  if (/<style\b/i.test(page) || /\sstyle\s*=/i.test(page)) throw changed("it holds a style written into the page");
  if (/\son[a-z]+\s*=/i.test(page) || /javascript:/i.test(page)) throw changed("it holds a handler written on a tag");
  return page;
}

/** The files to write, by name, made from the player's page: playerPage(previewPageOptions(site)). */
export function slidePageFiles(playerPage: string): Record<string, string> {
  if (playerPage.split(COURSE).length !== 2) throw changed("it does not have the one place where a course is written in");
  if (playerPage.split(`class="${WHOSE}"`).length !== 2) throw changed("it does not have the one place in its header that says which application the course is for");
  const preview = strict(playerPage.replace(COURSE, `<script src="/${SLIDE_PAGES.previewScript}"></script>`));
  const scripts = [...playerPage.matchAll(/<script src="(\/slide-player\/[^"]+\.js)"><\/script>/g)].map(found => found[1]);
  const styles = [...playerPage.matchAll(/<link rel="stylesheet" href="(\/slide-player\/[^"]+\.css)">/g)].map(found => found[1]);
  if (!scripts.length || !styles.length) throw changed("it does not load the player's scripts and style sheet from /slide-player/");
  const canvas = strict(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Slide drawing</title>
${[...styles, `/${SLIDE_PAGES.canvasStyle}`].map(href => `<link rel="stylesheet" href="${href}">`).join("\n")}
</head><body><div class="frame" id="frame"></div>
${scripts.map(src => `<script src="${src}"></script>`).join("")}
</body></html>
`);
  return {
    [SLIDE_PAGES.canvas]: canvas,
    [SLIDE_PAGES.canvasStyle]: CANVAS_RULES,
    [SLIDE_PAGES.preview]: preview,
    [SLIDE_PAGES.previewScript]: PREVIEW_SCRIPT,
  };
}

/** Every file of the application the two pages load, beside their own four: the player's files, which must be there too. */
export function slidePageAddresses(files: Record<string, string>): string[] {
  const own = new Set<string>(Object.values(SLIDE_PAGES).map(name => `/${name}`));
  const named = new Set<string>();
  for (const name of [SLIDE_PAGES.canvas, SLIDE_PAGES.preview]) {
    for (const [, address] of (files[name] ?? "").matchAll(/\b(?:src|href)="(\/[^"]*)"/g)) if (!own.has(address)) named.add(address);
  }
  return [...named];
}
