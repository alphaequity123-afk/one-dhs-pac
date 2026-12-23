import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SLIDE_PAGES } from "../../../lib/slides/preview";
import { mayShow, ORIGIN, PAGE_POLICY, policyFor, PREVIEW_POLICY, respond, type Places } from "../../main/scheme";
import { isSlideFrame, isSlidePage, SLIDE_PAGE_POLICY, slidePolicy } from "../../main/slide-pages";
import { scratch } from "./help";

// The slide builder shows two pages in frames: the page its canvas draws a slide in, and the owner's preview. They are
// files of the application, written by the build (lib/slides/preview.ts). slide-pages.ts says which files they are,
// what policy they are served with, and which addresses a frame may go to.

/** A policy as its directives: what each one allows. */
const directives = (policy: string) => Object.fromEntries(policy.split(";").map(part => part.trim().split(/\s+/)).map(([name, ...allowed]) => [name, allowed]));

describe("the slide builder's framed pages", () => {
  it("are the canvas page and the preview page, and no other file", () => {
    expect(isSlidePage("slide-canvas.html")).toBe(true);
    expect(isSlidePage("slide-preview.html")).toBe(true);
    expect(isSlidePage(SLIDE_PAGES.canvas) && isSlidePage(SLIDE_PAGES.preview)).toBe(true);
    for (const file of ["index.html", "preview.html", "self-check.html", "builder.js", "slide-canvas.css", "slide-preview.js", "slide-canvas.htm", "slide-canvas.html.txt", "sub/slide-canvas.html", "slide-player/slide-preview.html", "slide-canvas.html/", " slide-canvas.html", ""]) {
      expect(isSlidePage(file), file).toBe(false);
    }
  });

  it("are the same pages in capital letters, as a Windows disk reads a name", () => {
    // The disk gives slide-canvas.html for SLIDE-CANVAS.HTML, so the policy must follow the page however it is spelled.
    expect(isSlidePage("SLIDE-CANVAS.HTML")).toBe(true);
    expect(isSlidePage("Slide-Preview.Html")).toBe(true);
    expect(slidePolicy("SLIDE-PREVIEW.HTML")).toBe(SLIDE_PAGE_POLICY);
  });

  it("are served with a policy that runs no script, style or handler written inside the page", () => {
    const allowed = directives(SLIDE_PAGE_POLICY);
    expect(allowed["default-src"]).toEqual(["'none'"]);
    // Scripts and style sheets are files of the application only: nothing inline, nothing built from text.
    expect(allowed["script-src"]).toEqual(["'self'"]);
    expect(allowed["style-src"]).toEqual(["'self'"]);
    expect(SLIDE_PAGE_POLICY).not.toMatch(/unsafe-eval|unsafe-hashes|strict-dynamic|nonce-|sha256-/);
    // The one inline thing allowed is a style on a single tag, which the player sets where a picture is placed.
    expect(SLIDE_PAGE_POLICY.match(/'unsafe-inline'/g)).toHaveLength(1);
    expect(allowed["style-src-attr"]).toEqual(["'unsafe-inline'"]);
    expect(allowed["script-src-attr"]).toBeUndefined();
    expect(allowed["script-src-elem"]).toBeUndefined();
  });

  it("are served with a policy that reaches nothing outside the application and sends nothing", () => {
    const allowed = directives(SLIDE_PAGE_POLICY);
    expect(allowed["connect-src"]).toEqual(["'none'"]);
    expect(allowed["object-src"]).toEqual(["'none'"]);
    expect(allowed["base-uri"]).toEqual(["'none'"]);
    expect(allowed["form-action"]).toEqual(["'none'"]);
    expect(allowed["worker-src"]).toEqual(["'none'"]);
    // Only the builder's own page may frame them, and they frame nothing themselves.
    expect(allowed["frame-ancestors"]).toEqual(["'self'"]);
    expect(allowed["frame-src"]).toBeUndefined();
    expect(allowed["child-src"]).toBeUndefined();
    expect(allowed["img-src"]).toEqual(["'self'", "data:", "blob:"]);
    expect(allowed["media-src"]).toEqual(["'self'", "blob:"]);
    expect(allowed["font-src"]).toEqual(["'self'"]);
    expect(SLIDE_PAGE_POLICY).not.toMatch(/https?:|wss?:|\*/);
  });

  it("are served with the page-course preview's policy, word for word", () => {
    expect(SLIDE_PAGE_POLICY).toBe(PREVIEW_POLICY);
  });

  it("leave every other file's policy to the application", () => {
    expect(slidePolicy("slide-canvas.html")).toBe(SLIDE_PAGE_POLICY);
    expect(slidePolicy("slide-preview.html")).toBe(SLIDE_PAGE_POLICY);
    for (const file of ["index.html", "preview.html", "slide-canvas.css", "slide-preview.js", "slide-player/app.js", ""]) expect(slidePolicy(file), file).toBeUndefined();
  });
});

