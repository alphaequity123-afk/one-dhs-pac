import goalData from "../../data/equity-toolkit/equity-goals.json" with { type: "json" };

/**
 * "Where this fits" moments (blueprint move 5, December 21, 2026). After someone works through something, one calm,
 * fixed sentence connects it to the bigger picture: the ADSA goal the work serves. The same words for everyone,
 * nothing stored, nothing counted beyond the page visit, and never a word about finishing or progress.
 *
 * The goal titles come from data/equity-toolkit/equity-goals.json; the sentences live here, in one small table, so
 * every place says the same thing. `growth` is for the parts of the application that serve learning, teamwork and
 * celebration rather than one goal.
 */
export type FitGoal = "equity-goal-1" | "equity-goal-2" | "equity-goal-3" | "equity-goal-4" | "equity-goal-5" | "equity-goal-6" | "growth";

/** One sentence per goal: what the work just done connects to, in the work's own words. */
export const FIT_SENTENCES: Record<FitGoal, string> = {
  "equity-goal-1": "Asking who a decision might leave behind, while it can still change, is how unequal outcomes are noticed early.",
  "equity-goal-2": "A good question becomes real engagement when it reaches the people affected while the decision can still change.",
  "equity-goal-3": "Teams where people can speak up, and where new colleagues are welcomed, are teams people want to join and stay on.",
  "equity-goal-4": "Learning takes hold when you try one idea on a real piece of work and notice what changes.",
  "equity-goal-5": "Checking who can realistically respond to an opportunity is how contracts and grants open to more providers.",
  "equity-goal-6": "A notice people can find, understand and act on is what makes a service usable for everyone it’s meant for.",
  growth: "Ideas and wins shared here are how good practice travels from one team to the next.",
};

/** The places a moment appears, each with the goal it serves. A place may say the goal's idea in its own words. */
export const FIT_PLACES = {
  "start-decision": { goal: "equity-goal-1" },
  "toolkit-practice": { goal: "equity-goal-1" },
  "community-brief": { goal: "equity-goal-2" },
  "team-kit": { goal: "equity-goal-3" },
  "psychological-safety": { goal: "equity-goal-3" },
  "course-end": { goal: "equity-goal-4" },
  "plain-language": { goal: "equity-goal-6" },
  calendar: {
    goal: "equity-goal-6",
    sentence: "Recognizing the days that matter to colleagues and to the people we serve is one way a workplace shows that everyone belongs.",
  },
  "shared-win": { goal: "growth" },
  "hiring-and-belonging": { goal: "equity-goal-3" },
  "contracts-and-grants": { goal: "equity-goal-5" },
} as const satisfies Record<string, { goal: FitGoal; sentence?: string }>;
export type FitPlace = keyof typeof FIT_PLACES;

export type Fit = { goal: FitGoal; sentence: string; title?: string; href?: string };

const GOALS_PAGE = "/learn/equity-toolkit/goals";
const titleOf = (goal: FitGoal) => goalData.goals.find(g => g.id === goal)?.title;

/** The moment for a goal: its sentence, and for the six goals their title and the goals page anchor. */
export function fitForGoal(goal: FitGoal, sentence?: string): Fit {
  const title = titleOf(goal);
  return { goal, sentence: sentence ?? FIT_SENTENCES[goal], ...(title ? { title, href: `${GOALS_PAGE}#${goal}` } : {}) };
}

/** The moment for one of the places listed above. */
export function whereThisFits(place: FitPlace): Fit {
  const entry: { goal: FitGoal; sentence?: string } = FIT_PLACES[place];
  return fitForGoal(entry.goal, entry.sentence);
}

/** True for an id the table knows, so a goal read from other data (a decision kind's first goal) can be checked. */
export const isFitGoal = (value: string): value is FitGoal => Object.hasOwn(FIT_SENTENCES, value);

/** Plain text for a status message (the Inside DSD thank-you), where a link would interrupt. */
export const fitText = (fit: Fit) => fit.sentence;
