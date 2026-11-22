import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import LeadershipReading, { generateStaticParams } from "../app/learn/leadership/read/[id]/page";
import { leadershipResourceHref } from "@/lib/agency/leadership-resource-links";
import { areaSlug } from "@/lib/leadership/areas";
import { blockText, competencies, getLeadershipPage, leadershipPages, pageHref } from "@/lib/leadership/program";
import { dsdLeadershipReading } from "@/lib/dsd-practice/leadership-readings";

async function render(id: string) {
  return renderToStaticMarkup(await LeadershipReading({ params: Promise.resolve({ id }) }));
}

describe("leadership reading routes", () => {
  it("serves every source bookmark and resolves every internal destination", async () => {
    const destinations = generateStaticParams().map(p => p.id);
    expect(new Set(destinations).size).toEqual(129);
    for (const page of leadershipPages) {
      const html = await render(page.id);
      expect(html.match(/<h1[\s>]/g), page.id).toHaveLength(1);
      for (const span of page.blocks.flatMap(b => b.spans)) {
        if (span.href?.startsWith("#")) {
          const id = span.href.slice(1);
          expect(destinations).toContain(id);
          expect(html, `${page.id} to ${id}`).toContain(`href="${pageHref(id)}"`);
        }
        if (span.href?.startsWith("https://")) {
          expect(html, page.id).toContain(`href="${span.href}"`);
        }
      }
    }
    await expect(render("unknown-reading")).rejects.toThrow("404");
  });

  it("renders the applicable teaching without duplicate originals and retains the practice connections", async () => {
    expect(competencies.map(c => c.articleIds.length)).toEqual([16, 14, 6, 2, 8, 5]);
    for (const competency of competencies) {
      for (const id of competency.articleIds) {
        const page = getLeadershipPage(id)!;
        expect(page.competencyId).toEqual(competency.id);
        const html = await render(id);
        const teaching = page.blocks.filter(b => b.style === "Normal");
        expect(teaching.length).toBeGreaterThanOrEqual(9);
        const revised = dsdLeadershipReading(id);
        if (revised) {
          expect(html).toContain(renderToStaticMarkup(revised.opening));
          expect(html).not.toContain(renderToStaticMarkup(blockText(teaching[0])));
        } else for (const block of teaching) expect(html).toContain(renderToStaticMarkup(blockText(block)));
        expect(html).toContain(`href="/learn/leadership/areas#${areaSlug(competency.id)}"`);
        expect(html).toContain(`href="/learn/leadership/practice/${areaSlug(competency.id)}"`);
        for (const title of page.related!.resources) {
          const href = leadershipResourceHref(title);
          expect(href, title).toBeTruthy();
          expect(html, title).toContain(`href="${href!.replaceAll("&", "&amp;")}"`);
        }
      }
    }
  });

  it("renders all 211 directory resources as real links with readable names", async () => {
    const visited = new Set<string>();
    for (const page of leadershipPages.filter(p => p.type === "directory")) {
      const html = await render(page.id);
      for (const entry of page.blocks.filter(b => b.style === "Directoryitem")) {
        const text = blockText(entry);
        const href = leadershipResourceHref(text);
        expect(href, text).toMatch(/^\/r\//);
        expect(html).toContain(`href="${href}"`);
        expect(html).not.toContain(renderToStaticMarkup(text));
        visited.add(href!);
      }
    }
    expect(visited.size).toEqual(211);
  });
});
