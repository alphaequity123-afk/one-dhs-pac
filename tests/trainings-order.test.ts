import { describe, expect, it } from "vitest";
import { stableShuffle } from "../lib/trainings/order";
import data from "../data/trainings/built/cultural-humility.json";

describe("training options are shown in a stable shuffled order", () => {
  it("is the same every time for a key and keeps every item", () => {
    const items = ["a", "b", "c", "d"];
    expect(stableShuffle(items, "d1")).toEqual(stableShuffle(items, "d1"));
    expect([...stableShuffle(items, "d1")].sort()).toEqual(items);
  });
  it("does not leave the strong option first in most decisions", () => {
    const decisions = (data as { simulations: Array<{ decisions: Array<{ id: string; choices: Array<{ id: string; measures: { learning: string } }> }> }> }).simulations.flatMap(s => s.decisions);
    const firstIsStrong = decisions.filter(d => stableShuffle(d.choices, d.id)[0].measures.learning === "high").length;
    expect(firstIsStrong / decisions.length).toBeLessThan(0.5);
  });
});
