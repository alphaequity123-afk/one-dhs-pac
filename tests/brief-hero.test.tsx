import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { existsSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { BriefHero } from "@/components/brief-hero";
import briefs from "@/data/blocks/ref-community-briefs.json";
import photos from "@/data/brief-photos.json";

it("keeps the 32 brief photographs independent of the course player", () => {
  const slugs = briefs.items.map(({ id }) => id.replace(/^community-/, ""));
  expect(slugs).toHaveLength(32);
  expect(Object.keys(photos).sort()).toEqual(slugs.sort());
  const covers = new Set<string>();
  for (const { id, title } of briefs.items) {
    const html = renderToStaticMarkup(createElement(BriefHero, { slug: id, title }));
    const img = html.match(/<img [^>]+>/g) ?? [];
    expect(img).toHaveLength(1);
    expect(img[0]).toMatch(/alt="[^"]+"/);
    const slug = id.replace(/^community-/, "");
    const base = slug === "latino" ? "/images/briefs/latino-walk" : slug === "rural" ? "/images/briefs/rural-couple" : slug === "african-american" ? "/images/briefs/porch" : "/equity-toolkit-player/people/" + slug;
    const sizes = slug === "african-american" ? ["-960", "-1920", "-3840"] : ["-sm", "-md", ""];
    for (const suffix of sizes) {
      const asset = base + suffix + ".webp";
      expect(img[0]).toContain(asset);
      expect(existsSync(new URL("../public" + asset, import.meta.url)), asset).toBe(true);
    }
    covers.add(base);
  }
  expect(covers.size).toBe(32);
});

it("puts the photo and brief title ahead of both the spoken welcome and the e-learning", () => {
  const page = readFileSync(new URL("../app/r/[slug]/page.tsx", import.meta.url), "utf8");
  expect(page).toMatch(/<BriefHero\s[^>]*\/>\s*<BriefIntroduction\s[^>]*\/>\s*<CommunityLesson\s/);
});
