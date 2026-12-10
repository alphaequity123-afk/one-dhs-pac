import { expect, test } from "vitest";
import { groupLibraryCollections } from "../lib/kb/library-groups";
import purposes from "../data/discovery/dsd-collection-purposes.json";
import { knowledgeDestination, KNOWLEDGE_DESTINATIONS } from "../lib/kb/knowledge-destinations";
import { requestsRequirement, uniqueEvidence } from "../lib/ask/passage-selection";
import { askCitationHref } from "../lib/ask/citation-href";

test("each known collection has one task and new collections remain reachable", () => {
  const ids = purposes.flatMap(group => group.collections);
  expect(new Set(ids).size).toBe(ids.length);
  const input = [...ids, "new-collection"].map(id => ({id}));
  const groups = groupLibraryCollections(input, "dsd");
  expect(groups.flatMap(group => group.collections)).toHaveLength(input.length);
  expect(groups.at(-1)?.collections).toEqual([{id: "new-collection"}]);
});
test("directory questions resolve to a first-party destination, qualified topics stay in retrieval", () => {
  for (const d of KNOWLEDGE_DESTINATIONS) {
    expect(knowledgeDestination("Where can I find the " + d.names[0] + "?")?.id).toBe(d.id);
    expect(askCitationHref({slug: "site-destination-" + d.id})).toBe(d.href);
  }
  for (const q of ["Where can I find books about bias?", "How do I apply this job aid?", "Show me the recordings and compare their advice"]) expect(knowledgeDestination(q)).toBeUndefined();
});
test("duplicate passages retain the first citation and distinct source scope", () => {
  const a = {slug:"lesson-a", title:"First", kind:"lesson", parentTitle:"A", content:"Do  the work.", sourceUrl:null, collection:"courses"};
  const b = {...a, slug:"lesson-b", content:"Do the work."};
  expect(uniqueEvidence([a,b,{...b,parentTitle:"B"},{...b,kind:"dsd_policy"},{...b,sourceUrl:"https://example.org/policy"}])).toHaveLength(4);
  expect(uniqueEvidence([a,b])[0]).toBe(a);
});
test("a source-dependent requirement can use the empty-evidence response", () => {
  expect(requestsRequirement("What is the waiver eligibility deadline?")).toBe(true);
  expect(requestsRequirement("Help me reflect on a team meeting")).toBe(false);
});

import { attributedPolicySource } from "../lib/kb/attributed-source";
test("original policy attribution follows only a unique published source line", () => {
  const text = "Example: https://example.org/other\nSource: Minnesota Statutes. https://www.revisor.mn.gov/statutes/cite/245.825";
  expect(attributedPolicySource("dsd_policy", text)).toBe("https://www.revisor.mn.gov/statutes/cite/245.825");
  expect(attributedPolicySource("reading", text)).toBeNull();
  expect(attributedPolicySource("dsd_policy", text + " https://example.org/another")).toBeNull();
  expect(attributedPolicySource("dsd_policy", "Source: https://a:b@example.org")).toBeNull();
});
