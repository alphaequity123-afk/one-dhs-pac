/**
 * One practice moment: a situation, the moves available, and what each move costs or buys.
 *
 * Dynamic learning is a spine of these applications, not an extra on top of the reading, so the same
 * small shape carries every interactive practice: community courses, workplace culture and workforce
 * development. One engine, several sets of writing.
 *
 * The shape is deliberately flat. Writing a new practice is writing prose into a known object — no new
 * component, no new route, no media — which is what makes it possible to cover a lot of the catalog.
 *
 * Nothing here is scored and nothing is stored. The program evaluates responses, never people.
 */

/** What a move does. The reader sees this only after choosing, so the label never gives the answer away. */
export type PracticeMove =
  | "acts on the generalization"
  | "acts on the assumption"
  | "asks the person"
  | "adapts the process"
  | "avoids the subject";

export type PracticeChoice = {
  text: string;
  move: PracticeMove;
  /** What this move costs or buys. Never "correct": feedback that only praises teaches nothing. */
  feedback: string;
};

export type PracticeMoment = {
  id: string;
  /** What the reader opened: a community, or a workplace situation. */
  subject: string;
  /** What this draws on, so the practice is visibly connected to the material. */
  anchor: string;
  situation: string;
  choices: PracticeChoice[];
  /** Questions to use instead of the assumption. */
  questions: string[];
  /** One thing to carry into the week. */
  carry: string;
};

export type PracticeSkill = {
  heading: string;
  explanation: string;
  moves: readonly string[];
};

/**
 * The move every set practises. It is the same three steps the workplace everyday-practice pages
 * already name — notice, ask and understand, adapt — so a reader meets one habit across the program
 * rather than a different frame on each page.
 */
export const PRACTICE_MOVES = ["Notice", "Ask and understand", "Adapt the practice"] as const;

/** A practice is only worth doing if the tempting move is genuinely tempting. */
export function hasTemptingMove(moment: PracticeMoment): boolean {
  return moment.choices.some(choice => choice.move === "acts on the generalization" || choice.move === "acts on the assumption");
}

/** A practice has to offer the move it is teaching. */
export function hasAskingMove(moment: PracticeMoment): boolean {
  return moment.choices.some(choice => choice.move === "asks the person");
}
