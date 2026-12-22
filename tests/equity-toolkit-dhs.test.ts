import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { GET } from "@/app/learn/equity-toolkit/route";

/** A file's git object id, so each copy can be compared with the file One DHS's release has. */
const blobId = (path: string) => {
  const data = readFileSync(path);
  return createHash("sha1").update(`blob ${data.length}\0`).update(data).digest("hex");
};

/**
 * One DHS keeps the Toolkit player as its release (release/one-dhs-2027 at 08c96227) has it. The One DSD course changed
 * the shared player, so One DHS is served its own copy of the files that changed; these are the release's files exactly.
 */
const RELEASE: Record<string, string> = {
  "browser/equity-toolkit-player-dhs/app.ts": "828ce41313dcc951a2483253a563ad33803d077f",
  "browser/equity-toolkit-player-dhs/types.d.ts": "26bf31818eda7d02fcb393aa7f6a5873b0597d08",
  "public/equity-toolkit-player-dhs/index.html": "fb91901a9b98524fb0fac2f0c879f14dc7b79077",
  "public/equity-toolkit-player-dhs/style.css": "b8e9ff3ffacaebb93624e6b0deadab804e353730",
  "public/equity-toolkit-player-dhs/course-data.js": "c0001c1b2382b18682aecddab6bf1204c3b4329a",
  "public/equity-toolkit-player-dhs/additions.css": "bfe881d133c25bec836d5ec553cd468a16aa0371",
  "public/equity-toolkit-player/images/l1.webp": "33a2ee5e4f952067e8a1be41551b1e10e9b291f0",
  "public/equity-toolkit-player/images/l2.webp": "5619897487a5ea330adb2a228424f3d5824d9346",
  "public/equity-toolkit-player/images/l3.webp": "70f7e7dbc398e599da0c4b389b47697748571b95",
  "public/equity-toolkit-player/images/l4.webp": "f85984776b77beced746e150ce1aac0e72155663",
  "public/equity-toolkit-player/images/l5.webp": "569906b4a30688829654b5ef60ebe3368d8cef9a",
  "public/equity-toolkit-player/images/l6.webp": "9d4fe6b7f731d353c4d64936a2c2cde3fc0365da",
  "public/equity-toolkit-player/images/l7.webp": "975211b7b59691e9f7e0042b5e55257505124ae5",
  "public/equity-toolkit-player/images/l8.webp": "fa3dac31b9b91b0ab316f3c8826eb0953099541b",
  "public/equity-toolkit-player/images/l9.webp": "46813a1fbd545d69d79bfb533e3f384824848268",
  "public/equity-toolkit-player/images/l10.webp": "259bbb72b6cbf97f1a356042934212022472e89f",
  "public/equity-toolkit-player/images/l11.webp": "94f28aeae5202ff45dd0d50a3607e844f3ea2c3c",
  "public/equity-toolkit-player/images/l12.webp": "d5c66b03161657567aaedbff8b567575e7e749b6",
  "public/equity-toolkit-player/images/l13.webp": "c97ed88e9865af4f9c888199e03aafee4cec6475",
};

/** Files the release copy loads from the shared player, unchanged since the release. */
const SHARED: Record<string, string> = {
  "public/equity-toolkit-player/briefs.js": "7eef3b2f350339372fe1dbe646951c13750cc96f",
  "public/equity-toolkit-player/readings.js": "d4cd8c27bef8c298990032b0d8f106a2a311e72f",
  "public/equity-toolkit-player/topics.js": "63ce2330081f19f93e5ccd7ceae86c21c811dd2d",
  "public/equity-toolkit-additions/introductions.js": "b8bf8f5ab81339571072c69eeaee739f7b9d469f",
};

describe("One DHS's Toolkit player", () => {
  afterEach(() => { vi.unstubAllEnvs(); });

  it("is the release's player, file by file, and the files it shares are unchanged", () => {
    for (const [path, id] of Object.entries({ ...RELEASE, ...SHARED })) expect(blobId(path), path).toBe(id);
    expect(readFileSync("public/equity-toolkit-player-dhs/sans.woff2")).toEqual(readFileSync("public/equity-toolkit-player/sans.woff2"));
  });

  it("loads every picture, recording and script it names from a file the application serves", () => {
    const app = readFileSync("browser/equity-toolkit-player-dhs/app.ts", "utf8") + readFileSync("public/equity-toolkit-player-dhs/course-data.js", "utf8");
    const named = [...new Set([...app.matchAll(/\/equity-toolkit-(?:player|additions)\/(?:images|media)\/[\w.-]+\.(?:webp|mp3)/g)].map(match => match[0]))];
    expect(named.length).toBeGreaterThan(10);
    for (const path of named) expect(existsSync(`public${path}`), path).toBe(true);
    for (const image of [...app.matchAll(/"src":\s*"([^"]+\.webp)"/g)].map(match => match[1])) expect(existsSync(`public/equity-toolkit-player/images/${image.split("/").pop()}`), image).toBe(true);
  });

  it("is what One DHS serves, and One DSD keeps the course with spoken introductions", async () => {
    vi.stubEnv("PAC_UNIT", "dhs");
    const dhs = await (await GET(new Request("https://example.test/learn/equity-toolkit?track=full"))).text();
    for (const file of ["style.css", "additions.css", "course-data.js", "app.js"]) expect(dhs).toContain(`"/equity-toolkit-player-dhs/${file}"`);
    expect(dhs).not.toContain("brief-pages.js");
    expect(dhs).toContain('"/equity-toolkit-player/briefs.js"');
    expect(dhs.indexOf('s.mode="full"')).toBeLessThan(dhs.indexOf('<script src="/equity-toolkit-player-dhs/app.js"></script>'));
    expect(dhs).toContain('<a href="/ask">Ask</a>');

    vi.stubEnv("PAC_UNIT", "dsd");
    const dsd = await (await GET(new Request("https://example.test/learn/equity-toolkit"))).text();
    expect(dsd).not.toContain("equity-toolkit-player-dhs");
    expect(dsd).toContain('"/equity-toolkit-player/brief-pages.js"');
    expect(dsd).toContain('"/equity-toolkit-player/app.js"');
  });
});
