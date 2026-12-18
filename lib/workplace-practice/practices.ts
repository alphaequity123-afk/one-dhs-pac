/**
 * Workplace culture and workforce development, practiced rather than read.
 *
 * The everyday-practice pages already name the habit — notice, ask and understand, adapt the practice,
 * review the effect — and until now they described it in prose. These are the same situations with a
 * decision in them, so a reader makes the move instead of reading about making it.
 *
 * Seven ids match the situations already on /one-dsd/workplace/practice. Three are new, covering
 * workforce development: an accommodation request, who gets the visible work, and what "not ready
 * yet" is standing on.
 *
 * The equity-centered lens here is not a separate topic bolted on. It is the question each situation
 * turns on: who this practice works for, who it quietly costs, and whether anyone checked.
 *
 * Every situation is invented. Nothing is scored and nothing is stored.
 */
import type { PracticeMoment, PracticeSkill } from "../practice-moment/types";

export const WORKPLACE_PRACTICE_SKILL: PracticeSkill = {
  heading: "Practice the move, not the policy",
  explanation:
    "Most workplace inequity is not produced by a rule. It is produced by a reasonable-looking decision, made quickly, by someone with other things to do. The skill is catching the moment the decision is about to be made on an assumption, and asking instead.",
  moves: ["Notice the assumption you are about to act on.", "Ask the person, or look at what actually happened.", "Adapt the practice, not the person."],
};

