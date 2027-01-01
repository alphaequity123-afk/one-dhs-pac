import { EQUITY_ZONES } from "./equity";
import { getStyle } from "./index";

// Learning order is independent of legacy course numbers and guide categories.
const examples = [
  [
    "transformative",
    "You invite applicants to revise a notice while the wording is still open.",
    "A clearer notice gives people time to respond. An inaccessible attachment can still cost someone support.",
    "Check whether fewer applications close for missing information. Ask who is still affected and why.",
    "Which rule could I change, and whose experience should guide that change?"
  ],
  [
    "inclusive",
    "You return to a colleague’s question about the bus schedule before setting the agenda.",
    "Setting priorities after the first accessible bus arrives gives more people a voice in the decision.",
    "Check who was present when priorities were set. Credit the suggestion with permission.",
    "Which idea did we leave behind when the discussion moved on?"
  ],
  [
    "ethical",
    "You give everyone accessible materials early and protect the privacy of the colleague who raised the issue.",
    "People have time to prepare. Identifying who asked for access can make the next person reluctant to speak.",
    "Ask whether everyone could review the tables before the meeting. Keep personal details private.",
    "Could I explain this decision without disclosing someone else’s circumstances?"
  ],
  [
    "coaching",
    "You give a colleague specific feedback and a chance to rehearse presenting findings.",
    "Practice builds confidence. Coaching only the people who ask first can widen gaps in advancement.",
    "Offer rehearsal time across the team. Notice who gets to present the next set of findings.",
    "Who gets my time before a high-visibility assignment?"
  ],
  [
    "servant",
    "You help finish a form when a screen reader stops at the last field.",
    "The immediate task gets done. If the field stays broken, the colleague remains dependent on help.",
    "Get a repair date and confirm that the person can finish independently. Count testing as work.",
    "What obstacle am I in a position to remove for everyone?"
  ],
  [
    "shared",
    "You let colleagues with relevant experience lead planning for a Deaf community listening session.",
    "Local knowledge shapes the event. Access arrangements can fall through if everyone assumes someone else confirmed them.",
    "Agree who will confirm each arrangement and who can act if it falls through.",
    "Who owns the next decision, and do they have the support to make it?"
  ],
  [
    "empowering",
    "You give a project lead authority to choose sites within agreed budget and access criteria.",
    "Backing the choice builds trust. Reversing it for personal preference teaches staff to wait for permission.",
    "Confirm which choices belong to the lead. Ask who could attend at the selected sites.",
    "Would I support a sound decision that differs from my own preference?"
  ],
  [
    "adaptive-situational",
    "You tailor coaching to experience and investigate why interpreter requests still stall.",
    "People get the help they need. More training alone leaves a gap between shifts unresolved.",
    "Review the handoff across shifts and check whether interpreters arrive when needed.",
    "Am I asking staff to learn their way around a process I could improve?"
  ],
  [
    "transformational",
    "You connect routine paperwork to a date that matters to someone receiving support.",
    "Staff see why their work matters. Without feedback from the next unit, they may never learn whether the date was kept.",
    "Trace a handoff with the receiving unit. Check what happened for the person afterward.",
    "How will the team know whether its work made the difference we intended?"
  ],
  [
    "participative",
    "You ask about service hours before the schedule is final.",
    "Staff and community members can identify barriers. Asking after the decision risks losing their trust.",
    "Explain what can change. Report back on which hours work with accessible transportation.",
    "What could someone still change by speaking up today?"
  ],
  [
    "charismatic",
    "You promise families a single place to get help across programs.",
    "A clear commitment can build confidence. A promise without staffing or language access can leave people stranded.",
    "Confirm capacity and contact options with staff. Test whether families reach someone who can help.",
    "What did people hear me promise, and who has the means to deliver it?"
  ],
  [
    "procedural",
    "You follow consistent priorities and examine how signature requirements are applied.",
    "Consistency can prevent favoritism. An unnecessary in-person step can still exclude someone.",
    "Check the source of the requirement. Confirm which accessible signing options are available.",
    "What purpose does this step serve, and who has difficulty completing it?"
  ],
  [
    "transactional",
    "You recognize staff for the number of calls they complete per hour.",
    "A speed target can discourage time spent with an interpreter and leave people calling back.",
    "Review wait time, resolution and repeat calls together before judging performance.",
    "What does our measure encourage people to do when a caller needs more time?"
  ],
  [
    "directive",
    "You assign roles during a phone outage and set a time to regroup.",
    "A clear response can protect access. Relying on a printed update alone leaves some people without information.",
    "Confirm who received the update in a usable format. Return decisions to staff as service resumes.",
    "When does my team need immediate direction, and when should I hand control back?"
  ],
  [
    "laissez-faire",
    "You leave a workstation request without a confirmed owner or response date.",
    "The employee waits, works around the barrier and bears the cost of repeated follow-up.",
    "Acknowledge the delay, arrange interim support and return on an agreed date with an update.",
    "Who is waiting because I assumed somebody else was handling it?"
  ],
  [
    "authoritarian",
    "You shut down a colleague’s warning that a change could delay interpreter access.",
    "Others may stop raising concerns. A delay that could have been prevented may continue unnoticed.",
    "Acknowledge your response, reopen the concern and check actual waits. Report back to the team.",
    "What did my response teach the room about speaking up next time?"
  ]
] as const;

export const leadershipSequence = examples.map(([slug, behavior, impact, response, reflection]) => {
  const style = getStyle(slug)!;
  const zone = EQUITY_ZONES.find(z => z.styles.includes(slug))!;
  return { slug, style, zone, behavior, impact, response, reflection };
});

