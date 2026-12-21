import { momentFor, type InTheMoment } from "./in-the-moment";
import type { UnitId } from "@/lib/unit";

const sharedNotice: InTheMoment = {
  situation: "Two DHS programs are revising a notice they both send. Just before approval, a newer colleague asks what happens when someone calls the number on the letter. One program answers the phone, but the other may need to act. The mailing is nearly ready.",
  question: "You lead the meeting. How do you respond?",
  responses: [
    { id: "send", text: "Keep the mailing on schedule. Ask staff to flag calls that go astray.", fit: "risky", feedback: "You meet the deadline, but the first person who needs help has to find the gap for you.", staff: "Neither program has agreed who takes the next step.", service: "A caller may have to explain the same issue twice." },
    { id: "trace", text: "Thank your colleague. Ask one person from each program to walk through a fictional call before approving the contact instructions.", fit: "strong", feedback: "Following the call shows who can answer, who can act, and what happens between the two.", staff: "Both programs can agree who will follow up.", service: "The caller can hear what happens next and who will get back to them." },
    { id: "rewrite", text: "Ask the writer to clarify the contact paragraph and circulate it again.", fit: "partial", feedback: "Clear wording helps. The writer still needs both programs to confirm that the instructions work.", staff: "Responsibility for the handoff is still open.", service: "A caller could follow a clear instruction and still reach a dead end." },
  ],
  reflection: "What makes it easier for a colleague to raise a concern just before a deadline?",
  tryThisWeek: "Before I sign off on shared instructions, I’ll ask the people who receive the calls to try them.",
};

export function discussionKitMoment(slug: string, unit: UnitId) {
  return slug === "authoritarian" && unit === "dhs" ? sharedNotice : momentFor(slug, unit);
}

export const nextMeeting = {
  dsd: {
    title: "Waiver review",
    practice: "Before changing the review schedule, walk through a fictional waiver request with the colleague who arranges interpreters. Check when someone would receive the notice and have a chance to ask a question.",
    evidence: "Could someone using an interpreter get an answer in time to respond? Separate what the walkthrough showed from what a person or partner actually told you. What is still unknown?",
  },
  dhs: {
    title: "Shared notice",
    practice: "Invite someone from each program to follow the number on the draft notice using a fictional question. Agree who will answer, who can act, and what the caller will hear next.",
    evidence: "Did the question reach someone who could act? Where did the caller have to repeat it? Say whether you learned this from the practice call or from feedback about the notice.",
  },
};
