import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { createElement, type ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ databaseConfigured: () => false, sql: () => { throw new Error("no database in tests"); } }));
vi.mock("@/lib/ask/screen-context", () => ({}));
vi.mock("next/navigation", async importOriginal => ({ ...(await importOriginal<object>()), usePathname: () => "/learn" }));
import Readings from "@/app/learn/readings/page";
import Reading, { generateMetadata as readingTitle } from "@/app/learn/readings/[readingId]/page";
import Pathways from "@/app/learn/readings/pathways/page";
import ServiceNotice from "@/app/learn/readings/practice/service-notice/page";
import { readings, readingById } from "@/lib/readings/collection";
import { LIBRARY_ITEMS, libraryItemHref, zoneRedirects } from "@/lib/zone-redirects";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import nextConfig from "../next.config";

afterEach(() => vi.unstubAllEnvs());

type Unit = "dhs" | "dsd";
const as = (unit: Unit) => vi.stubEnv("PAC_UNIT", unit);
const html = async (page: ReactElement | Promise<ReactElement>) => renderToStaticMarkup(await page);
const notFoundOf = async (run: () => unknown) => {
  try { await run(); } catch (error) { return String((error as { digest?: string }).digest ?? error); }
  return "";
};
const reading = (id: string) => html(Reading({ params: Promise.resolve({ readingId: id }) }));
const index = (query: Record<string, string> = {}) => html(Readings({ searchParams: Promise.resolve(query) }));
/** Owner rules: the site is never called a program and never described as generated. */
const plainNaming = (text: string, name: string) => {
  expect(/\b(?:this|the|our) program\b(?! (?:area|staff|leadership|lines|datasets))/i.exec(text)?.[0] ?? null, name).toBeNull();
  expect(text, name).not.toMatch(/\bAI[- ]generated\b|digital twin|claude\.ai/i);
};

describe("readings moved from the original One DSD app (zone retirement phase 2, part A)", () => {
  it("has all 304 readings, each at its original address", async () => {
    expect(readings).toHaveLength(304);
    expect(new Set(readings.map(book => book.id)).size).toBe(304);
    expect(readingById("reading-001")?.title).toBe("So You Want to Talk About Race");
    expect(readingById("reading-068")).toBeUndefined();
    expect((await readingTitle({ params: Promise.resolve({ readingId: "reading-001" }) })).title).toBe("So You Want to Talk About Race");
    expect(await notFoundOf(() => Reading({ params: Promise.resolve({ readingId: "reading-999" }) }))).toContain("NEXT_HTTP_ERROR_FALLBACK;404");
    expect(await notFoundOf(() => Reading({ params: Promise.resolve({ readingId: "../etc" }) }))).toContain("404");
  });

  for (const unit of ["dhs", "dsd"] as const) it(`renders a reading, the list, the pathways and the example on ${unit}`, async () => {
    as(unit);
    const book = await reading("reading-001");
    expect(book).toContain("<h1>So You Want to Talk About Race</h1>");
    expect(book).toContain("Ijeoma Oluo");
    expect(book).toContain("Key ideas");
    expect(book).toContain('href="/learn/readings?theme=identity"');
    expect(book).not.toMatch(/One DSD/);
    const list = await index();
    expect(list).toContain("Books and ideas for your work");
    expect(list).toContain("of 304 readings");
    expect(list).toContain('href="/learn/readings?page=2"');
    const pages: Array<[string, string]> = [["reading", book], ["list", list], ["pathways", await html(Pathways())], ["service notice", await html(ServiceNotice())]];
    for (const [name, text] of pages) plainNaming(text, `${unit} ${name}`);
    for (const id of ["reading-121", "reading-202", "reading-105", "reading-300"]) plainNaming(await reading(id), `${unit} ${id}`);
  });

  it("labels notes written for Disability Services Division staff on One DHS only", async () => {
    as("dhs");
    const dhs = await reading("reading-202");
    expect(dhs).toContain("From the Disability Services Division");
    expect(await reading("reading-001")).not.toContain("From the Disability Services Division");
    as("dsd");
    expect(await reading("reading-202")).not.toContain("From the Disability Services Division");
  });

  it("finds readings by words, subject and collection", async () => {
    const found = await index({ q: "Oluo" });
    expect(found).toContain("So You Want to Talk About Race");
    expect(found).toContain("Showing 1 to 2 of 2 readings (304 in all)");
    expect(await index({ q: "zzzz-no-such-book" })).toContain("No readings match");
    expect(await index({ section: "7" })).toContain("of 12 readings");
    expect(await index({ theme: "not-a-theme" })).toContain("of 304 readings");
  });

  it("leaves division-only planning tools out on One DHS", async () => {
    as("dhs");
    expect(await html(Pathways())).not.toContain('href="/practice/clas"');
    const dhsNotice = await html(ServiceNotice());
    expect(dhsNotice).not.toContain('href="/practice/clas"');
    expect(dhsNotice).toContain("someone using a public service");
    as("dsd");
    expect(await html(Pathways())).toContain('href="/practice/clas"');
    const dsdNotice = await html(ServiceNotice());
    expect(dsdNotice).toContain('href="/practice/clas"');
    expect(dsdNotice).toContain("receiving disability services");
    expect(dsdNotice).not.toContain('href="/program/implementation');
  });
});