export const WORKPLACE_PRACTICES: PracticeMoment[] = [
  {
    id: "meetings",
    subject: "Make a meeting usable",
    anchor: "Inclusive team culture · who takes part in a decision",
    situation:
      "Consider this fictional example. In your team meetings the same three people do most of the talking. A newer colleague has spoken twice in two months. Someone suggests a round-robin so everyone has to contribute, and the room likes the idea.",
    choices: [
      {
        text: "Introduce the round-robin, so everyone is heard.",
        move: "acts on the assumption",
        feedback:
          "Well meant, and it treats quiet as the problem rather than a symptom. A round-robin requires speaking on the spot in a second language, or with a stammer, or while processing a question that others have already had a week to think about. It can make the meeting harder for exactly the people it was meant to include, while letting the format off the hook.",
      },
      {
        text: "Ask the colleague privately what would make it easier to contribute.",
        move: "asks the person",
        feedback:
          "This is the move, and it costs one short conversation. The answer is often concrete and unglamorous — the agenda arrives an hour before, the decision is already made by the time it reaches the meeting, nobody says what a question is for. None of that is visible from the chair.",
      },
      {
        text: "Leave it: people contribute in their own way and forcing it would be worse.",
        move: "avoids the subject",
        feedback:
          "Right that forcing it is worse, wrong that the only options are forcing and nothing. \"Their own way\" quietly accepts that some people's views shape decisions and others' do not, and the pattern usually tracks who is new, who is junior and who is not in the majority.",
      },
      {
        text: "Send the agenda and the question earlier, and offer a way to contribute in writing.",
        move: "adapts the process",
        feedback:
          "This changes the format rather than the person, which is the version that helps people who never raise it. Notice that it also helps everyone who thinks better with time — adaptations made for access are routinely used by the whole team, which is a good sign rather than a dilution.",
      },
    ],
    questions: [
      "What would make it easier to say something here?",
      "Is the decision genuinely open when it reaches this meeting?",
      "Who has had the question for a week, and who is seeing it now?",
    ],
    carry: "Take your next meeting agenda. Note how far ahead it goes out and whether the question is still open.",
  },
  {
    id: "recruitment",
    subject: "Examine a hiring judgment",
    anchor: "Equitable workforce practices · fair hiring panels",
    situation:
      "Consider this fictional example. After interviews, a panel member says the strongest candidate on paper \"would not be a good culture fit\" and could not give an example when asked. Another panel member agrees. You are the chair and you are running late.",
    choices: [
      {
        text: "Accept it: panel members are entitled to an overall impression.",
        move: "acts on the assumption",
        feedback:
          "This is the moment the whole panel structure exists to catch. \"Culture fit\" with no example is not an assessment, it is a feeling, and feelings about fit track familiarity — accent, school, humour, name, whether someone reminds you of you. Accepting it also puts an unexaminable reason into a decision that affects someone's livelihood.",
      },
      {
        text: "Ask what specifically they observed, and against which criterion.",
        move: "asks the person",
        feedback:
          "This is the move and it is usually enough on its own. Either an observation appears, which the panel can weigh, or none does, which is itself the answer. Asking also changes the next panel: people prepare differently once they expect to be asked for the evidence.",
      },
      {
        text: "Overrule it and score the candidate on the written evidence alone.",
        move: "avoids the subject",
        feedback:
          "You may reach the right outcome and you have skipped the learning. The panel member still believes the judgment was sound, will make it again next time, and now also believes the chair overrides people. The point is not to win the decision; it is to make the reasoning visible.",
      },
      {
        text: "Note that your criteria have no wording for how fit should be assessed, and fix that before the next panel.",
        move: "adapts the process",
        feedback:
          "This is the half that outlasts the vacancy. If the scoring sheet has a space where \"fit\" can live unexamined, every panel using it will meet this. Replacing it with the behavior you actually need — works with partners who disagree, explains a decision to a family — gives panels something they can observe.",
      },
    ],
    questions: [
      "What did you see or hear that led you there?",
      "Which criterion does that sit under?",
      "Would we have read the same behavior the same way from a different candidate?",
    ],
    carry: "Find the scoring sheet for your next recruitment. Note any criterion that cannot be evidenced by an observation.",
  },
  {
    id: "accommodation",
    subject: "Respond to an accommodation request",
    anchor: "Workforce development · disability inclusion at work",
    situation:
      "Consider this fictional example. A staff member asks to move a recurring 8am meeting because of a medical appointment pattern. They do not explain further. Your first thought is that the team settled on 8am after a long discussion and that reopening it will be unpopular.",
    choices: [
      {
        text: "Ask what the medical situation is, so you can judge the request properly.",
        move: "acts on the assumption",
        feedback:
          "This is the common and costly move. You do not need the diagnosis to move a meeting, and asking for it turns a scheduling request into a disclosure the person did not choose to make. It also teaches everyone watching that asking here has a price, which is how requests stop arriving rather than stop being needed.",
      },
      {
        text: "Ask what would work, and handle it as a scheduling question.",
        move: "asks the person",
        feedback:
          "This is the move. The useful question is about the work, not the condition: which times are possible, what they need from the meeting, whether attending every week is necessary at all. Keep the conversation at the level the request was made.",
      },
      {
        text: "Decline, since the team agreed the time and one person cannot reset it.",
        move: "acts on the assumption",
        feedback:
          "This treats a past agreement as a fact of nature. The team agreed 8am under conditions that have changed, and the cost of re-deciding falls on you for an hour while the cost of not re-deciding falls on one person every week. Those are not comparable.",
      },
      {
        text: "Look at whether the meeting needs to be live at all, and what else that would free.",
        move: "adapts the process",
        feedback:
          "This is the version that usually finds more than it was looking for. Recurring meetings accumulate, and a request is a prompt to check whether this one still earns its slot. If it can be a written update for anyone who wants it that way, you have solved the request and given the team an hour back.",
      },
    ],
    questions: [
      "What times would work for you?",
      "What do you need from this meeting — is attending live part of that?",
      "Is there anything else in the week's pattern that is harder than it needs to be?",
    ],
    carry: "Look at one recurring meeting you own. Note whether it needs to be live, and who pays most for its time slot.",
  },
  {
    id: "assignments",
    subject: "Decide who gets the visible work",
    anchor: "Workforce development · who is being developed",
    situation:
      "Consider this fictional example. A high-profile project needs a lead. You think of the same two people you always think of, because they are reliable and you are under pressure. A third colleague has asked twice for stretch work and you have not had anything suitable.",
    choices: [
      {
        text: "Give it to one of the reliable two: the project matters too much to use as development.",
        move: "acts on the assumption",
        feedback:
          "Defensible once and corrosive as a pattern. Every assignment made this way widens the gap it is justified by: the reliable two get more visible work and become more obviously the reliable two, while everyone else accumulates no evidence. Three years of this is a promotion case for two people and nothing for the rest.",
      },
      {
        text: "Ask the third colleague what kind of stretch they are after, and what support would make it workable.",
        move: "asks the person",
        feedback:
          "This is the move, and note it is not the same as handing over the project. \"Stretch work\" means different things — visibility, a new skill, leading people, owning a decision — and the useful version is the one they are actually short of. Ask before you design the opportunity.",
      },
      {
        text: "Split it: the experienced colleague leads, the third shadows and owns a defined part.",
        move: "adapts the process",
        feedback:
          "This is usually the practical answer and it is a real assignment rather than observation. The part they own has to be genuinely theirs, named where it is visible, or shadowing becomes another year of watching. Say in advance what they will be able to point to when it is done.",
      },
      {
        text: "Wait for a lower-risk project to come along for them.",
        move: "avoids the subject",
        feedback:
          "The thing to notice is that you have waited twice already. \"When something suitable comes up\" is how development quietly never happens, because the suitable thing is defined by the same instinct that rules them out each time. The low-risk project also does not carry the visibility, which was the point.",
      },
    ],
    questions: [
      "What kind of stretch are you looking for?",
      "What would make this workable for you — time, cover, someone to ask?",
      "Who has had the visible work in the last year, and who has not?",
    ],
    carry: "List the visible assignments your team made in the last year and who led each one. Note the pattern before you explain it.",
  },
  {
    id: "promotion",
    subject: "Examine what \"not ready yet\" rests on",
    anchor: "Workforce development · promotion and progression",
    situation:
      "Consider this fictional example. In a calibration discussion, a colleague is described as \"not quite ready\" for the next level. Asked why, the manager says they have not yet demonstrated enough leadership presence. Two people nod. The meeting is over in ten minutes.",
    choices: [
      {
        text: "Accept it. Presence is hard to define but experienced managers know it when they see it.",
        move: "acts on the assumption",
        feedback:
          "\"Know it when they see it\" is the problem, not a defense of it. Undefined criteria are filled in from the nearest example, and the nearest example is usually whoever last held the role — so presence ends up meaning resembling the incumbent. Quiet, accented, part-time and non-native-speaker colleagues lose most under criteria like this.",
      },
      {
        text: "Ask what they would need to have done this year for the answer to be yes.",
        move: "asks the person",
        feedback:
          "This is the move, and it tests the judgment without attacking it. A manager who can answer has a development conversation ready to hold; one who cannot has just discovered that the bar is not written down. Either way the person gets something more useful than \"not yet\".",
      },
      {
        text: "Argue the case for them, since you have seen them lead well.",
        move: "avoids the subject",
        feedback:
          "Generous, and it turns a criteria problem into a contest of advocates. The colleague with the best-connected sponsor wins, which is the same structure producing the original problem. Your evidence is worth more used to make the criterion concrete than to win this round.",
      },
      {
        text: "Ask what the level actually requires, in behaviors anyone could observe.",
        move: "adapts the process",
        feedback:
          "This is the structural half and it changes more than one case. Once a level is written as behaviors — handles a disagreement with a partner, explains a decision a family will not like, brings a colleague's work forward — the conversation can be evidenced, and the people who were never going to be described as having presence can be described accurately instead.",
      },
    ],
    questions: [
      "What would they have needed to do this year for this to be a yes?",
      "What does this level require, in things someone could observe?",
      "Who have we described this way before, and what did they have in common?",
    ],
    carry: "Write down the behaviors your next level actually requires. Note any that cannot be observed.",
  },
  {
    id: "feedback",
    subject: "Check the meaning before giving feedback",
    anchor: "Inclusive team culture · feedback that helps the next attempt",
    situation:
      "Consider this fictional example. A colleague's written updates are blunter than the team's usual style, and two people have mentioned it. You are about to say their tone comes across as abrupt and they should soften it.",
    choices: [
      {
        text: "Give the feedback as planned: tone matters and they should know how they land.",
        move: "acts on the assumption",
        feedback:
          "Possibly true and the risk is in what \"soften\" asks for. Directness reads differently across cultures, first languages and professional backgrounds, and tone feedback lands unevenly — it reaches women, non-native speakers and people from more direct cultures far more often than it reaches anyone else. Before giving it, check what the actual effect on the work was.",
      },
      {
        text: "Ask the two colleagues what specifically happened and what it cost.",
        move: "asks the person",
        feedback:
          "This is the move, and it often changes the feedback entirely. \"Abrupt\" sometimes means a decision was communicated without its reasoning, which is a concrete and fixable thing to say. Sometimes it means nothing went wrong and someone was surprised. Those deserve different responses.",
      },
      {
        text: "Say nothing: style differences are not performance issues.",
        move: "avoids the subject",
        feedback:
          "This protects you and not them. If it is genuinely affecting how their work is received, they are paying for it in ways nobody is telling them about, and they will find out later and further on. The problem with tone feedback is that it is usually vague, not that it is always wrong.",
      },
      {
        text: "Describe the effect you can evidence and leave the style judgment out.",
        move: "adapts the process",
        feedback:
          "This is the version that helps the next attempt. \"The decision arrived without the reasoning, so two people read it as final when it was not\" is something a person can act on. \"Be warmer\" asks them to become someone else and gives them no way to tell whether they have.",
      },
    ],
    questions: [
      "What happened, and what did it cost?",
      "Would I give this feedback the same way to everyone on the team?",
      "What could they do differently that would change the effect?",
    ],
    carry: "Take one piece of feedback you plan to give. Rewrite it as the effect you observed and the change you want.",
  },
  {
    id: "workload",
    subject: "Look beyond an equal task count",
    anchor: "Equitable workforce practices · how work is distributed",
    situation:
      "Consider this fictional example. Your team's case counts are even, so workload looks fair. One colleague is also the one people bring their difficult conversations to, interprets informally for Spanish-speaking families, and sits on two staff groups. None of it is in the count.",
    choices: [
      {
        text: "Keep the counts as they are: everyone takes on extra, it evens out.",
        move: "acts on the assumption",
        feedback:
          "It does not even out, and this is the best-documented version of the pattern. The informal work lands repeatedly on the same people — often the only bilingual colleague, or the only person from a community the team serves — and because it is invisible in the count, it is also invisible at review, where the metric says they did the same as everyone else.",
      },
      {
        text: "Ask what their week actually contains, including the parts nobody logs.",
        move: "asks the person",
        feedback:
          "This is the move and it has to be asked, because the person rarely volunteers it. The work tends to be framed as helping out, so naming it as work can feel like complaining. Ask directly and the list is usually longer than either of you expected.",
      },
      {
        text: "Tell them to stop doing the informal interpreting, since it is not their job.",
        move: "acts on the assumption",
        feedback:
          "This removes the overload and the service at the same time, and does nothing about why families were being served that way. It also costs the person a relationship with their community and a thing they may value doing. The answer is professional interpreting resourced properly, not a colleague told to stop helping.",
      },
      {
        text: "Count it, resource the interpreting properly, and make the group work visible at review.",
        move: "adapts the process",
        feedback:
          "This is the version that holds. Work that is not counted cannot be fairly distributed or fairly recognized, so counting it is the first move, and booking real interpreting is the second. Both change the system rather than asking one person to carry it better.",
      },
    ],
    questions: [
      "What is in your week that would not show up in the case count?",
      "Who gets asked to do the informal version of this, and how often?",
      "What would it take to resource this properly?",
    ],
    carry: "List the informal work your team relies on and who does it. Note how much of it appears in any record.",
  },
  {
    id: "employee-voice",
    subject: "Turn employee voice into a response",
    anchor: "Inclusive team culture · acting on what people tell you",
    situation:
      "Consider this fictional example. A staff listening session produced twenty comments. Fifteen were about one process. Three months later nothing has changed, and the next session has been scheduled. Someone suggests opening it by thanking people for their honesty.",
    choices: [
      {
        text: "Run the session as planned and thank people for their honesty.",
        move: "acts on the assumption",
        feedback:
          "This is the move that ends participation. People can tell the difference between being heard and being thanked, and the second session after an unanswered first is where they learn which one this is. Attendance will hold for a while and candour will not.",
      },
      {
        text: "Before the session, say what happened to the fifteen comments — including if the answer is nothing.",
        move: "asks the person",
        feedback:
          "This is the move, and \"we looked at it and cannot change it this year, here is why\" is a real answer. What destroys trust is silence, not refusal. An honest no also tells people which things are worth raising, which makes the next session more useful rather than less.",
      },
      {
        text: "Cancel the session until there is something to report.",
        move: "avoids the subject",
        feedback:
          "Better than pretending, and it still leaves the loop open. Cancelling without explanation reads as the subject being dropped. If there is nothing to report, that itself is the report, and it can be delivered in two paragraphs rather than a meeting.",
      },
      {
        text: "Fix who owns a comment once it is made, so this does not depend on remembering.",
        move: "adapts the process",
        feedback:
          "This is the structural half. Comments die between sessions because no one owns them after the room empties, not because anyone decided to ignore them. A named owner and a date turns listening into a process with an output, which is the only version worth anyone's time.",
      },
    ],
    questions: [
      "What happened to what people told us last time?",
      "Who owns a comment once the session ends?",
      "If we cannot change this, have we said so plainly?",
    ],
    carry: "Take the last thing staff raised with you. Write down what happened to it and whether they were told.",
  },
  {
    id: "concerns",
    subject: "Respond to the substance of a concern",
    anchor: "Inclusive team culture · how a concern is received",
    situation:
      "Consider this fictional example. A colleague says a new process will make things harder for families who do not have reliable internet. They raise it in a way that sounds frustrated. Two people in the room respond to the frustration and the meeting moves on.",
    choices: [
      {
        text: "Address the tone first: the point will land better if it is made calmly.",
        move: "acts on the assumption",
        feedback:
          "This is the move that loses the information. Responding to delivery before substance tells the room that how something is said determines whether it is considered, and the people most likely to sound frustrated about access barriers are often the ones closest to them. The internet point is still true regardless of the tone it arrived in.",
      },
      {
        text: "Ask what they are seeing that led them there.",
        move: "asks the person",
        feedback:
          "This is the move. It separates the claim from its delivery and usually produces something specific — a family who missed a deadline, a form that only exists online, a library with a two-week wait for a computer. Specific claims can be checked and acted on.",
      },
      {
        text: "Thank them, note it, and move on to keep the meeting on time.",
        move: "avoids the subject",
        feedback:
          "Polite, and it is how a concern becomes a note nobody reads. \"Noted\" without an owner or a date is indistinguishable from \"ignored\" three months later, and the person who raised it will calibrate accordingly.",
      },
      {
        text: "Check who the process actually excludes before it goes live.",
        move: "adapts the process",
        feedback:
          "This treats the concern as what it is: a free early warning about a barrier, arriving while the thing can still be changed. The same check will usually find more than the one raised, and finding it now is far cheaper than finding it from the people it shut out.",
      },
    ],
    questions: [
      "What are you seeing that led you there?",
      "Who does this process not work for?",
      "Can we still change it, and who decides?",
    ],
    carry: "Take a process your team is about to launch. Write down who cannot use it and how you know.",
  },
  {
    id: "community-connection",
    subject: "Connect your work to the people affected",
    anchor: "Community partnership and engagement · acting on what is heard",
    situation:
      "Consider this fictional example. You are redesigning a form. Someone proposes asking two community organizations to review the draft next week. Neither has been involved before and there is no budget line for their time.",
    choices: [
      {
        text: "Send the draft and ask for comments by Friday, since it is only a short review.",
        move: "acts on the assumption",
        feedback:
          "This is the most common version of consultation and the least respected by the people on the receiving end. A week's notice, no budget and a near-final draft asks an organization to supply expertise for free, late enough that nothing substantial can change. Several will do it once and not again.",
      },
      {
        text: "Ask what a useful involvement would look like to them, and when.",
        move: "asks the person",
        feedback:
          "This is the move, and the answer is frequently \"earlier and less often\". Organizations usually want fewer, better-timed asks with a real decision attached, not more opportunities to comment. Asking also surfaces whether they are the right partner at all.",
      },
      {
        text: "Skip the review: without budget it is better not to ask than to ask badly.",
        move: "avoids the subject",
        feedback:
          "Honest about the constraint and it accepts the wrong constraint. The absence of a budget line is a fixable administrative fact, not a law. Designing the form without the people who use it is also a cost — it is just one paid by them later, in failed applications.",
      },
      {
        text: "Pay for the time, move the ask earlier, and say in advance what can still change.",
        move: "adapts the process",
        feedback:
          "This is the version that builds a partnership instead of consuming one. Paying signals that the expertise is expertise; saying what is still open prevents the worst outcome, which is people investing effort in a decision that was closed before they saw it. Report back afterwards on what their input changed.",
      },
    ],
    questions: [
      "What would a useful involvement look like to you, and when?",
      "What can still change as a result of this review?",
      "How are we paying for this time?",
    ],
    carry: "Take your next piece of engagement. Write down what can still change and how the time is being paid for.",
  },
];

const BY_ID = new Map(WORKPLACE_PRACTICES.map(practice => [practice.id, practice]));

/** The practice for an everyday-practice situation id, when one has been written. */
export function workplacePracticeFor(id: string): PracticeMoment | undefined {
  return BY_ID.get(id);
}
