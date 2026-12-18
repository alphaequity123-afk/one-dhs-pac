import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import WorkThroughPage, { generateMetadata } from "@/app/work-through/page";
import { useFlowStep } from "@/components/use-flow-step";
import { WORK_PACKETS } from "@/lib/consultative/work-packets";

vi.mock("@/components/use-flow-step", () => ({ useFlowStep: vi.fn() }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

async function render(example?: string | string[], position?: number[]) {
  const hook = vi.mocked(useFlowStep);
  if (position) hook.mockImplementationOnce(({ restore }) => restore(position));
  const props = { searchParams: Promise.resolve({ example }) };
  const { title } = await generateMetadata(props);
  const html = renderToStaticMarkup(await WorkThroughPage(props));
  const last = hook.mock.calls.at(-1)![0];
  expect(last.kind).toBe("guide");
  expect(last.detail.length).toBeLessThan(115);
  expect(html).toContain(`<h1>${title}</h1>`);
  return { html, title, position: last.position, detail: last.detail.toLowerCase() };
}

const examples = [
  { example: "meeting", other: "notice", topic: "planning meeting", packet: "meeting-access", practice: "/practice/disability/person-centered" },
  { example: "notice", other: "meeting", topic: "notice", packet: "plain-language-notice", practice: "/practice/plain-language" },
];

describe.each(["dsd", "dhs"])("%s guided practice", unit => {
  it.each(examples)("opens $example and offers the other example and a way to skip", async ({ example, other, topic }) => {
    vi.stubEnv("PAC_UNIT", unit);
    const { html, title, position, detail } = await render(example);
    expect(title).toContain(topic);
    expect(detail).toContain(topic);
    expect(html).toContain(`href="/work-through?example=${other}"`);
    expect(html).toContain("Skip to words I can use");
    expect(position).toEqual([0]);
  });

  it.each(examples)("restores $example without selecting an answer or revealing feedback", async ({ example, topic }) => {
    vi.stubEnv("PAC_UNIT", unit);
    const { html, position, detail } = await render(example, [1]);
    expect(position).toEqual([1]);
    expect(detail).toContain(topic);
    expect(html).toContain("<summary>");
    expect(html.match(/type="radio"/g)).toHaveLength(3);
    expect(html).not.toContain("checked=");
    expect(html).not.toContain("Try another response");
  });

  it.each(examples)("restores $example with its matching work packet and practice link", async ({ example, packet, practice, topic }) => {
    vi.stubEnv("PAC_UNIT", unit);
    const { html, position, detail } = await render(example, [2]);
    expect(position).toEqual([2]);
    expect(detail).toContain(topic);
    expect(WORK_PACKETS.some(item => item.id === packet)).toBe(true);
    expect(html).toContain(`href="/work-packets?packet=${packet}"`);
    expect(html).toContain(`href="${practice}"`);
    expect(html).not.toContain("<input");
  });

  it("opens the meeting with a link to the notice by default and for ambiguous or unknown requests", async () => {
    vi.stubEnv("PAC_UNIT", unit);
    for (const example of [undefined, "unknown", ["notice", "meeting"]]) {
      const { html, title } = await render(example);
      expect(title).toContain("planning meeting");
      expect(html).toContain('href="/work-through?example=notice"');
    }
  });
});

it("ignores out-of-range steps and extra saved values", async () => {
  for (const position of [[], [-1], [1.5], [3], [1, 2]]) {
    expect((await render("meeting", position)).position).toEqual([0]);
  }
});
