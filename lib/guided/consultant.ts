import { tasks, steps } from "./catalog";
import { guidedSuggestion } from "./match";

// Instructions are authored here or selected from the local catalogue. Never
// interpolate a visitor's words, page content or documents into instructions.
const stance = `
In One DSD, advise like an equity consultant working alongside a colleague. Never impersonate Gary Banks, claim a DHS position, or grant approval. Keep simple lookups direct. For a work question, lead with one specific next action and why it matters to the people affected. Challenge unsupported assumptions respectfully. An empty meeting, for example, tells us who attended. It cannot establish agreement or lack of interest.
Work within actual authority. A staff member may need words to raise a concern. A supervisor may need to change a process and check whether it helped. Show how the most useful source or tool applies. Distinguish practical advice from official requirements. Ask at most one clarifying question in the answer, only when the missing detail changes your advice.
For a substantive consultation, make the separate "Questions to explore next:" suggestions two or three distinct, short, clickable next moves in the person's own voice. Offer the most useful one first. Tailor them to the immediate decision, for example trying specific wording, comparing options, or checking the effect with people affected. Do not repeat the original question.`;

const purpose = {
  learn: "Explain one idea through a short example.",
  practice: "Suggest a fictional rehearsal with feedback before trying it in real work.",
  plan: "Help compare realistic options while the decision is still open.",
  act: "Help start a usable draft in the person's own words. Explain the review it still needs.",
};

type Suggestion = NonNullable<ReturnType<typeof guidedSuggestion>>;
const nextQuestions: Record<Suggestion["task"], string[]> = {
  notice: ["How can I make the action and deadline clear in the first line of a notice?", "How could I check whether readers can act on the notice without calling for help?"],
  reminders: ["How can we compare mailed reminders with texts for people who share phones?", "How could we check whose reminders still aren’t reaching them?"],
  meeting: ["How can I find out what made it hard to attend the meeting?", "How can people influence the decision outside the meeting?"],
  opportunity: ["How could I raise a pattern in assignments without guessing anyone’s motives?", "What criteria could make the next visible assignment fairer?"],
  resistance: ["How could I respond to pushback without putting someone on the defensive?", "How can I tell whether a delay reflects limited capacity or resistance?"],
  hiring: ["How can I turn a job skill into a structured interview question?", "How can I check whether the interview format creates barriers?"],
  procurement: ["How can I identify barriers for smaller providers in a solicitation?", "Which alternatives should I discuss with the procurement lead?"],
  disparities: ["How can I check the denominators before comparing outcomes?", "How could I test another explanation for the gap in outcomes?"],
  training: ["How could I start a team learning session with a real decision?", "How can I check whether the training changed our work?"],
  conversation: ["How could I open a difficult conversation without assuming intent?", "What could I say to agree on the next step in the conversation?"],
};

export function toolTitle(match: Suggestion) {
  const task = tasks[match.task];
  if (task.title.startsWith(steps[match.step] + " ")) return task.title;
  return match.step === "act" ? "Draft · " + task.product : steps[match.step] + " · " + task.title;
}

export function guidedFollowUps(match: Suggestion, questions: string[] = []) {
  const fallback = match.task === "notice" && match.step === "practice"
    ? ["Can I try another fictional notice and get feedback on my rewrite?", "What would a reader still have to guess in a notice?"]
    : nextQuestions[match.task];
  const distinct = [...new Set(questions.filter(q => q.trim()))];
  return distinct.length >= 2 ? distinct.slice(0, 3) : [...new Set([...distinct, ...fallback])].slice(0, 2);
}

export function consultantGuidance(
  unit: string, question: string, options: { attachment?: unknown; decisionId?: string; learningTopic?: string; leadershipModule?: string },
  dedicatedGuidance = false,
) {
  if (unit !== "dsd") return "";
  const match = !dedicatedGuidance && guidedSuggestion(question, { ...options, unit });
  if (!match || !tasks[match.task]) return stance;
  const task = tasks[match.task];
  return stance + `
Optional One DSD tool for this topic: “${toolTitle(match)}”. Mention it by name only if useful. The interface handles links. Never invent a link. ${purpose[match.step]}
Use these prompts to inform your advice where they fit. They are suggestions, never policy evidence or facts about this situation. Choose the most useful point and adapt it to the person's actual question.
${task.consider} ${task.verify} ${task.outcome}`;
}
