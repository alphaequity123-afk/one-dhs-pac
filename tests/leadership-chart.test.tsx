import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { LeadershipChart } from "@/components/leadership-chart";
import { styleHref } from "@/lib/leadership/styles";
import { EQUITY_ZONES } from "@/lib/leadership/styles/equity";

it("keeps the original four bands and links directly to every course without chapter counts or timing", () => {
  const html = renderToStaticMarkup(createElement(LeadershipChart));
  expect(html).toContain('id="style-courses"');
  expect(html).toContain('class="equity-scale"');
  expect(html).toContain('data-palette="2"');
  expect(Array.from(html.matchAll(/id="effects-([^"]+)"/g), m => m[1])).toEqual(["against","mixed","foundation","advances"]);
  const styles = EQUITY_ZONES.flatMap(zone => zone.styles);
  expect(new Set(styles).size).toBe(16);
  expect(Array.from(html.matchAll(/href="([^"]+)"/g), m => m[1])).toEqual(styles.map(styleHref));
  for (const slug of styles) expect(html).toContain('id="compare-' + slug + '"');
  expect(html).not.toMatch(/<table|chapters?|\bmin(utes?)?\b/i);
});
