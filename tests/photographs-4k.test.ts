import { existsSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import sharp from "sharp";
import image4k from "../lib/image-4k-map.json";
import { insidePhotos } from "../lib/essentials/inside-photos";
import { render } from "../lib/essentials/render";

// Owner: every photograph is offered at 3840 pixels. The smaller files keep their addresses and answer with the 4K copy.
const map: Record<string, string> = image4k;
const photographs = [
  ...insidePhotos.map(photo => photo.src),
  "/essentials/community-print-studio.png",
  ...["Colleagues", "Entry", "Evidence", "Listening", "Recommendation"].map(name => `/equity-learning/${name}.webp`),
];

it.each(photographs)("has a 3840-pixel copy of %s in the same shape", async src => {
  const copy = map[src];
  expect(copy).toBeDefined();
  expect(existsSync("public" + copy)).toBe(true);
  const [small, large] = await Promise.all([sharp("public" + src).metadata(), sharp("public" + copy).metadata()]);
  expect(large.width).toBe(3840);
  expect(large.height! / large.width!).toBeCloseTo(small.height! / small.width!, 2);
});

it("lets a large screen choose the 4K copy on Inside DSD and Communities", () => {
  const mosaic = render("inside").split('class="inside-mosaic">')[1].split("</div>")[0];
  expect(mosaic.match(/ 3840w"/g)).toHaveLength(insidePhotos.length);
  // The second One DHS layout leads Communities with the team photograph instead.
  const studio = render("communities").match(/<img[^>]*community-print-studio\.png[^>]*>/)?.[0];
  if (studio) expect(studio).toContain(" 3840w");
  else expect(render("communities")).toContain(" 3840w");
});

it.each(["goal-walk", "overview", "proposal"])("lets a large screen choose the 4K copy in the toolkit %s", name => {
  expect(readFileSync(`components/equity-toolkit/${name}.tsx`, "utf8")).toContain("srcSet={resizedSet(");
});
