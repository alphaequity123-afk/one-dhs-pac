import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ResistanceText } from "../components/resistance-practice";
import { situationsFor, practicePlan } from "../lib/culture-navigation";
import { render as dsdLearn } from "../lib/essentials/render";
import { render as dhsLearn } from "../lib/essentials/dhs/render";

describe.each(["dsd", "dhs"] as const)("Resistance to equity work in %s", unit => {
  const paths = situationsFor(unit).filter(s => s.equityPath);
  it("opens both perspectives from the right Learn hub and keeps the other unit’s cases out", () => {
    const hub = (unit === "dsd" ? dsdLearn : dhsLearn)("learn");
    expect(hub).toContain('href="/culture-navigator#resistance-to-equity-work"');
    expect(hub).toContain("cultural and intercultural education");
    expect(paths.map(s => s.id)).toEqual([`resistance-${unit}-staff`, `resistance-${unit}-leadership`]);
    expect(paths.map(s => s.equityPath)).toEqual(["staff", "leadership"]);
    expect(paths[0].moments[0].question).not.toBe(paths[1].moments[0].question);
    for (const s of paths) {
      expect(s[unit]).toMatch(unit === "dsd" ? /keyboard/i : /notice/i);
      const related = unit === "dsd" ? "/culture-navigator#culture-start" : "/learn/leadership/development/observe-before-interpreting#work-tool";
      expect(s.resources.some(r => r.href === related)).toBe(true);
    }
  });

  it("makes each reading and every outcome available in the initial HTML without requiring input", () => {
    for (const s of paths) {
      const html = renderToStaticMarkup(<ResistanceText situation={s} unit={unit} />);
      expect(html).toContain("<summary>");
      expect(html).not.toMatch(/Kind of reasoning|Think it through|What happens in this version/);
      expect(html).not.toMatch(/<(form|input|textarea|script|audio|button)\b/);
      const copy = html.replaceAll("&#x27;", "'").replaceAll("&quot;", '"').replaceAll("&amp;", "&");
      for (const text of [s[unit], s.variation, s.reflect!, ...Object.values(s.role),
        ...s.interpret!.options.flatMap(o => [o.text, o.coaching]),
        ...s.moments.flatMap(m => [m.observation, m.question, ...m.options.flatMap(o => [o.text, o.coaching, o.outcome])]),
      ]) expect(copy, s.id).toContain(text);
    }
  });

  it("includes the take-away and only selected outcomes in the local plan", () => {
    for (const situation of paths) {
      const plan = practicePlan({ situation, layer: "supervisors", path: [0, -1], interpret: 1, reflection: "Private note", nextStep: "Test the process", origin: "https://example.test" });
      expect(plan).toContain(situation.reflect!);
      expect(plan).toContain("Private note");
      expect(plan).not.toMatch(/Kind of reasoning|My choice:|Your score/);
      expect(plan).toContain(situation.moments[0].options[0].outcome);
      expect(plan).not.toContain(situation.moments[0].options[1].outcome);
      expect(plan).not.toContain(situation.moments[1].question);
    }
  });
});
