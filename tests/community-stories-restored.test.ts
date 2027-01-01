import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import cases from "@/components/brief-cases.json";

/**
 * Owner, 2026-12-21: the community stories (Denise and Aunt Jo and 41 more, with photographs and Kelly's read-aloud)
 * must stay on One DSD. They were on the earlier One DSD build and were missing after the go-live.
 */
describe("community stories", () => {
  it("are served whole at /learn/community-stories, with every story's photograph", async () => {
    const { GET } = await import("@/app/learn/community-stories/route");
    const html = await (await GET()).text();
    expect(html).toContain("/equity-analysis/stories.js");
    expect(html).toContain("Community stories");
    expect(readFileSync("public/equity-analysis/stories.js", "utf8")).toContain("Denise");
    expect(existsSync("public/equity-analysis/denise-jo.webp")).toBe(true);
    for (const id of Object.keys(cases)) expect(existsSync(`public/equity-analysis/people/${id}.webp`) || existsSync(`public/equity-analysis/people/${id}-md.webp`), id).toBe(true);
  });

  it("carry no Kelly narration (owner, 2026-12-21: Kelly reads only the e-learning trainings)", () => {
    const reader = readFileSync("public/equity-analysis/reader.js", "utf8");
    expect(reader).toMatch(/window\.kellyControls = \(text, label = 'Read aloud', src = ''\) => \{\s*return '';/);
    const purpose = readFileSync("public/equity-analysis/purpose.js", "utf8");
    expect(purpose).not.toContain('id="listen-case" class="flat">Listen to Kelly read the introduction</button>');
    expect(readFileSync("public/equity-analysis/listen.js", "utf8")).toMatch(/function readSection\([^)]*\)\{\n return;/);
  });

  it("open from a brief's address on One DSD", () => {
    const page = readFileSync("app/minnesota-communities/[id]/page.tsx", "utf8");
    expect(page).toContain('return ResourcePage({ params: Promise.resolve({ slug: communityResourceSlug(id) }) })');
    expect(Object.keys(cases)).toHaveLength(32);
  });
});