/** Every /library/<id> address written in the shared code (records included), as the zone retirement plan counts them. */
function linkedLibraryIds(): string[] {
  const root = path.resolve(__dirname, "..");
  const ids = new Set<string>();
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = path.join(dir, name);
      const rel = path.relative(root, full).replace(/\\/g, "/");
      if (rel === "data/kb" || name === "node_modules" || name === ".next") continue;
      if (statSync(full).isDirectory()) { walk(full); continue; }
      if (!/\.(tsx?|json|mjs)$/.test(name) || /\.test\./.test(name)) continue;
      for (const match of readFileSync(full, "utf8").matchAll(/["'`(]\/(?:library|resources)\/((?:ja|lm|pn|tool|ext)-[a-z0-9-]+)/g)) ids.add(match[1]);
    }
  };
  for (const top of ["app", "components", "lib", "data"]) walk(path.join(root, top));
  return [...ids].sort();
}

describe("former library item and course addresses", () => {
  it("open the published resource for every library item the shared code links to", () => {
    const linked = linkedLibraryIds();
    expect(linked.length).toBeGreaterThanOrEqual(59);
    expect(linked.filter(id => !libraryItemHref(id))).toEqual([]);
    expect(libraryItemHref("ja-plain-language")).toBe("/r/plain-language-and-accessible-documents-checklist");
    expect(libraryItemHref("tool-idi")).toBe("/r/tool-card-intercultural-development-inventory-idi");
    expect(libraryItemHref("not-an-item")).toBeUndefined();
    expect(Object.keys(LIBRARY_ITEMS).length).toBe(90);
    expect(Object.values(LIBRARY_ITEMS).every(slug => /^[a-z0-9-]+$/.test(slug))).toBe(true);
  });

  it("are redirects on both sites, ahead of the general /resources rule", async () => {
    for (const unit of ["dhs", "dsd"] as const) {
      as(unit);
      const rules = await nextConfig.redirects!();
      const find = (source: string) => rules.find(rule => rule.source === source);
      expect(find("/library/ja-plain-language")?.destination, unit).toBe("/r/plain-language-and-accessible-documents-checklist");
      expect(find("/resources/ja-plain-language")?.destination, unit).toBe("/r/plain-language-and-accessible-documents-checklist");
      expect(find("/c/:id")?.destination, unit).toBe("/courses/:id");
      expect(find("/c/:id/:lesson")?.destination, unit).toBe("/courses/:id/:lesson");
      expect(find("/library/course-:id")?.destination, unit).toBe("/courses/:id");
      expect(find("/library/self-directed-:number")?.destination, unit).toBe("/learning/self-directed/index.html?course=:number");
      expect(find("/resources")?.destination, unit).toBe("/library");
      expect(find("/learn/readings/reading-068")?.destination, unit).toBe("/learn/readings");
      const index = (source: string) => rules.findIndex(rule => rule.source === source);
      expect(index("/resources/ja-plain-language")).toBeLessThan(index("/resources/:path*"));
    }
    // /library and /library/areas/<home> stay this application's own pages.
    expect(zoneRedirects().some(rule => rule.source === "/library" || rule.source.startsWith("/library/areas"))).toBe(false);
  });
});

describe("site menus", () => {
  for (const unit of ["dhs", "dsd"] as const) it(`are named plainly on ${unit}`, () => {
    const header = renderToStaticMarkup(createElement(SiteHeader, unit === "dsd" ? { short: "One DSD", name: "One DSD People, Access and Culture" } : {}));
    expect(header).toContain('aria-label="Main menu"');
    expect(header).not.toContain('aria-label="Program"');
    const footer = renderToStaticMarkup(createElement(SiteFooter, { unit, name: "x", description: "y" }));
    expect(footer).toContain('aria-label="Help and information"');
    expect(footer).not.toMatch(/aria-label="[^"]*program/i);
  });
});
