/** The approved description of the framework. The direct answer and the passage Ask cites both use these words. */
export const UNDERSTANDING_INTO_ACTION_PARAGRAPHS = [
  "Understanding into Action is a framework for applying cultural understanding to everyday work. It supports listening, thoughtful decisions, adapting and following through with the people affected.",
  "Its seven principles are: notice assumptions; listen to the person; include perspectives; explain limits; adapt for access; acknowledge and repair; and follow through and learn. It is a tool for learning and judgment, not a mandatory checklist, and it does not replace applicable policy.",
];
export const UNDERSTANDING_INTO_ACTION_SUMMARY = UNDERSTANDING_INTO_ACTION_PARAGRAPHS.join("\n\n");

/** The application's own framework, for a direct question about what it is. */
export function understandingIntoActionAnswer(question: string): string | null {
  const q = question.trim().replace(/[?!.]+$/, "");
  if (!/^(?:(?:what is|what's|explain|describe|tell me about)\s+(?:the\s+)?understanding\s+into\s+action(?:\s+framework)?|what does\s+(?:the\s+)?understanding\s+into\s+action\s+mean)$/i.test(q)) return null;
  return UNDERSTANDING_INTO_ACTION_PARAGRAPHS.map(paragraph => paragraph + " [1]").join("\n\n");
}
