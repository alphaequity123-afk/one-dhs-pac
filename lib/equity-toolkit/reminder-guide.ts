import type { PRACTICE_CHOICES } from "./practice";

type Answer = typeof PRACTICE_CHOICES[number];
export const demonstration = [
  { point: "scenario", title: "Find the decision", note: "The team wants to switch to texts. Look at who shares the phone. What can the team still change?" },
  { point: "choice", title: "Keep options open", note: "I’ll choose the response that identifies who can authorize a change. Picking the reminder method now would leave Alex and Elena little room to influence it." },
  { point: "result", title: "Read the consequence", note: "The choice opens a conversation. I’d ask Alex when he can check the phone privately and ask Elena what would help her read the reminder in time." },
] as const;

export const evidenceFeedback = {
  a: "A delivery record tells you where the text went. What would tell you whether Elena could use it? Try another response.",
  b: "Staff can help identify barriers. Which choice also lets people describe their own needs? Try another response.",
  c: "You combined records with people’s experience. Ask whose perspective is still missing before deciding.",
};

export const tradeoffs = {
  a: "Texts may reach Alex quickly. Who might miss a reminder on a shared phone?",
  b: "Paper can offer privacy. Who might receive the reminder too late?",
  c: "Offering a choice depends on how the team records a preference and follows it.",
};

export type GuideState = {
  step: 0 | 1 | 2 | 3;
  frame: 0 | 1 | 2;
  running: boolean;
  evidence?: Answer;
  comparisons: Answer[];
};
export const initialGuide: GuideState = { step: 0, frame: 0, running: false, comparisons: [] };
export type GuideEvent = { type: "toggle" | "advance" | "tick" | "replay" | "back" | "reset" } | { type: "choose"; choice: Answer };

/** Only explicit learner actions can leave the example, change a response or finish. */
export function guideReducer(state: GuideState, event: GuideEvent): GuideState {
  switch (event.type) {
    case "reset": return initialGuide;
    case "replay": return { ...state, step: 0, frame: 0, running: true };
    case "toggle": return state.step === 0 && state.frame < 2 ? { ...state, running: !state.running } : state;
    case "tick":
      if (!state.running || state.step !== 0) return state;
      return state.frame === 0 ? { ...state, frame: 1 } : { ...state, frame: 2, running: false };
    case "choose": {
      if (state.step === 1) return { ...state, evidence: event.choice };
      if (state.step !== 2) return state;
      const comparisons = [...state.comparisons.filter(c => c !== event.choice), event.choice];
      return { ...state, comparisons };
    }
    case "back":
      if (state.step === 0) return { ...state, running: false, frame: state.frame === 2 ? 1 : 0 };
      return { ...state, step: state.step === 3 ? 2 : state.step === 2 ? 1 : 0, frame: 2, running: false };
    case "advance":
      if (state.step === 0 && state.frame < 2) return { ...state, frame: state.frame === 0 ? 1 : 2, running: false };
      if (state.step === 0) return { ...state, step: 1, running: false };
      if (state.step === 1 && state.evidence === "c") return { ...state, step: 2 };
      if (state.step === 2 && state.comparisons.length >= 2) return { ...state, step: 3 };
      return state;
  }
}
