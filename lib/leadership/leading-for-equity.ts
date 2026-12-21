import { moduleHref } from "@/lib/leadership/development/modules";
import { styleHref } from "@/lib/leadership/styles";

/**
 * Leading for equity (owner intent accepted 2026-12-21): one shared core for everyone, and beside it a space for the
 * harder parts of leading that people need to be candid about. It is named for its purpose, not for who may enter:
 * anyone who leads is welcome, with or without the title, and nothing is locked.
 *
 * Every link points to material that already exists in the application: a development module, an "In the moment"
 * situation on a leadership style page, or a leadership page. The sentences describe that material; they add no new
 * teaching, research claims or statistics.
 */
export const LEADING_FOR_EQUITY_HREF = "/learn/leadership/leading-for-equity";

export const LEADING_FOR_EQUITY_PRIVACY =
  "There’s no sign-in, and nothing here tracks who you are or reports to anyone. The application doesn’t keep the choices you make in an exercise, and any notes you write stay in your own browser. It counts only how often each page is opened in a month, never who opened it.";

export type LeadingLink = { title: string; href: string; kind: "In the moment" | "Module" | "Course" | "Tool"; text: string };
export type LeadingSection = { id: string; title: string; intro: string; links: LeadingLink[] };

/** The "In the moment" situation on a style page. The anchor is the section id in components/in-the-moment.tsx. */
const moment = (slug: string) => `${styleHref(slug)}#moment`;

export const LEADING_FOR_EQUITY_SECTIONS: LeadingSection[] = [
  {
    id: "push-back",
    title: "When people push back",
    intro: "A challenge can feel like a threat. These help you treat it as useful information.",
    links: [
      { title: "A colleague questions your plan while your manager listens", href: moment("authoritarian"), kind: "In the moment", text: "Choose a response and see how it lands with your team and with the people you serve." },
      { title: "Lead change while keeping dissent useful", href: moduleHref("lead-change-with-dissent"), kind: "Module", text: "Respond to a challenge by examining the evidence while keeping a clear decision process." },
      { title: "Tone policing and whose concerns are heard", href: "/learn/leadership/development/tone-policing", kind: "Course", text: "Notice what happens when attention shifts from the issue to the way it was raised." },
    ],
  },
  {
    id: "uncomfortable-data",
    title: "When the data is uncomfortable",
    intro: "Data that shows a gap can feel like an accusation. These help you use it to change the process.",
    links: [
      { title: "Some managers feel the data is accusing them", href: moment("transformative"), kind: "In the moment", text: "The data shows a gap in who is approved for a service. Decide how to share it." },
      { title: "The count that hides the access work", href: moment("transactional"), kind: "In the moment", text: "A colleague’s numbers are lower because she makes time for interpreters and accessible formats." },
      { title: "Find out who benefited and who did not", href: moduleHref("evaluate-distribution"), kind: "Module", text: "Read improvement evidence without hiding unequal effects or overstating what caused them." },
    ],
  },
  {
    id: "blind-spots",
    title: "Your own blind spots",
    intro: "Everyone fills gaps with assumptions. These slow the moment down so you can check yours.",
    links: [
      { title: "Separate the observation from the story", href: moduleHref("observe-before-interpreting"), kind: "Module", text: "Replace an unsupported interpretation with a respectful question and relevant evidence." },
      { title: "Recognize capability beyond familiarity", href: moduleHref("fair-evidence-of-capability"), kind: "Module", text: "Tie what you look for to the work, not to a personal style you happen to prefer." },
      { title: "Warm meetings, the same voices", href: moment("inclusive"), kind: "In the moment", text: "Meetings feel friendly, yet the same people’s ideas get acted on. Choose what to change." },
      { title: "Listen for what your process misses", href: moduleHref("listen-and-adapt"), kind: "Module", text: "Let what you hear change the decision, not only be acknowledged." },
    ],
  },
  {
    id: "repair",
    title: "When you got it wrong",
    intro: "Every leader gets something wrong. These are about what you do next.",
    links: [
      { title: "Handle disagreement and repair trust", href: moduleHref("conflict-and-repair"), kind: "Module", text: "Respond without minimizing the impact, correct course, and change the practice that caused the harm." },
      { title: "The inspiring talk that led to quiet skepticism", href: moment("charismatic"), kind: "In the moment", text: "Months after you set a goal, little has changed and staff are skeptical. Decide how to rebuild trust." },
      { title: "When stepping back left some people carrying the most", href: moment("laissez-faire"), kind: "In the moment", text: "You left assignments to the team, and newer and remote staff got the hardest cases." },
    ],
  },
  {
    id: "direction",
    title: "Leading leaders and setting direction",
    intro: "Support supervisors and managers, look honestly at how the organization works, and follow decisions through to what they change.",
    links: [
      { title: "Use direction without closing down learning", href: moduleHref("choose-authority"), kind: "Module", text: "Tell apart a necessary directive from decisions that benefit from shared influence." },
      { title: "Delegate authority and make hidden work visible", href: moduleHref("workload-and-real-delegation"), kind: "Module", text: "Rebalance assignments using what you know about capacity, decision rights and invisible support work." },
      { title: "Preparing someone to lead for the first time", href: moment("coaching"), kind: "In the moment", text: "A colleague is nervous about leading their first meeting with outside partners, and you have twenty minutes." },
      { title: "Make the improvement survive a leadership transition", href: moduleHref("sustain-capability"), kind: "Module", text: "Give a practice an owner, resources and a review so it lasts after you move on." },
    ],
  },
  {
    id: "with-your-team",
    title: "With your team",
    intro: "Take one of these to your next team meeting or to a trusted peer.",
    links: [
      { title: "Team discussion kits", href: "/learn/leadership/team-kits", kind: "Tool", text: "Turn one realistic situation into a 20-minute conversation with your team." },
      { title: "Shared decision review", href: "/learn/leadership/shared-decision-review", kind: "Tool", text: "Look with a peer at who gets offered assignments, chances to learn and recognition." },
      { title: "The same three people do the talking", href: moment("participative"), kind: "In the moment", text: "You want the team’s input, and a few voices fill the room. Choose how to open it up." },
      { title: "Give feedback that helps the next attempt", href: moduleHref("feedback-across-difference"), kind: "Module", text: "Give specific, work-related feedback while checking your assumptions about communication and competence." },
    ],
  },
];

/** The rest of the leadership section, all open to everyone. */
export const LEADING_FOR_EQUITY_MORE: Array<{ title: string; href: string }> = [
  { title: "Explore the sixteen leadership styles", href: "/learn/leadership?full=1#find-a-style" },
  { title: "Inclusive leadership development sequence", href: "/learn/leadership/development" },
  { title: "Leadership courses", href: "/learn/leadership/courses" },
  { title: "Simulations", href: "/learn/leadership/practice" },
  { title: "Research for leadership practice", href: "/learn/leadership/research" },
];
