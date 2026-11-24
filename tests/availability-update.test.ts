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
  "Would an update from me by 4 p.m. work?",
  "Promise only what you control: checking availability and providing an update at a time you can reliably meet.",
  "I can send you a staffing update by **[time]**, even if the call remains unconfirmed.",
  "Would an update from our team at noon work for you?",
  "I’ll give them an update within an hour.",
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
  "Would a call from me by 4 p.m. work? I’ll check and let you know.",
  "I’ll give you an update if the person scheduled at 4 p.m. confirms.",
  "We are waiting for an update from the scheduler by 4 p.m. We’ll let you know once we hear.",
  "Check whether we can confirm availability at 4 p.m. before promising a callback.",
  "I can provide an update on which staff are available at 4 p.m.",
  "Would an update from me about a call at 4 p.m. work?",
])("adds a staff-controlled update even when a call time is mentioned: %s", answer => {
  const completed = completeAvailabilityUpdate(answer);
  expect(completed).toContain(answer);
  expect(completed).toContain("Would it work if I update you by 4 p.m., even if I’m still checking who can call?");
  expect(completeAvailabilityUpdate(completed)).toBe(completed);
});

it.each([
  "Would an update by 4 p.m. work, even if I still can’t confirm the call?",
  "Could we agree on 3 p.m. for your update?",
  "How about noon for an update?",
  "Would 3:30 work for a status update?",
  "Would an update be useful around noon?",
  "I can send you the requested update by noon.",
  "By 4 p.m., I’ll update you even without confirmation.",
  "The scheduler will send me an update at 3 p.m., but I will let you know by 4 p.m.",
])("recognizes a staff update with the time on either side: %s", answer => {
  expect(completeAvailabilityUpdate(answer)).toBe(answer);
});

it.each([
  "Could we agree on 3 p.m. for the call? I’ll send an update once it’s confirmed.",
  "The shift starts at noon. I’ll send an update when we know.",
  "Would an update about the 4 p.m. callback work?",
  "Would a 4 p.m. call with an update work?",
  "I’ll check coverage by 4 p.m. and send an update when I hear.",
  "Can you send me a status update by noon?",
  "I’ll ask Anna for an update by noon and let you know when I hear.",
  "Ask Jordan to provide an update by 4 p.m.",
  "I’ll receive a status update by 4 p.m. and forward it when possible.",
  "The caller will update you by 4 p.m.",
  "I cannot promise an update by noon yet.",
  "I’ll update the staffing roster at 4 p.m., then call once I know.",
  "The callback was requested for 4 p.m. I’ll send you an update when I hear.",
  "The scheduler’s status update at noon may help determine coverage.",
  "I’ll provide an update about the [callback time] after checking coverage.",
])("keeps a time for a different event or person separate: %s", answer => {
  const completed = completeAvailabilityUpdate(answer);
  expect(completed).not.toBe(answer);
  expect(completeAvailabilityUpdate(completed)).toBe(completed);
});