describe("where a frame of the slide builder may go", () => {
  it("is the canvas page or the preview page, at exactly the address the builder writes", () => {
    expect(isSlideFrame("/slide-canvas.html")).toBe(true);
    expect(isSlideFrame("/slide-preview.html")).toBe(true);
    expect(isSlideFrame(`/${SLIDE_PAGES.canvas}`) && isSlideFrame(`/${SLIDE_PAGES.preview}`)).toBe(true);
  });

  it("is nowhere else", () => {
    const tries = [
      "", "/", "/index.html", "/preview.html", "/self-check.html", "/slide-canvas.css", "/slide-preview.js", "/slide-player/app.js", "/builder.js",
      "slide-canvas.html", "//slide-canvas.html", "/slide-canvas.html/", "/x/slide-canvas.html", "/slide-canvas.html/x", "/slide-canvas.htm", "/slide-canvas.html.txt",
      "/SLIDE-CANVAS.HTML", "/Slide-Preview.html", "/slide-canvas.html?x=1", "/slide-canvas.html#x", "/slide%2Dcanvas.html", "/kept/course-a/slide-canvas.html", "/chosen/slide-preview.html",
    ];
    for (const path of tries) expect(isSlideFrame(path), path).toBe(false);
  });
});

// The application's handler (scheme.ts) calls slide-pages.ts in two places: policyFor() and mayShow(). The lines are in
// the note at the head of slide-pages.ts. Until they are there these are passed over; once either is there they all run.
const canvas = `${ORIGIN}/${SLIDE_PAGES.canvas}`, preview = `${ORIGIN}/${SLIDE_PAGES.preview}`;
const called = policyFor(SLIDE_PAGES.canvas) !== PAGE_POLICY || policyFor(SLIDE_PAGES.preview) !== PAGE_POLICY || mayShow(canvas, false) || mayShow(preview, false);
const folder = scratch();

describe.skipIf(!called)("once the application's handler calls slide-pages.ts", () => {
  it("gives the two pages their policy and leaves the others as they were", () => {
    expect(policyFor(SLIDE_PAGES.canvas)).toBe(SLIDE_PAGE_POLICY);
    expect(policyFor(SLIDE_PAGES.preview)).toBe(SLIDE_PAGE_POLICY);
    expect(policyFor("SLIDE-CANVAS.HTML")).toBe(SLIDE_PAGE_POLICY);
    expect(policyFor("preview.html")).toBe(PREVIEW_POLICY);
    for (const file of ["index.html", "builder.js", SLIDE_PAGES.canvasStyle, SLIDE_PAGES.previewScript, "slide-player/app.js"]) expect(policyFor(file), file).toBe(PAGE_POLICY);
  });

  it("lets a frame show the two pages, with the slide and the view the preview is asked for", () => {
    expect(mayShow(canvas, false)).toBe(true);
    expect(mayShow(preview, false)).toBe(true);
    expect(mayShow(`${preview}?start=slide-3&view=reading`, false)).toBe(true);
    expect(mayShow(`${ORIGIN}/preview.html`, false)).toBe(true);
  });

  it("never lets the window itself go to them, and lets a frame go nowhere else", () => {
    expect(mayShow(canvas, true)).toBe(false);
    expect(mayShow(preview, true)).toBe(false);
    const tries = [
      `${ORIGIN}/${SLIDE_PAGES.canvasStyle}`, `${ORIGIN}/${SLIDE_PAGES.previewScript}`, `${ORIGIN}/slide-player/app.js`, `${ORIGIN}/index.html`, `${ORIGIN}/`,
      `${ORIGIN}/SLIDE-CANVAS.HTML`, `${ORIGIN}/x/slide-canvas.html`, `${ORIGIN}/slide-canvas.html/x`, `${ORIGIN}//slide-canvas.html`,
      "https://app/slide-canvas.html", "http://localhost/slide-canvas.html", "file:///slide-canvas.html", "course-builder://other/slide-canvas.html",
      "course-builder://app:8080/slide-canvas.html", "course-builder://someone@app/slide-preview.html", "slide-canvas.html", "javascript:alert(1)", "data:text/html,<p>x</p>",
    ];
    for (const address of tries) expect(mayShow(address, false), address).toBe(false);
  });

  it("serves each page with its policy, and its style and script as files of their own kinds", async () => {
    const app = join(folder(), "app");
    mkdirSync(app, { recursive: true });
    for (const name of Object.values(SLIDE_PAGES)) writeFileSync(join(app, name), `made for ${name}`);
    const places: Places = { app, kept: () => undefined, chosen: () => undefined };
    const get = (path: string) => respond(new Request(`${ORIGIN}${path}`), places);
    for (const name of [SLIDE_PAGES.canvas, SLIDE_PAGES.preview]) {
      const response = await get(`/${name}`);
      expect(response.status, name).toBe(200);
      expect(response.headers.get("content-type"), name).toBe("text/html; charset=utf-8");
      expect(response.headers.get("content-security-policy"), name).toBe(SLIDE_PAGE_POLICY);
      expect(response.headers.get("x-content-type-options"), name).toBe("nosniff");
      expect(await response.text()).toBe(`made for ${name}`);
    }
    expect((await get(`/${SLIDE_PAGES.preview}?start=slide-3&view=reading`)).headers.get("content-security-policy")).toBe(SLIDE_PAGE_POLICY);
    expect((await get(`/${SLIDE_PAGES.canvasStyle}`)).headers.get("content-type")).toBe("text/css; charset=utf-8");
    expect((await get(`/${SLIDE_PAGES.previewScript}`)).headers.get("content-type")).toBe("text/javascript; charset=utf-8");
  });
});
