import { expect, it } from "vitest";
import { coachingScope, keepStatedScope } from "../lib/ask/coaching-scope";

it.each([
  "Our outreach process was approved yesterday.",
  "The decision has already been finalized.",
])("keeps a completed decision distinct from implementation: %s", q => {
  const scope = coachingScope(q);
  expect(scope.approved).toBe(true);
  const observed = "Not unless the underlying decision is still open. Approval of the outreach process does not by itself establish whether Friday’s session can influence the decision. The invitation can still change.\n\n**Focused question:** Was only the outreach process approved yesterday, or was the underlying program decision also finalized?";
  const adjusted = keepStatedScope(observed,scope);
  expect(adjusted).not.toMatch(/underlying|does not by itself establish|Focused question/);
  expect(adjusted).toContain("The invitation can still change.");
});
it.each([
  "Our outreach process will be approved next week.",
  "Our outreach process was approved yesterday, then the approval was rescinded.",
  "The proposal was conditionally approved, subject to final approval.",
  "The director approved only the invitation wording. The rollout date and outreach process will be decided after Friday.",
  "A community partner approved their own participation. The DHS sponsor has not scheduled an approval.",
  "The director reviewed the analysis. The team approved Friday's agenda.",
])("respects an unsettled or reopened decision: %s", q => {
  expect(coachingScope(q).approved).toBe(false);
});
it("keeps a specific, confirmed analysis assignment and conditional offers intact", () => {
  const advisor = "I am the equity consultant advising the director.";
  const scope = coachingScope(advisor);
  expect(scope.advisory).toBe(true);
  const conditional = "You can coordinate the required analysis if the director confirms your assignment.";
  expect(keepStatedScope(conditional,scope)).toBe(conditional);
  const warning = "Do not accept the analysis work until you know your assignment.";
  expect(keepStatedScope(warning,scope)).toBe(warning);
  const assigned = coachingScope(advisor+" The director assigned me to lead the formal analysis.");
  expect(assigned.advisory).toBe(false);
  const sentence = "You can coordinate the required analysis.";
  expect(keepStatedScope(sentence,assigned)).toBe(sentence);
});

it("checks an unassigned equity-analysis role in a colon-led introduction", () => {
  const output = keepStatedScope("Respond by accepting the equity-analysis role without accepting unsupported operational or approval authority:\n\n> I can advise the manager.",coachingScope("I am an equity consultant advising the director."));
  expect(output).toContain("who has been assigned to complete the formal analysis");
  expect(output).toContain("> I can advise the manager.");
});
