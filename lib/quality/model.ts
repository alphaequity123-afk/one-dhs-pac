export const FEEDBACK_CATEGORIES = {
  helpful: "Helped me take a useful next step",
  unclear: "Needs a clearer explanation",
  outdated: "May be outdated or inaccurate",
  missing: "Did not cover what I needed",
  accessibility: "Was difficult to access or use",
} as const;
export type FeedbackCategory = keyof typeof FEEDBACK_CATEGORIES;
export type FindingState = "open" | "accepted" | "resolved" | "dismissed";
export type FindingInput = {
  fingerprint: string; kind: string; priority: 1 | 2 | 3; resourceId?: string | null;
  title: string; recommendation: string; evidence: Record<string, unknown>;
  evidenceIdentity?: Record<string, unknown>;
};
export function feedbackTarget(context: string, target: string): boolean {
  if (context === "ask") return target === "ask";
  if (context === "resource") return /^[a-z0-9][a-z0-9-]{0,199}$/.test(target);
  return context === "page" && /^\/(?:calendar|culture-navigator|learn|library|one-dsd|equity-centered-practice|minnesota-communities|community-outreach|courses|practice)(?:\/[a-z0-9-]+)*\/?$/.test(target) && target.length <= 240;
}
export function validDecision(state: string, note: string): state is Exclude<FindingState,"open"> {
  return ["accepted", "resolved", "dismissed"].includes(state) && note.trim().length >= 12 && note.length <= 2000;
}
export function shouldReopen(state: FindingState, previousHash: string, nextHash: string): boolean {
  return state === "resolved" || (state === "dismissed" && previousHash !== nextHash);
}
