import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The Slate look is one stylesheet layered over the existing ones. It only works while it is loaded first,
// because the first cascade layer declared wins among !important rules.
describe("Slate look", () => {
  const css = readFileSync("public/slate/slate.css", "utf8");
  const slateLink = 'href="/slate/slate.css"';
  const slateImport = 'import "../public/slate/slate.css";';

  it("keeps its rules in the pacnext layer", () => {
    expect(css).toContain("@layer pacnext {");
    const outside = css.slice(0, css.indexOf("@layer pacnext {"));
    // Only fonts and the look's own variables sit outside the layer.
    expect(outside.replace(/\/\*[\s\S]*?\*\//g, "").replace(/@font-face\s*\{[^}]*\}/g, "").replace(/:root\s*\{[^}]*\}/g, "").trim()).toBe("");
  });

  it("leaves the header, menu and footer alone", () => {
    const rules = css.slice(css.indexOf("@layer pacnext {")).replace(/\/\*[\s\S]*?\*\//g, "");
    expect(rules).not.toMatch(/header\.mast|\.site-header|\.staff-header|\.pac-footer|(^|[\s,>])footer\b/m);
  });

  it("is the first stylesheet on the compact pages", () => {
    const render = readFileSync("lib/essentials/render.ts", "utf8");
    expect(render).toContain(slateLink);
    expect(render.indexOf(slateLink)).toBeLessThan(render.indexOf('href="/essentials/style.css"'));
  });

  it("is the first stylesheet import of the full pages", () => {
    const layout = readFileSync("app/layout.tsx", "utf8");
    expect(layout).toContain(slateImport);
    expect(layout.indexOf(slateImport)).toBeLessThan(layout.indexOf('import "./globals.css";'));
  });
});
