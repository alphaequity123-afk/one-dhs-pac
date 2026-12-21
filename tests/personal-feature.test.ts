import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { suggestionFor } from "../public/profile.js";

// The personal welcome and journal, checked as source: words, routes and what may leave the browser.
const FILES = [
  "public/profile.js", "public/personal.css", "components/personal-welcome.tsx", "components/journal.tsx",
  "components/personal-settings.tsx", "components/personal.module.css", "components/use-workspace-storage.ts",
  "lib/private-notebook.ts", "lib/journal-export.ts", "lib/journal-handoff.ts", "lib/legacy-notes.ts",
  "lib/ask/screen-policy.ts", "app/journal/page.tsx", "app/personal-settings/page.tsx",
];
const source = Object.fromEntries(FILES.map(file => [file, readFileSync(file, "utf8")]));
const all = Object.values(source).join("\n");

describe("the personal welcome and journal", () => {
  it("carry no icons, emoji or decorative glyphs", () => {
    expect(all).not.toMatch(/<svg|<img|\bicon\b|Icon\b|aria-hidden="true" \/>/);
    expect(all).not.toMatch(/[\u2190-\u21ff\u2190\u203a\u2039\u25a0-\u25ff\u2600-\u27bf\u2713\u2714\u2605\u2022]|\p{Extended_Pictographic}/u);
    for (const css of [source["public/personal.css"], source["components/personal.module.css"]])
      expect(css).not.toMatch(/content:\s*["'][^"']+["']/);
  });

  it("never name the owner or use retired terms", () => {
    const footer = readFileSync("components/site-footer.tsx", "utf8").match(/pac-footer-base"><p>([^,<]+),/)?.[1];
    if (footer) expect(all).not.toContain(footer);
    expect(all).not.toMatch(/digital twin/i);
  });

  it("send nothing to a server: no fetch, beacon or form post in the feature itself", () => {
    expect(all).not.toMatch(/\bfetch\(|sendBeacon|XMLHttpRequest|method=["']post/i);
    expect(source["lib/journal-export.ts"]).toMatch(/URL\.createObjectURL/);
  });

  it("link only to pages that exist in this shared codebase, so both units resolve", () => {
    const hrefs = new Set<string>();
    for (const match of all.matchAll(/href[:=]\s*[{"`'(]*\s*["'`](\/[a-z0-9\-/]*)/gi)) hrefs.add(match[1]);
    for (const place of ["/learn/x", "/practice/x", "/minnesota-communities/x"]) hrefs.add(suggestionFor({ href: place, title: "x" })![2]);
    hrefs.delete("/api/downloads/page");
    expect([...hrefs].sort()).toEqual(["/ask", "/culture-navigator", "/journal", "/personal-settings"]);
    for (const href of hrefs) expect(existsSync(`app${href}/page.tsx`), href).toBe(true);
    expect(existsSync("app/api/downloads/page/route.ts")).toBe(true);
  });

  it("remind people to leave out private details wherever they type, and say plainly how to keep a copy", () => {
    expect(source["components/journal.tsx"]).toContain("Leave out client, case, health and personnel details.");
    expect(source["components/journal.tsx"]).toContain("Your journal lives only in this browser on this device. Clearing the browser removes it, and it doesn’t follow you to another device. Download a copy whenever you want to keep one.");
    expect(source["components/journal.tsx"]).toContain("Your entries live only in this browser on this device.");
    expect(source["components/personal-settings.tsx"]).toContain("Clearing the browser removes them, and they don’t follow you to another device, so download a copy whenever you want to keep one.");
    // The honest limit, said plainly where people choose how the device is used.
    expect(source["components/personal-settings.tsx"]).toContain("It opens for whoever uses this browser on this device, which is why a shared device keeps no journal.");
  });

  it("ask for nothing before the journal opens: no passphrase, no sign-in, no lock", () => {
    for (const file of ["components/journal.tsx", "components/personal-settings.tsx", "public/profile.js", "components/personal-welcome.tsx"]) {
      const words = source[file].replace(/^\s*(?:\/\/|\*|\/\*).*$/gm, "");
      expect(words, file).not.toMatch(/passphrase|password|\bunlock|\blocked\b|\block journal|sign in to open|quiet minutes/i);
    }
    expect(source["components/journal.tsx"]).not.toMatch(/type="password"|LOCK_AFTER|pagehide/);
    expect(source["lib/private-notebook.ts"]).not.toMatch(/PBKDF2|deriveKey|iterations/);
    expect(source["lib/private-notebook.ts"]).toMatch(/generateKey\(\{ name: "AES-GCM", length: 256 \}, false, \["encrypt", "decrypt"\]\)/);
  });

  it("keep the first-visit card inline, dismissible with Not now or Escape, and never focused on arrival", () => {
    const welcome = source["public/profile.js"];
    expect(welcome).toContain('"Not now"');
    expect(welcome).toContain('event.key !== "Escape"');
    expect(welcome).not.toMatch(/showModal|role:\s*"dialog"|aria-modal/);
    // First visit shows one quiet line, appended without taking focus; the full card opens only when chosen.
    expect(welcome).toMatch(/function firstVisit\(\) \{(?:(?!\.focus\().)*?root\.append\(invite\)/s);
    expect(welcome).toMatch(/function fullCard\(id\) \{(?:(?!\.focus\().)*?root\.append\(card\)/s);
    expect(welcome).toContain('"Set up a greeting"');
  });

  it("leave Ask about this page off the journal and the privacy settings", () => {
    const rule = readFileSync("components/page-ask.tsx", "utf8").match(/const WITHOUT_PAGE_ASK = (\/.*\/);/)![1];
    const pattern = new RegExp(rule.slice(1, -1));
    for (const path of ["/journal", "/personal-settings", "/ask"]) expect(pattern.test(path), path).toBe(true);
    expect(pattern.test("/learn")).toBe(false);
  });

  it("respect reduced motion, forced colors and print in the welcome styles", () => {
    const css = source["public/personal.css"];
    expect(css).toMatch(/@media \(prefers-reduced-motion: no-preference\)\s*\{\s*\.personal-welcome > \* \{ animation: pw-fade/);
    expect(css).toMatch(/@keyframes pw-fade \{ from \{ opacity: 0; \} to \{ opacity: 1; \} \}/);
    expect(css).toContain("@media (forced-colors: active)");
    expect(css).toMatch(/@media print \{\s*\.personal-welcome \{ display: none !important; \}/);
  });
});
