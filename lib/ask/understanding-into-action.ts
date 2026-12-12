/** The application's own framework, for a direct question about what it is. */
export function understandingIntoActionAnswer(question: string): string | null {
  const q = question.trim().replace(/[?!.]+$/, "");
  if (!/^(?:(?:what is|what's|explain|describe|tell me about)\s+(?:the\s+)?understanding\s+into\s+action(?:\s+framework)?|what does\s+(?:the\s+)?understanding\s+into\s+action\s+mean)$/i.test(q)) return null;
  return "Understanding into Action is a framework for applying cultural understanding to everyday work. It supports listening, thoughtful decisions, adapting and following through with the people affected. [1]\n\nIts seven principles are: notice assumptions; listen to the person; include perspectives; explain limits; adapt for access; acknowledge and repair; and follow through and learn. It is a tool for learning and judgment, not a mandatory checklist, and it does not replace applicable policy. [1]";
}
