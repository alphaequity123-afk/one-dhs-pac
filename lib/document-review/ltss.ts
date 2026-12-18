import data from "./county-data.json";
import type { Evidence } from "./review";

export const places = data.places.map(({ fips, name }) => ({ fips, name }));
export const groups = data.groups;
export const measures = { services: "Home and community-based service use", population: "Resident population share", comparison: "Compare service and population shares", income: "Waiver participants with earned income" };
export type Measure = keyof typeof measures;

export function ltssEvidence(fips: string, groupId: string, measure: Measure): Evidence | undefined {
  const place = data.places.find(p => p.fips === fips);
  const group = groups.find(g => g.id === groupId);
  if (!place || !group || !Object.hasOwn(measures, measure)) return;
  const fig = place.groups[group.id as keyof typeof place.groups];
  const pct = (v: number) => (v * 100).toFixed(1) + "%";
  const meta = data.measures[measure === "income" ? "earned-income" : measure];
  const ids = measure === "comparison" ? ["dhs-program", "dhs-population"] : [measure === "income" ? "dhs-performance" : measure === "services" ? "dhs-program" : "dhs-population"];
  let result = "There’s no reported figure for this selection.";
  if (measure === "services") {
    if (fig.services.suppressed) result = "Count suppressed.";
    else if (fig.services.count != null && fig.services.countyCount != null) result = fig.services.count.toLocaleString("en-US") + " people in this group out of " + fig.services.countyCount.toLocaleString("en-US") + " people receiving home and community-based services.";
  } else if (measure === "population" && fig.population.share2022 != null) {
    result = pct(fig.population.share2022) + " of residents.";
  } else if (measure === "income") {
    if (fig.earnedIncome.suppressed) result = "Result suppressed.";
    else if (fig.earnedIncome.percent != null) result = pct(fig.earnedIncome.percent) + " of waiver participants in this group had earned income.";
  } else if (measure === "comparison") {
    if (group.id === "all") result = "Choose a specific group to compare its share of service recipients with its share of residents.";
    else if (fig.comparison.groupCountSuppressed || !fig.comparison.enoughPeople) result = "There isn’t enough published information to compare these shares.";
    else if (fig.comparison.ratio != null && fig.services.share != null && fig.population.share2022 != null) result = pct(fig.services.share) + " of home and community-based service recipients in January 2023 and " + pct(fig.population.share2022) + " of residents in July 2022. The ratio of those shares is " + fig.comparison.ratio.toFixed(2) + ".";
  }
  const sources = data.sources.filter(s => ids.includes(s.id)).map(s => s.title + " — " + s.url + " (" + s.date + ")");
  return { title: "DHS public data — " + place.name + " — " + group.label + " — " + measures[measure],
    text: [meta.label + " (" + meta.date + ")", place.name + " · " + group.label, result,
      data.definitions.county, "Service use alone cannot establish eligibility, unmet need or the effects of a proposal.", ...sources].join("\n") };
}
