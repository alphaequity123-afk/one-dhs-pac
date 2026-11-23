/**
 * "In the moment": a short, realistic situation on a leadership style page. The reader chooses a response and sees how
 * it is likely to land with staff and with fair service. Responses get feedback; people are never scored, and nothing
 * the reader chooses is kept (owner decisions 2026-11-22).
 */
export type MomentResponse = {
  id: string;
  text: string;
  /** How well this response fits the moment, shown as plain words, never a score. */
  fit: "strong" | "partial" | "risky";
  feedback: string;
  staff: string;
  service: string;
};
export type InTheMoment = {
  situation: string;
  question: string;
  responses: MomentResponse[];
  reflection: string;
  tryThisWeek: string;
};

export const IN_THE_MOMENT: Record<string, InTheMoment> = {
  coaching: {
    situation: "A colleague on your team has been asked to lead the monthly check-in with service providers for the first time. Two days before, they tell you they're worried. They have never run a meeting with outside partners, and one provider is known for pushing back hard. You have twenty minutes free this afternoon.",
    question: "What do you do with those twenty minutes?",
    responses: [
      {
        id: "take-over",
        text: "Offer to run this meeting yourself so they can watch and learn, and let them lead the next one.",
        fit: "risky",
        feedback: "It protects this meeting, but it quietly tells your colleague you're not sure they can do it. The chance to grow passes, and the next first time will feel just as hard.",
        staff: "Relief today, and a little less confidence tomorrow. Others may notice who gets trusted with stretch work.",
        service: "Providers get a smooth meeting, but your team's capacity to lead these conversations doesn't grow.",
      },
      {
        id: "ask-questions",
        text: "Spend the time asking questions: what would a good meeting look like to them, what worries them most, and how might they respond if the provider pushes back. Then agree on one thing they'll try, and a short conversation afterward.",
        fit: "strong",
        feedback: "This is coaching at its best. Your questions draw on what your colleague already knows, the plan is theirs, and the conversation afterward turns the meeting into learning, whatever happens in the room.",
        staff: "Your colleague leaves with a plan they own and the knowledge that you're behind them.",
        service: "A better-prepared lead listens well, so providers' concerns are more likely to be heard and acted on.",
      },
      {
        id: "send-script",
        text: "Send them a detailed script and last month's agenda, and tell them to stick to it.",
        fit: "partial",
        feedback: "Clear direction can steady someone the first time. But a script won't prepare them for pushback, and it doesn't draw on their own strengths or judgment.",
        staff: "Clarity, but little room to grow, and they may freeze when the meeting goes off script.",
        service: "A rigid script can leave providers' real concerns unanswered.",
      },
    ],
    reflection: "Coaching time is a resource. Who on your team usually gets twenty minutes like this from you, and who doesn't?",
    tryThisWeek: "This week, I'll offer one coaching conversation to someone I don't usually coach, and I'll ask three questions before I give any advice.",
  },
};

export const momentFor = (slug: string): InTheMoment | undefined => IN_THE_MOMENT[slug];
