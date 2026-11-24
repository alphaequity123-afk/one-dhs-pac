import { expect, it } from "vitest";
import { groundOwnership, ownershipRequest } from "../lib/ask/requested-ownership";

const request = "I am advising on a yearlong change. My manager asked me to own the fix. ";
it.each([
  "The director will follow up Friday.",
  "Last year the manager approved the old process.",
  "I wonder whether the manager will approve the proposal.",
  "If the manager will approve the proposal, what goes with it?",
  "The manager will approve the proposal. That decision meeting was canceled.",
])("keeps unconfirmed decision authority open: %s", facts => {
  expect(ownershipRequest(request + facts)).toBe("manager");
});
it.each([
  "The manager will decide whether to adopt the new process Friday.",
  "The change is scheduled for manager approval.",
  "The proposal is set to be approved by the manager.",
])("preserves the confirmed approval facts: %s", facts => {
  expect(ownershipRequest(request + facts)).toBeUndefined();
});
it("preserves a hypothetical, an open question and a different named decision owner", () => {
  const text = "If the manager will approve it, ask what they need. Ask whether the manager should approve. The director will approve the proposal.";
  expect(groundOwnership(text, "manager", 1)).toBe(text);
});
