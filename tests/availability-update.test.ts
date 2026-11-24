import { expect, it } from "vitest";
import { completeAvailabilityUpdate, expectsAvailabilityUpdate } from "../lib/ask/availability-update";

it.each([
  "They want a call this evening. What can I promise before I know who is available?",
  "They would like an evening callback, but we haven't confirmed the call. What should I say?",
  "Someone asked for a call tonight. I'm not sure if anyone can cover it.",
  "Can we promise a call back before we check availability?",
  "The meeting is confirmed. They want an evening call, but we don’t know who is available.",
])("recognizes an individual call with unconfirmed coverage: %s", question => {
  expect(expectsAvailabilityUpdate(question)).toBe(true);
});

it.each([
  "The evening call is confirmed. Can I promise to send the agenda before I know what to include?",
  "What should I say in a report on evening callback availability?",
  "People using evening callbacks say they still wait. What could I put beside the closure rate?",
  "They want a written invitation. What can I promise before I know who is available?",
  "Who is available to answer questions at our public meeting?",
  "They confirmed the evening call. What can I promise before I know who will introduce the speaker?",
  "What can we promise before we know when the call for proposals will open?",
])("leaves other questions unchanged: %s", question => {
  expect(expectsAvailabilityUpdate(question)).toBe(false);
});

it.each([
  "I’ll check coverage and update you by [a time you can reliably meet].",
  "I will let you know by **[time]**, even if I am still checking.",
  "I’ll get back to you at 4 p.m. about evening availability.",
  "We will respond within an hour.",
  "Agree on a realistic time to update the person.",
  "Tell them when you’ll report back.",
  "Set a deadline for the availability update.",
  "",
])("preserves a dependable update already in the answer or an empty answer: %s", answer => {
  expect(completeAvailabilityUpdate(answer)).toBe(answer);
});

it.each([
  "I’ll check and let you know. Only give a specific callback time once staffing is confirmed.",
  "I’ll update you once the caller confirms.",
  "I’ll let you know if a callback at 7 p.m. is available.",
  "Ask if an evening call by [time] would work for them.",
  "We can call at a specific time only after a caller confirms.",
])("adds a staff-controlled update even when a call time is mentioned: %s", answer => {
  const completed = completeAvailabilityUpdate(answer);
  expect(completed).toContain(answer);
  expect(completed).toContain("Would it work if I update you by 4 p.m., even if I’m still checking who can call?");
  expect(completeAvailabilityUpdate(completed)).toBe(completed);
});
