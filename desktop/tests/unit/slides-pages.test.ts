import { describe, expect, it } from "vitest";
import { SLIDE_PAGES } from "../../../lib/slides/preview";
import { mayShow, ORIGIN, PAGE_POLICY, policyFor, PREVIEW_POLICY } from "../../main/scheme";
import { isSlideFrame, isSlidePage, SLIDE_PAGE_POLICY, slidePolicy } from "../../slides/main/slide-pages";

// Slide Builder shows two pages in frames: the page its canvas draws a slide in, and the owner's preview. They are
// files of the program, written by the build (lib/slides/preview.ts). slides/main/slide-pages.ts says which files they
// are, what policy they are served with, and which addresses a frame may go to. Slide Builder's own handler calls it.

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

  it("are served with the policy Course Builder's preview is served with, word for word", () => {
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

describe("Course Builder, which is another program", () => {
  it("knows nothing of the slide pages: its window frames neither, and gives neither a policy of its own", () => {
    for (const page of [SLIDE_PAGES.canvas, SLIDE_PAGES.preview]) {
      expect(mayShow(`${ORIGIN}/${page}`, false), page).toBe(false);
      expect(mayShow(`${ORIGIN}/${page}`, true), page).toBe(false);
      expect(policyFor(page), page).toBe(PAGE_POLICY);
    }
  });
});
