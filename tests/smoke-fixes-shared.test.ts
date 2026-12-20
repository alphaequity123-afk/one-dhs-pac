import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

describe("Sources and further reading on a narrow screen", () => {
  it("wraps a long web address inside the panel", () => {
    const css = read("app/globals.css");
    expect(css).toMatch(/\.source-list :is\(li, a, p\) \{ overflow-wrap: anywhere; \}/);
    expect(css).toMatch(/\.source-list, \.source-list li \{ min-width: 0; \}/);
  });
});

describe("Site menu and the keyboard", () => {
  const header = read("components/site-header.tsx");
  it("closes with Escape and returns focus to the Menu button", () => {
    expect(header).toContain('if (event.key !== "Escape") return;');
    expect(header).toMatch(/setOpenOn\(null\);[\s\S]{0,200}menuButton\.current\?\.focus\(\);/);
    expect(header).toContain('document.addEventListener("keydown", onKey);');
    expect(header).toContain('return () => document.removeEventListener("keydown", onKey);');
  });
  it("does not pull focus back from another part of the page", () => {
    expect(header).toContain("if (!active || active === document.body || header.current?.contains(active)) menuButton.current?.focus();");
  });
  it("moves focus into the menu when the person opens it", () => {
    // The first link that is showing: on a wide One DSD screen the menu leaves out the pages already in the row above it.
    expect(header).toContain('querySelectorAll<HTMLElement>("#site-nav a") ?? [])].find(link => link.offsetParent !== null)?.focus();');
    expect(header).toContain("openedByPerson.current = !open;");
    expect(header).toMatch(/<button ref=\{menuButton\}[^>]*aria-expanded=\{open\} aria-controls="site-nav"/);
  });
});

describe("Feedback form when the reply is not readable", () => {
  const feedback = read("components/quality-feedback.tsx");
  it("shows the ordinary failure message instead of a parser or network error", () => {
    expect(feedback).toContain("const FAILED='Feedback could not be sent. Please try again.';");
    expect(feedback).toContain("await response.json().catch(()=>null)");
    expect(feedback).toContain("}catch{setStatus(FAILED);}");
    expect(feedback).not.toContain("error.message");
  });
  it("still shows the application's own explanation when it sends one", () => {
    expect(feedback).toContain("setStatus(typeof data?.error==='string'&&data.error.trim()?data.error:FAILED);return;");
  });
});

describe("No icons outside the Ask box (owner, 2026-12-20)", () => {
  it("labels the welcome video controls in words alone", () => {
    const video = read("components/dsd-welcome-video.tsx");
    expect(video).toContain("onClick={begin}>Watch</button>");
    expect(video).toContain('aria-label="Watch the One DSD welcome video"');
    expect(video).not.toMatch(/[▶►⏵]/);
    // The transcript opens under the video, not in a bar above it.
    expect(video.indexOf("dsd-welcome-more")).toBeGreaterThan(video.indexOf("dsd-welcome-frame"));
    expect(video).not.toContain("dsd-welcome-bar");
    expect(video).toContain("onClick={reset}>Close video</button>");
  });
  it("uses the browser's own disclosure marker on Approaches and Impact", () => {
    const css = read("app/approaches-and-impact/approaches-impact.css");
    expect(css).not.toContain("details-marker");
    expect(css).not.toMatch(/summary::after\{content:"[+–]"/);
  });
  it("has no arrow glyphs on step buttons and links", () => {
    expect(read("components/black-minnesotans.tsx")).not.toMatch(/[←→]/);
    expect(read("components/culture-navigator.tsx")).not.toMatch(/[←→]/);
  });
});
