import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MENU, MORE_PLACES } from "../lib/menu";
import { navigation, paths } from "../lib/essentials/content";
import { render } from "../lib/essentials/render";

const read = (path: string) => readFileSync(path, "utf8");

describe("one main menu", () => {
  it("gives the compact pages the same nine places, names and addresses", () => {
    expect(MENU).toHaveLength(9);
    expect(navigation).toEqual(MENU.map(([key, label]) => [key, label]));
    for (const [key, , href] of MENU) expect(paths[key], key).toBe(href);
    const row = /<nav aria-label="Main navigation">.*?<\/nav>/s.exec(render("learn"))![0];
    expect([...row.matchAll(/href="([^"]+)"[^>]*>([^<]+)</g)].map(([, href, label]) => [label, href])).toEqual(MENU.map(([, label, href]) => [label, href]));
  });

  it("gives every other page the same row and the same additions", () => {
    const header = read("components/site-header.tsx");
    expect(header).toContain("MENU.map(");
    expect(header).toContain("MORE_PLACES.map(");
    expect(header).not.toMatch(/\["Home", "\/"\]/);
    for (const [label] of MORE_PLACES) expect(render("home")).toContain(`>${label}</a>`);
  });

  it("adds the row to the community stories, above the stories' own tabs", async () => {
    const { GET } = await import("@/app/learn/community-stories/route.dsd");
    const html = await (await GET()).text();
    const header = html.slice(html.indexOf("<header"), html.indexOf("</header>"));
    for (const [, label, href] of MENU) expect(header).toContain(`href="${href}"`), expect(header).toContain(`>${label}</a>`);
    for (const href of ["/ask", "/library", "#briefs"]) expect(header).toContain(`href="${href}"`);
  });

  it("calls the page for a person's own work by one name", () => {
    expect(render("work")).toContain("<h1>Your work</h1>");
    for (const file of ["components/site-footer.tsx", "app/user-guide/dsd-guide.tsx", "lib/essentials/featured.ts"]) {
      expect(read(file), file).not.toMatch(/(label|title|where|name): "Act"/);
    }
  });
});
