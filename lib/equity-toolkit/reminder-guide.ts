import type { PRACTICE_CHOICES } from "./practice";
import type dialogue from "./reminder-dialogue.json";

type Answer = typeof PRACTICE_CHOICES[number];
export type Cue = keyof typeof dialogue;
export const demonstration = [
  { id: "intro", point: "scenario", title: "Find the decision" },
  { id: "gary", point: "scenario", title: "Whose voice matters?" },
  { id: "choice", point: "choice", title: "Keep options open" },
  { id: "result", point: "result", title: "Read the consequence" },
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
  frame: 0 | 1 | 2 | 3;
  playback: "ready" | "playing" | "paused" | "ended" | "error";
  evidence?: Answer;
  comparisons: Answer[];
  application: "apply" | "reflection" | "finish";
};
export const initialGuide: GuideState = { step: 0, frame: 0, playback: "ready", comparisons: [], application: "apply" };

export function currentCue(state: GuideState): Cue {
  const last = state.comparisons.at(-1);
  switch (state.step) {
    case 0: return demonstration[state.frame].id;
    case 1: return state.evidence ? ({ a:"evidenceA", b:"evidenceB", c:"evidenceC" } as const)[state.evidence] : "evidence";
    case 2: return last ? ({ a:"optionA", b:"optionB", c:"optionC" } as const)[last] : "compare";
    case 3: return state.application;
  }
}

export type GuideEvent =
  | { type: "play" | "pause" | "silent" | "advance" | "replay" | "back" | "reset" | "reveal" | "close" }
  | { type: "ended" | "error"; cue: Cue }
  | { type: "choose"; choice: Answer };

/** Only the demonstration and the optional closing example can play through.
 * Each learner decision waits, even if the preceding narration has finished. */
export function guideReducer(state: GuideState, event: GuideEvent): GuideState {
  const playback = state.playback === "playing" || state.playback === "ended" ? "playing" : "ready";
  switch (event.type) {
    case "reset": return initialGuide;
    case "play": return { ...state, playback: "playing" };
    case "silent": return { ...state, playback: "ready" };
    case "pause": return state.playback === "playing" ? { ...state, playback: "paused" } : state;
    case "replay": return { ...state, step: 0, frame: 0, playback: "playing" };
    case "error":
    case "ended":
      if (state.playback !== "playing" || currentCue(state) !== event.cue) return state;
      if (event.type === "error") return { ...state, playback: "error" };
      if (state.step === 0 && state.frame < 3) return guideReducer(state, { type: "advance" });
      if (state.step === 3 && state.application === "reflection") return { ...state, application: "finish" };
      return { ...state, playback: "ended" };
    case "reveal":
      return state.step === 3 ? { ...state, application: "reflection", playback } : state;
    case "close":
      return state.step === 3 ? { ...state, application: "apply", playback: playback === "playing" ? "ended" : "ready" } : state;
    case "choose": {
      if (state.step === 1 && event.choice !== state.evidence) return { ...state, evidence: event.choice, playback };
      if (state.step !== 2 || state.comparisons.at(-1) === event.choice) return state;
      const comparisons = [...state.comparisons.filter(c => c !== event.choice), event.choice];
      return { ...state, comparisons, playback };
    }
    case "back":
      if (state.step === 0) return { ...state, playback, frame: state.frame === 3 ? 2 : state.frame === 2 ? 1 : 0 };
      return { ...state, step: state.step === 3 ? 2 : state.step === 2 ? 1 : 0, frame: 3, application: "apply", playback };
    case "advance":
      if (state.step === 0 && state.frame < 3) return { ...state, frame: state.frame === 0 ? 1 : state.frame === 1 ? 2 : 3, playback };
      if (state.step === 0) return { ...state, step: 1, playback };
      if (state.step === 1 && state.evidence === "c") return { ...state, step: 2, playback };
      if (state.step === 2 && state.comparisons.length >= 2) return { ...state, step: 3, playback };
      return state;
  }
}
