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

  it("keeps the cover label large, bold and beside its green bar on both programs", () => {
    const label = css.match(/#main :is\(\.program-title, \.inside-copy\) h1 \{([^}]*)\}/)?.[1] ?? "";
    expect(Number(label.match(/font-size: clamp\((\d+)px/)?.[1])).toBeGreaterThanOrEqual(17);
    expect(Number(label.match(/font-weight: (\d+)/)?.[1])).toBeGreaterThanOrEqual(800);
    expect(label).toContain("color: var(--sl-navy)");
    // The bar belongs to the label itself, not to one program or to the unit name above it.
    expect(css).toMatch(/#main \.program-title h1::before \{\s*content: ""/);
    expect(css).toMatch(/#main \.program-title \.program-unit::before \{\s*display: none/);
    expect(css).not.toContain('body[data-program="dsd"] #main .program-title h1::before');
  });

  it("leaves room around the text inside every panel", () => {
    expect(css).toMatch(/#main \.pac-band--text-only \{\s*padding: 28px/);
    expect(css).toMatch(/#main \.style-page \{\s*padding: 28px/);
    expect(css).toMatch(/#main \.intro \.primary \+ p \{\s*margin-top: 16px/);
  });
});
