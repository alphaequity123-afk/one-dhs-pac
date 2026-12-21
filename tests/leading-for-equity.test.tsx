import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import LeadingForEquity from "@/app/learn/leadership/leading-for-equity/page";
import LeadershipHome from "@/app/learn/leadership/page";
import { hubs } from "@/lib/essentials/content";
import { moduleById } from "@/lib/leadership/development/modules";
import { IN_THE_MOMENT } from "@/lib/leadership/in-the-moment";
import {
  LEADING_FOR_EQUITY_HREF,
  LEADING_FOR_EQUITY_MORE,
  LEADING_FOR_EQUITY_PRIVACY,
  LEADING_FOR_EQUITY_SECTIONS,
} from "@/lib/leadership/leading-for-equity";
import { getStyle } from "@/lib/leadership/styles";
import { carriesOwnerName } from "@/lib/owner-name";
import { siteMapGroups } from "@/lib/site-map";

const html = renderToStaticMarkup(createElement(LeadingForEquity));
const hrefs = [...html.matchAll(/href="([^"]*)"/g)].map(m => m[1].replace(/&amp;/g, "&"));

/** True when the app directory has a page for this path, matching [param] folders for dynamic segments. */
function routeExists(path: string, dir = "app"): boolean {
  const [segment, ...rest] = path.split("/").filter(Boolean);
  if (segment === undefined) return existsSync(join(dir, "page.tsx"));
  if (existsSync(join(dir, segment)) && routeExists(rest.join("/"), join(dir, segment))) return true;
  return readdirSync(dir, { withFileTypes: true })
    .some(entry => entry.isDirectory() && /^\[[^.\]]+\]$/.test(entry.name) && routeExists(rest.join("/"), join(dir, entry.name)));
}

/** Dynamic segments must name real content: a leadership style or a development module. */
function contentExists(path: string) {
  const style = path.match(/^\/learn\/leadership\/styles\/([^/]+)$/);
  if (style) return Boolean(getStyle(style[1]));
  const module = path.match(/^\/learn\/leadership\/development\/([^/]+)$/);
  if (module) return Boolean(moduleById(module[1])) || existsSync(join("app/learn/leadership/development", module[1], "page.tsx"));
  return true;
}

describe("Leading for equity page", () => {
  it("renders its title, its welcome and every section", () => {
    expect(html).toContain("<h1>Leading for equity</h1>");
    expect(html).toContain("If it fits, it’s for you");
    expect(html).toMatch(/with or without the title/);
    expect(html).toMatch(/Nothing here is locked/);
    for (const section of LEADING_FOR_EQUITY_SECTIONS) {
      expect(html).toContain(`id="${section.id}"`);
      expect(html).toContain(section.title);
      expect(section.links.length).toBeGreaterThanOrEqual(2);
      expect(section.links.length).toBeLessThanOrEqual(4);
    }
    expect(LEADING_FOR_EQUITY_SECTIONS.map(s => s.title)).toEqual(expect.arrayContaining([
      "When people push back", "When the data is uncomfortable", "Your own blind spots", "When you got it wrong", "Leading leaders and setting direction",
    ]));
  });

  it("says plainly, near the top, what is and is not kept", () => {
    expect(LEADING_FOR_EQUITY_PRIVACY).toMatch(/^There’s no sign-in, and nothing here tracks who you are or reports to anyone\./);
    expect(LEADING_FOR_EQUITY_PRIVACY).toMatch(/doesn’t keep the choices you make in an exercise/);
    expect(LEADING_FOR_EQUITY_PRIVACY).toMatch(/never who opened it/);
    expect(html).toContain(LEADING_FOR_EQUITY_PRIVACY);
    expect(html.indexOf(LEADING_FOR_EQUITY_PRIVACY)).toBeLessThan(html.indexOf('id="push-back"'));
  });

  it("describes the Venn diagram in words", () => {
    expect(html).toMatch(/<svg[^>]*role="img"[^>]*aria-labelledby="lfe-venn-caption"/);
    expect(html).toMatch(/<figcaption id="lfe-venn-caption">[^<]*nothing is locked/);
  });

  it("links only to internal pages that exist", () => {
    expect(hrefs.length).toBeGreaterThan(20);
    for (const href of hrefs) {
      expect(href, href).toMatch(/^[/#]/);
      if (href.startsWith("#")) { expect(html, href).toContain(`id="${href.slice(1)}"`); continue; }
      const path = href.split(/[?#]/)[0];
      expect(routeExists(path), href).toBe(true);
      expect(contentExists(path), href).toBe(true);
    }
  });

  it("points situations at the In the moment section, which each linked style has", () => {
    expect(readFileSync("components/in-the-moment.tsx", "utf8")).toContain('id="moment"');
    expect(readFileSync("app/learn/leadership/styles/[slug]/page.tsx", "utf8")).toContain("<InTheMoment");
    const moments = hrefs.filter(h => h.includes("#moment"));
    expect(moments.length).toBeGreaterThanOrEqual(5);
    for (const href of moments) expect(IN_THE_MOMENT[href.match(/styles\/([^#]+)#/)![1]], href).toBeDefined();
    expect(readFileSync("components/style-finder.tsx", "utf8")).toContain('id="find-a-style"');
    expect(LEADING_FOR_EQUITY_MORE.map(m => m.href)).toContain("/learn/leadership?full=1#find-a-style");
  });

  it("invites rather than requires, and never names the program owner", () => {
    const text = html.replace(/<[^>]+>/g, " ");
    expect(text).not.toMatch(/\b(required|mandatory|must|compliance)\b/i);
    expect(text).toMatch(/invitations, not assignments or assessments/);
    expect(carriesOwnerName(html)).toBe(false);
    for (const file of ["lib/leadership/leading-for-equity.ts", "app/learn/leadership/leading-for-equity/page.tsx"]) {
      expect(carriesOwnerName(readFileSync(file, "utf8")), file).toBe(false);
    }
  });
});

describe("reaching Leading for equity", () => {
  it("is the Leadership hub's first card, and leadership styles stay reachable", () => {
    expect(hubs.leadership.cards[0][2]).toBe(LEADING_FOR_EQUITY_HREF);
    expect(hubs.leadership.action[1]).toBe("/learn/leadership?full=1#find-a-style");
  });

  it("is invited near the top of the Leadership page", () => {
    const page = renderToStaticMarkup(createElement(LeadershipHome));
    const invite = page.indexOf(`href="${LEADING_FOR_EQUITY_HREF}"`);
    expect(invite).toBeGreaterThan(-1);
    expect(invite).toBeLessThan(page.indexOf("Understanding into Action"));
    expect(page).toContain('id="find-a-style"');
  });

  it("is listed in both site maps", () => {
    for (const unit of ["dsd", "dhs"] as const) {
      expect(siteMapGroups(unit).flatMap(g => g.links).map(([, href]) => href)).toContain(LEADING_FOR_EQUITY_HREF);
    }
  });
});
