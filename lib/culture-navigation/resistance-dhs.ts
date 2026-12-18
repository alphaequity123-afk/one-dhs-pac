import type { Situation } from "./model.ts";

const resources = [
  { title: "Observation and interpretation check", href: "/learn/leadership/development/observe-before-interpreting#work-tool" },
  { title: "Tools for your work", href: "/practice" },
];

export const DHS_RESISTANCE: Situation[] = [
  {
    id: "resistance-dhs-staff",
    equityPath: "staff",
    title: "Resistance to equity work · Staff",
    units: ["dhs"],
    theme: "organization",
    setting: "An agency notice",
    summary: "A colleague asks about a notice. You hear a request for more time. How could you revisit what you wrote and speak up without putting your colleague on the spot?",
    dsd: "In a fictional disability services program, families can comment on a proposal to end evening appointments. You summarize a colleague’s question about delivery dates as a request for more time.",
    dhs: "In a fictional DHS program, families can comment on a proposal to end evening appointments. You draft the summary for Friday’s decision. A colleague asks, “When did families get a notice they could read?” You write, “Requests for more time.”",
    lenses: ["What feels fair", "Whose word carries weight", "How to back a colleague"],
    role: {
      staff: "You can change your summary and bring a question to the meeting. Who can decide whether families still have a chance to respond?",
      supervisors: "How could you give the writer time to check the dates? Who could help if the deadline needs to change?",
      management: "Imagine bringing this news to someone who approved the schedule. What would you want to hear from them? How might you offer that support to your staff?",
    },
    interpret: {
      observation: "The mailing log shows one date. The notice lists Tuesday as the last day to comment. Your colleague has asked about the version people received.",
      question: "What did you read into the question?",
      options: [
        {
          text: "My colleague wants an exception for families who missed the deadline.",
          reasoning: "abductive",
          coaching: "It’s easy to hear a familiar request when you’re writing quickly. You could ask, “I wrote down ‘more time.’ Did I miss what you were asking about?”",
        },
        {
          text: "The mailing log settles it. Everyone had the same chance to respond.",
          reasoning: "deductive",
          coaching: "The log tells you when the mailing went out. You still need to know when someone could read the proposed change and how they could reply.",
        },
        {
          text: "I need to check which formats reached people and when.",
          open: true,
          coaching: "You might ask, “Can we check when the large-print copies arrived?” You can get the dates without asking anyone to name a family.",
        },
      ],
    },
    moments: [
      {
        observation: "The delivery team confirms that some families who requested large print received it on Wednesday. Comments closed on Tuesday. Your draft is due this afternoon.",
        question: "How would you revise the summary?",
        options: [
          {
            text: "Keep “Requests for more time” and add a note about large print.",
            reasoning: "abductive",
            outcome: "A reviewer skims the headings and groups this item with other requests for exceptions. They miss the delivery dates.",
            coaching: "If you had time to read just the heading, would you know to check whether families had any time to respond? A few words about when the notice arrived could help.",
          },
          {
            text: "Write, “Some large-print notices arrived Wednesday, after Tuesday’s deadline.” Ask who can reopen comments.",
            reasoning: "deductive",
            outcome: "The reviewer says, “I missed that. The program sponsor can reopen comments. Let’s ask today.”",
            coaching: "You’ve made room for a different conversation. You could say, “I misunderstood the question. What would give these families a chance to weigh in before Friday’s decision?”",
          },
          {
            text: "Leave the item out until you know how many families would have objected.",
            reasoning: "abductive",
            outcome: "The summary goes forward without the delivery dates. A reader takes the lack of objections as support for ending evening hours.",
            coaching: "Families might welcome the change, rely on evening hours or have another idea. How could you invite their views while there’s still time to act on them?",
          },
        ],
      },
      {
        observation: "You have time on the agenda before Friday. Your colleague says privately, “Please leave my name out. I’ve already raised this twice.”",
        question: "How could you use your time on the agenda?",
        options: [
          {
            text: "Offer your speaking time to the colleague who first noticed the problem.",
            reasoning: "deductive",
            outcome: "Your colleague declines. The chair moves on, and nobody asks for a decision on reopening comments.",
            coaching: "Offering the floor can feel supportive. Your colleague asked for privacy. You’ve checked the dates yourself, so you can say, “I found a problem with the timing. Can we look at it together?”",
          },
          {
            text: "Thank your colleague privately and suggest a session on accessible notices.",
            reasoning: "abductive",
            outcome: "The team agrees to a future session. Friday’s meeting still has no time set aside to consider the late notices.",
            coaching: "The session could help next time. Who could ask the sponsor to act on this mailing today? If speaking up feels risky, a trusted supervisor might take the dates forward for you.",
          },
          {
            text: "Share the dates without naming anyone. Ask, “Can we reopen comments before we decide on hours?”",
            reasoning: "inductive",
            outcome: "The chair puts the question to the sponsor. A manager accepts the same dates that your colleague had raised twice.",
            coaching: "Whose word carries weight here? In a predominantly White workplace, a White ally could ask peers, “What made these dates convincing today? Did we ask for more proof the first time?” That leaves names and guesses about motives out of it.",
          },
        ],
      },
    ],
    variation: "This time, a reviewer asks for the delivery log and says what would settle the question. Another reviewer twice removes the verified dates after agreeing to include them. What would you check in each case? If the omissions continue, who can review the record safely before Friday without asking your colleague to confront the reviewer?",
    reflect: "I assumed ___. The evidence I need is ___. I can change ___ myself. For ___, I’ll ask ___ to decide or use a safer route. Leave names and personal details out.",
    resources,
  },
  {
    id: "resistance-dhs-leadership",
    equityPath: "leadership",
    title: "Resistance to equity work · Leadership",
    units: ["dhs"],
    theme: "organization",
    setting: "Friday’s approval",
    summary: "An accessible notice arrived after comments closed. What could you put on hold so staff have time to listen and families still have a say in evening hours?",
    dsd: "In a fictional disability services program, you plan to end evening appointments on Friday. You can hold approval, and the program sponsor can reopen comments. A manager points to the identical deadlines on every notice.",
    dhs: "In a fictional DHS program, you plan to approve an end to evening appointments on Friday. You set the response deadline in the notice and can hold your approval. Only the program sponsor can reopen comments. A manager says, “We sent everyone the same deadline.”",
    lenses: ["When you feel defensive", "Who can decide", "Making time for staff", "Following up with families"],
    role: {
      staff: "Imagine you’re the leader making this decision. What would staff need to hear from you before they could tell families how their replies will be used?",
      supervisors: "What work could you cover for the person reviewing replies? Where would you need a manager’s help?",
      management: "You can hold approval and give staff time to review replies. What can wait? How will you check that families still have a say?",
    },
    interpret: {
      observation: "Some families received their requested large-print notice on Wednesday. The comment period ended Tuesday. You feel an urge to explain how carefully you chose the deadline.",
      question: "What does the timing tell you about your decision?",
      options: [
        {
          text: "Moving the deadline would be unfair to people who replied on time.",
          reasoning: "abductive",
          coaching: "It makes sense to care about people who met the deadline. You might also ask, “When a mailing went out late on another project, what did I do? Would I do the same here?”",
        },
        {
          text: "The manager is trying to keep families from influencing the schedule.",
          reasoning: "abductive",
          coaching: "The manager might be worried about covering evening hours. You can ask, “What would help you reconsider?” Families still need a chance to reply while you work that out.",
        },
        {
          text: "Some families had no time to respond. I need to find out what can still change.",
          open: true,
          coaching: "You can hold approval while you ask the sponsor, “What would it take to reopen comments long enough for families to consider the proposal and reply?”",
        },
      ],
    },
    moments: [
      {
        observation: "The team needs a staffing plan. The sponsor can meet today. An equity practitioner says, “I can review replies or finish the monthly summary this week. Which comes first?”",
        question: "How would you answer your colleague today?",
        options: [
          {
            text: "Approve the schedule Friday and ask the practitioner to recommend changes for the next cycle.",
            reasoning: "deductive",
            outcome: "The staffing plan goes out. The practitioner identifies a need for evening appointments after families have already lost those hours.",
            coaching: "Your team needs a plan, and signing it settles the question you asked families to consider. Which parts could you put in place now and still leave evening hours open for discussion?",
          },
          {
            text: "“The summary can wait. I’ll hold approval and ask the sponsor today to give families time to reply.”",
            reasoning: "deductive",
            outcome: "The sponsor agrees to reopen comments once families have a usable notice. The practitioner has time to bring replies to you while evening hours are still open for discussion.",
            coaching: "Your colleague now knows what can wait. Families deserve the same clarity. How would you tell them what they can still influence, how to reply and when they’ll hear back?",
          },
          {
            text: "Ask the practitioner to work out a new deadline with the sponsor and keep both assignments on schedule.",
            reasoning: "abductive",
            outcome: "The practitioner spends the afternoon seeking time with the sponsor. Nobody has agreed to cover the summary or to hold approval.",
            coaching: "Your colleague may need you to make the call. You could offer, “I’ll speak with the sponsor today. What can I shift so you have time to review the replies?”",
          },
        ],
      },
      {
        observation: "Try the decision again with approval on hold and comments reopened. In a practice call, staff accept a suggestion to keep one evening open. The test summary for your meeting shows only online replies.",
        question: "How would you check whether a phone reply can influence the decision?",
        options: [
          {
            text: "Ask the call team to report how many people reached a staff member.",
            reasoning: "abductive",
            outcome: "The report shows that staff answered every call. The test summary still leaves out the suggestion to keep one evening open.",
            coaching: "It helps to know someone picked up. Now you could ask, “Can you walk me through what happens to a caller’s suggestion after you hang up?”",
          },
          {
            text: "Ask the team to send callers a link so that all replies appear in one place.",
            reasoning: "abductive",
            outcome: "A caller says, “I called because I can’t use that form.” Staff have no other way to put the suggestion in front of you.",
            coaching: "One list may help your team. You could ask, “How can we include what this caller already told us without asking them to start over?”",
          },
          {
            text: "Ask a reviewer to include phone replies, test it together and tell families how their ideas shaped the plan.",
            reasoning: "deductive",
            outcome: "The reviewer spots a missing step and repeats the test. A real phone suggestion later leads the team to compare one evening a week with a daytime-only schedule.",
            coaching: "The practice call helped you catch the gap. Once you’ve set the test aside, what could you tell families about the suggestions you considered and why you kept or changed the hours?",
          },
        ],
      },
    ],
    variation: "This time the sponsor asks you to leave the late notices out of the summary. A staff member worries they’ll lose an assignment for speaking up. You could start with, “I won’t ask you to confront the sponsor. Let’s talk about what I can keep private and what I may need to share.” What harm can you prevent now? Who has authority to review the record independently of both you and the sponsor? When will you check back about the assignment?",
    reflect: "“I will protect ___ time and give ___ the authority to change ___. The decision can still change until ___. We’ll check whether people can ___, and I’ll report back by ___.”",
    resources,
  },
];
