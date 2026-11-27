import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const fixture=vi.hoisted(()=>({rows:new Map<string,any>()}));
vi.mock("@/lib/db", () => ({ databaseConfigured: () => true, sql: () => async (parts:TemplateStringsArray,...values:unknown[]) => {
 const text=parts.join('');
 if(text.includes('r.slug=any'))return (values[0] as string[]).flatMap(slug=>fixture.rows.has(slug)?[fixture.rows.get(slug)]:[]);
 if(text.includes('where r.slug'))return fixture.rows.has(String(values[1]))?[fixture.rows.get(String(values[1]))]:[];
 return [];
} }));
import practice from "@/lib/workplace/project-practice.json";
import { projectPracticeBody } from "@/lib/workplace/project-practice-body";
import { projectPracticeResource, projectPracticeEvidence, projectPracticeSlug, projectPracticeAskHref } from "@/lib/workplace/project-practice-evidence";
import { topics } from "@/lib/discovery/catalog";
import { retrieve } from "@/lib/ask/retrieve";
import { getPublishedResource, publishedChildren } from "@/lib/kb/resources";
import { resourceDocument } from "@/lib/downloads/resource";
import { documentToPlainText } from "@/lib/downloads/exporters/text";
import AskPage from "@/app/ask/page";
import { AskForm } from "@/components/ask-form";
import { AutoAsk } from "@/components/auto-ask";

beforeEach(()=>{fixture.rows.clear();for(const tool of practice.tools){const r=projectPracticeResource(projectPracticeSlug(tool.id))!;fixture.rows.set(r.slug,r);}});

describe("project practice: publication, discovery and Ask", () => {
  it("connects all authored tools to the same citable reading, export and topic destinations", async () => {
    for (const tool of practice.tools) {
      const slug = projectPracticeSlug(tool.id);
      const resource = await getPublishedResource(slug);
      expect(resource).toBeTruthy();
      expect(resource!.body).toBe(projectPracticeBody(tool));
      expect(await publishedChildren(resource!.id)).toEqual([]);
      const exported = documentToPlainText(resourceDocument(resource!, [], null, `https://example.org/r/${slug}`));
      for (const source of tool.sources) {
        expect(source.url).toMatch(/^https:\/\//);
        expect(exported).toContain(source.url);
        expect(exported).toContain(source.title);
      }
      for (const topicId of tool.topic_ids) {
        const topic = topics.find(item => item.id === topicId);
        expect(topic).toBeTruthy();
        expect(topic!.sources.some(source => source.slug === slug && source.href === `/one-dsd/workplace/project-practice#${tool.id}`)).toBe(true);
      }
    }
  });
  it("retrieves named tools from current catalog records without embedding calls and preserves evidence limits", async () => {
    for (const tool of practice.tools) {
      const result = await retrieve(`Help me use ${tool.title} in a fictional situation.`);
      expect(result.usedEmbedding).toBe(false);
      expect(result.passages).toHaveLength(1);
      expect(result.passages[0].content).toBe(projectPracticeResource(result.passages[0].slug)!.body);
      for (const limit of tool.limits) expect(result.passages[0].content).toContain(limit);
    }
    expect(projectPracticeEvidence("How do I make a spreadsheet pivot table?")).toEqual([]);
    expect(projectPracticeResource("not-a-tool")).toBeUndefined();
  });
  it("opens fictional editable Ask drafts rather than the auto-submit q path", async () => {
    const tool = practice.tools[0];
    const link = new URL(projectPracticeAskHref(tool, tool.ask_prompts[0]), "https://example.org");
    expect(link.searchParams.has("q")).toBe(false);
    expect(link.searchParams.get("draft")).toContain(tool.title);
    expect(link.searchParams.get("draft")).toContain(tool.scenario);
    const tree = await AskPage({ searchParams: Promise.resolve({ draft: link.searchParams.get("draft")!, q: "This must not auto-submit" }) });
    const children = tree.props.children.flat(Infinity).filter(Boolean);
    const form = children.find((child: { type?: unknown }) => child.type === AskForm);
    expect(form.props.reviewBeforeSend).toBe(true);
    expect(form.key).toBe(`draft:${form.props.initialQuestion}`);
    expect(form.props.initialQuestion).toContain(tool.title);
    expect(children.some((child: { type?: unknown }) => child.type === AutoAsk)).toBe(false);
    const second = await AskPage({ searchParams: Promise.resolve({ draft: "A different fictional question" }) });
    const secondForm = second.props.children.flat(Infinity).filter(Boolean).find((child: { type?: unknown }) => child.type === AskForm);
    expect(secondForm.key).not.toBe(form.key);
    expect(secondForm.props.initialQuestion).toBe("A different fictional question");
  });
});
