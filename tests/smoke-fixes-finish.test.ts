import { readFileSync, existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { descriptionBeyondTitle, resourceCount } from "../lib/kb/list-labels";
import { collectionTitle } from "../lib/kb/library-groups";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const has = (path: string) => existsSync(new URL(`../${path}`, import.meta.url));

describe("finishing pass: list wording", () => {
  it("counts resources in words a person would use", () => {
    expect(resourceCount(1)).toBe("1 resource");
    expect(resourceCount(2)).toBe("2 resources");
    expect(resourceCount(1234)).toBe("1,234 resources");
    expect(resourceCount(0)).toBe("");
    expect(resourceCount(undefined)).toBe("");
  });
  it("leaves out a description that only repeats the title", () => {
    expect(descriptionBeyondTitle("Hmong Minnesotans", "Hmong Minnesotans")).toBe("");
    expect(descriptionBeyondTitle("Hmong Minnesotans", " hmong minnesotans. ")).toBe("");
    expect(descriptionBeyondTitle("Hmong Minnesotans", "History, voices and services.")).toBe("History, voices and services.");
    expect(descriptionBeyondTitle("Title", null)).toBe("");
  });
  it("uses the helpers where counts and descriptions are listed", () => {
    expect(read("app/library/page.tsx")).not.toMatch(/\} resources<\/p>/);
    expect(read("app/areas/page.tsx")).not.toContain("?? 0} resources");
    expect(read("app/library/page.tsx")).toContain("descriptionBeyondTitle(item.title, item.summary)");
  });
  it("names the page and its collection Minnesota Communities", () => {
    expect(collectionTitle("minnesota-communities", "Minnesota communities")).toBe("Minnesota Communities");
    expect(read("lib/site-map.ts")).not.toContain('["Minnesota communities"');
  });
});

describe("finishing pass: pages and controls", () => {
  it("gives Tools for your work and Racism and anti-racism a page column", () => {
    for (const page of ["app/learn/tools/page.tsx", "app/learn/racism-and-antiracism/page.tsx"]) {
      expect(read(page)).toContain('<div className="shell development">');
      expect(read(page)).toContain('import "@/app/learn/leadership/development/development.css";');
    }
  });
  it("starts the banner text on the page column and never shrinks the picture inside its box", () => {
    const css = read("app/recovered-theme.css");
    expect(css).not.toContain("calc((100vw - 1040px) / 2)); }");
    expect(css).not.toMatch(/pac-band-picture\{[^}]*object-fit:contain/);
    expect(css).toMatch(/pac-band-picture\{[^}]*aspect-ratio:3 \/ 2!important[^}]*object-fit:cover!important/);
  });
  it("gives form fields an outline of at least 3:1", () => {
    expect(read("app/recovered-theme.css")).toContain("border: 1px solid #6b7f8f;");
    expect(read("components/ask-chat.css")).toMatch(/\.ask-composer \{[^}]*border: 1px solid #6b7f8f !important/);
    expect(read("components/ask-chat.css")).toContain(".ask-composer:focus-within");
  });
  it("labels the answer's read-aloud control with the word Listen and no picture", () => {
    const form = read("components/ask-form.tsx");
    expect(form).toContain('{reading === i ? "Stop listening" : "Listen"}</button>');
    expect(form).not.toContain("speakerIcon");
    expect(form).toMatch(/<button type="button" className="ask-read" aria-pressed=\{reading === i\} onClick=\{\(\) => readAloud\(turn, i\)\}>/);
  });
  it("has no arrows on the home equity scale", () => {
    expect(read("app/home.css")).not.toMatch(/home-equity-scale[^{]*::(before|after)\s*\{\s*content:\s*"[^"]*\\219[02]/);
  });
  it("shows the caption panel only once a caption has appeared", () => {
    expect(read("components/captions-below.tsx")).toContain('display: on && started ? "block" : "none"');
  });
  it("uses one breadcrumb separator", () => {
    for (const page of ["app/audio-library/page.tsx", "app/understanding-into-action/page.tsx", "app/walkthrough/page.tsx"]) {
      if (has(page)) expect(read(page)).not.toMatch(/Breadcrumb"><Link href="\/">Home<\/Link> \/ /);
    }
  });
  it("hides the Menu button where it would repeat a visible navigation row", () => {
    const css = read("app/finish.css");
    expect(css).toMatch(/min-width: 601px\) \{\s*html body[^{]*header\.site-header:not\(\[data-unit="dsd"\]\) \.utilities \.menu-button \{ display: none !important; \}/);
    expect(read("app/layout.tsx")).toContain('import "./finish.css";');
    if (read("components/site-header.tsx").includes("dsd-quick-nav")) {
      expect(read("components/site-header.tsx")).toContain('"in-quick-row"');
      expect(css).toContain('.nav li.in-quick-row { display: none !important; }');
      expect(css).toMatch(/max-width: 850px\) \{\s*html body[^{]*\.dsd-quick-nav \{ display: none !important; \}/);
    }
  });
  it("numbers ten or more parts of a resource without cutting off a digit", () => {
    expect(read("app/r/[slug]/page.tsx")).toContain('listStyle: "decimal", paddingLeft: "2.75rem"');
  });
});
