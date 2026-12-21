import { describe, expect, it } from "vitest";
import { SITUATIONS, practicePlan, reachedContext, situationsFor } from "../lib/culture-navigation";
import { practicePlace, resumePractice } from "../lib/culture-navigation/place";

describe.each(["dsd", "dhs"] as const)("Culture Navigator places in %s", unit => {
  const available = situationsFor(unit);

  it("returns to each reading, question, change and reflection in the right application", () => {
    for (const s of SITUATIONS) {
      const count = s.moments.length;
      const sequence = [
        practicePlace(s, "interpret", 0),
        ...s.moments.map((_, i) => practicePlace(s, "moment", i)),
        practicePlace(s, "variation", count),
        practicePlace(s, "reflect", count),
      ];
      sequence.forEach((place, step) => {
        expect(place?.detail).toContain(s.title);
        expect(place!.detail.length).toBeLessThan(115);
        expect(place!.position).toEqual([expect.any(Number), step]);
        const from = resumePractice(unit, place!.position);
        if (!available.includes(s)) {
          expect(from).toBeNull();
          return;
        }
        expect(from?.situation).toBe(s);
        expect(from?.readingDone).toBe(step > 0);
        expect(from?.path).toEqual(Array(Math.min(count, Math.max(0, step - 1))).fill(-1));
        expect(from?.varied).toBe(step === count + 2);
      });
      expect(resumePractice(unit, [sequence[0]!.position[0], count + 3])).toBeNull();
    }
  });

  it("declines generated examples, copies with a matching ID, setup and invalid places", () => {
    const s = available[0];
    expect(practicePlace({ ...s, generated: true, title: "Private example" }, "moment", 0)).toBeNull();
    expect(practicePlace({ ...s }, "moment", 0)).toBeNull();
    expect(practicePlace(s, "prepare", 0)).toBeNull();
    for (const position of [[], [1], [1, 0, 2], [1, -1], [1.2, 0], [1, 1.5], [1, NaN], [0, 1], [99, 1]]) {
      expect(resumePractice(unit, position)).toBeNull();
    }
  });

  it("omits unremembered roles and answers from Ask and plans and includes only new responses", () => {
    const s = available[0];
    const from = resumePractice(unit, practicePlace(s, "moment", 1)!.position)!;
    const ask = reachedContext(s, null, s[unit], from.path, from.path.length);
    const plan = practicePlan({ situation: s, unit, layer: null, path: [...from.path, 0], reflection: "", nextStep: "", origin: "" });
    expect(ask).toContain(s.moments[1].observation);
    expect(ask).not.toContain(s.moments[2].observation);
    for (const text of [ask, plan]) {
      expect(text).not.toMatch(/I’m considering this as|I considered this as|I chose/);
      for (const option of [...s.interpret!.options, ...s.moments[0].options]) {
        expect(text).not.toContain(option.text);
        expect(text).not.toContain(option.coaching);
      }
    }
    expect(plan).toContain(s.moments[1].options[0].outcome);
    expect(plan).not.toContain(s.moments[1].options[1].outcome);
  });
});
