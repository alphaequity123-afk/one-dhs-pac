import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { render } from "../lib/essentials/render";
import { paths } from "../lib/essentials/content";
import briefs from "../data/blocks/ref-community-briefs.json";

const communities = briefs.items.map(c => ({ id: c.id.replace(/^community-/, ""), title: c.title }));
const html = render("communities", { communities, available: true });
const photo = "/essentials/community-print-studio.png";

it("uses the print studio only at the Communities opening and retains the film and transcript", () => {
  const opening = html.slice(html.indexOf('id="welcome"'), html.indexOf('id="directory"'));
  expect(opening).toContain(photo);
  expect(html.match(/<(?:video|img)\b[^>]*community-print-studio\.png[^>]*>/g)).toHaveLength(1);
  expect(opening).not.toMatch(/\/essentials\/community(?:-\d+)?\.avif/);
  expect(opening).toContain("/brief-video/What-Happens-Next.mp4");
  expect(opening).toContain("Read transcript");
  expect(render("home")).not.toContain(photo);
  const file = readFileSync("public" + photo);
  expect(file.toString("ascii", 1, 4)).toBe("PNG");
  expect([file.readUInt32BE(16),file.readUInt32BE(20)]).toEqual([1672,941]);
});

it("keeps the Data tab, community welcome, and all 32 searchable briefs", () => {
  const nav = html.split('<nav aria-label="Main navigation">')[1].split("</nav>")[0];
  expect(nav).toContain('href="/work/equity-data">Data</a>');
  expect(nav).toContain('href="' + paths.communities + '#welcome"');
  const directory = html.split('id="directory"')[1].split("</section>")[0];
  const [featured, other] = directory.split('id="more-briefs"');
  expect(featured.match(/<li data-key=/g)).toHaveLength(12);
  expect(other.match(/<li data-key=/g)).toHaveLength(20);
  expect(directory).toContain('role="status" id="matches"');
  for (const c of communities) expect(directory).toContain("/minnesota-communities/" + c.id);
});
