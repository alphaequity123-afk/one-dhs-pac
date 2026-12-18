import type { Situation } from "./model.ts";

const resources = [
  { title: "Explore other situations in Culture Navigator", href: "/culture-navigator#culture-start" },
  { title: "Understanding into Action", href: "/understanding-into-action" },
];

export const DSD_RESISTANCE: Situation[] = [
  {
    id: "resistance-dsd-staff",
    equityPath: "staff",
    title: "Resistance to equity work · Staff",
    units: ["dsd"],
    theme: "organization",
    setting: "Booking by phone",
    summary: "You said the phone line solved the problem. Test your assumption and back a colleague who raised the concern.",
    dsd: "In this fictional disability services program, people choose a time for a planning appointment online. A colleague found that the form’s Confirm button can’t be reached with a keyboard. Someone said, “We already have a phone number.” You agreed, and the meeting moved on.",
    dhs: "In this fictional agency meeting, a colleague says people can’t confirm a planning appointment using only a keyboard. You agree that having a phone number solves the problem.",
    lenses: ["Whose evidence counts", "Acting as an ally", "Access to an appointment"],
    role: {
      staff: "You can check the booking steps and correct what you said in the meeting. Who can authorize a change if callers get stuck?",
      supervisors: "How could you give a staff member time to try a booking? If they run into trouble, who could you bring into the conversation?",
      management: "Listen for the moment staff need a decision from you. How could someone question a process you approved without risking their standing on the team?",
    },
    interpret: {
      observation: "The meeting notes say “Access resolved.” The instructions list a number for help. They don’t say what the person answering the call can do.",
      question: "What did you take for granted when you agreed?",
      options: [
        {
          text: "The person who answers can probably reserve an appointment.",
          reasoning: "abductive",
          coaching: "It might work that way. You could ask the person on the line, “Once I’ve picked a time, can you hold it for me and send confirmation?”",
        },
        {
          text: "The team wanted to shut down another conversation about equity.",
          reasoning: "abductive",
          coaching: "Moving on so quickly could feel dismissive. A colleague might also think the phone line works. You could ask, “Has anyone tried booking that way? What happened?”",
        },
        {
          text: "I knew where to call. I still need to find out how someone finishes booking.",
          open: true,
          coaching: "A practice call can help you find out. Whose word did you accept on the spot, and who did you expect to bring proof?",
        },
      ],
    },
    moments: [
      {
        observation: "Appointments open tomorrow. You have a few minutes with the person who answers the phone and can use a practice schedule with fictional details.",
        question: "What would you check together?",
        options: [
          {
            text: "Compare the number on the form with the number in the appointment letter.",
            reasoning: "deductive",
            outcome: "The numbers match. Both sets of instructions lead to the same phone line.",
            coaching: "You’ve checked where to call. One more question would help. “Could we try a booking together and see how I’d know the appointment is mine?”",
          },
          {
            text: "Try to reserve a time on the practice schedule without using the form.",
            reasoning: "deductive",
            outcome: "The call is answered. You choose an open time. The person on the line sends you a link to the same Confirm button.",
            coaching: "You can now describe the exact step that failed. “I said the phone line would work. I tried it and got sent back to the form. Can we test a way to finish the booking by phone?”",
          },
          {
            text: "Ask how often people call back after getting booking help.",
            reasoning: "abductive",
            outcome: "The person answering the line remembers few repeat calls and says most calls are short.",
            coaching: "A short call could mean someone booked quickly or gave up. What could you check together to see whether the caller got the time they chose?",
          },
        ],
      },
      {
        observation: "A team test confirms that callers get sent back to the form. The supervisor says, “I wish someone had said something sooner.” You remember the colleague who spoke up. They asked you to share only the test result.",
        question: "What would you say now?",
        options: [
          {
            text: "“I spoke too soon. The caller still has to use the form. Who can confirm bookings when appointments open tomorrow?”",
            reasoning: "deductive",
            outcome: "You correct your earlier comment. The supervisor agrees to find a scheduler and report back before appointments open. Your colleague’s name stays out of the discussion.",
            coaching: "You took responsibility for your part. Ask who will test the new arrangement and when. In a predominantly White workplace, a White ally can also ask peers, “Would we have taken this more seriously the first time if I’d said it?”",
          },
          {
            text: "“Let me get a clearer example for the next meeting so the team can see what happened.”",
            reasoning: "abductive",
            outcome: "The supervisor agrees to wait. Your colleague asks why a failed call and a keyboard test still aren’t enough to act on.",
            coaching: "Another example might help. What proof did the team ask for when you said the number would work? What would change the decision now?",
          },
          {
            text: "“Could you and I review the test privately before appointments open?”",
            reasoning: "abductive",
            outcome: "The supervisor takes the test result to scheduling. You don’t hear whether anyone has agreed to cover the line.",
            coaching: "If a private conversation feels safer, you can follow up there, too. “Who can confirm a time for callers tomorrow? Could I test it with them today?”",
          },
        ],
      },
      {
        observation: "The supervisor agrees to test phone booking again. Twice, the test disappears from the schedule while other checks stay in place. An equity practitioner asks for your help. Neither of you can assign coverage.",
        question: "How could you help get the test back on the schedule?",
        options: [
          {
            text: "Offer a short session on why accessible appointments matter.",
            reasoning: "abductive",
            outcome: "Several people ask for the session. The practitioner is given another task, and the schedule still has no time for a test.",
            coaching: "If the team already agrees the test matters, a conversation about time might help more. You could ask, “What would need to move so someone can make that call?”",
          },
          {
            text: "Compare schedules with a colleague and ask the manager about the missing test together.",
            reasoning: "inductive",
            outcome: "You compare the schedules together. The manager sees which checks stayed in place and agrees to decide on coverage before the next booking period.",
            coaching: "The pattern may point to an uneven standard. What could you check before drawing a conclusion? If someone threatens staff or asks them to hide a result, consider who can look into it safely and how little personal information they need.",
          },
          {
            text: "Offer to take the calls yourself until the team has time to test.",
            reasoning: "deductive",
            outcome: "You can answer questions, but your access only lets you view open times. You can’t reserve one.",
            coaching: "You can offer to test the fix while the supervisor handles staffing. “Who can set aside time to confirm bookings? I’d be glad to try a call with them.”",
          },
        ],
      },
    ],
    variation: "This time a caller gets an appointment by phone. Another person uses a communication device and asks to book in writing. How would you ask what works for them and check whether they can secure a time while slots are still open?",
    reflect: "I assumed ___. The evidence I need is ___. I can change ___ myself. For ___, I’ll ask ___ to decide. If raising it directly feels risky, I could use ___. Leave names and personal details out.",
    resources,
  },
  {
    id: "resistance-dsd-leadership",
    equityPath: "leadership",
    title: "Resistance to equity work · Leadership",
    units: ["dsd"],
    theme: "organization",
    setting: "Staffing the booking line",
    summary: "You reassigned the only person who can confirm bookings by phone. Decide what to protect before appointments fill and how staff can challenge your decision.",
    dsd: "In this fictional disability services program, you approved phone booking while the team fixes a form that fails a keyboard test. Yesterday you reassigned the only scheduler who can confirm appointments by phone to handle urgent referrals. You decide when to open the next set of appointments.",
    dhs: "In this fictional agency program, you decide when appointments open. You approved phone booking after the form failed a keyboard test, then moved the only scheduler who could confirm times by phone to urgent referrals.",
    lenses: ["Decision authority", "Competing demands", "Protecting staff who speak up"],
    role: {
      staff: "Consider what you would need from the person approving the schedule. You can describe a failed booking and ask who can change the decision.",
      supervisors: "Look for what you can change on the schedule and what needs a manager’s approval. How will you support a staff member who brings a concern to you?",
      management: "In this example, you decide when booking opens. What can wait so the team has time to test the form? Which result would change your decision?",
    },
    interpret: {
      observation: "A staff member says, “You signed off on phone booking, but nobody on the line can confirm a time.” Your first impulse is to explain how urgent the referrals are.",
      question: "What do you hear in the staff member’s concern?",
      options: [
        {
          text: "They’re questioning whether I care about access.",
          reasoning: "abductive",
          coaching: "It can be hard to hear that a decision you made left someone without a way to book. You might ask, “Thanks for telling me. Could you walk me through what happens when someone calls?”",
        },
        {
          text: "They may have missed the arrangement for covering the line.",
          reasoning: "abductive",
          coaching: "Someone else might be answering calls. Check who has permission to confirm an appointment and what other work that person is expected to do.",
        },
        {
          text: "I need to see what my staffing decision changed for someone trying to book.",
          open: true,
          coaching: "Ask to see a test from the first call through confirmation. Would you make time for that test if the problem affected every online booking?",
        },
      ],
    },
    moments: [
      {
        observation: "The scheduler confirms there is no backup. Online appointments usually fill in the first hour. The referral team can move routine reviews to the afternoon if you approve the change.",
        question: "How would you balance the work before booking opens?",
        options: [
          {
            text: "Have staff take messages and give the scheduler a list of callers at noon.",
            reasoning: "inductive",
            outcome: "Staff return every call by lunchtime. The last morning appointment went to an online booking hours earlier.",
            coaching: "A call back by noon may sound reasonable until you check what’s left by then. What choice did the caller have compared with someone who booked online?",
          },
          {
            text: "Ask the equity practitioner to arrange coverage while the scheduler handles referrals.",
            reasoning: "abductive",
            outcome: "The practitioner finds a willing colleague. The colleague can answer the phone but lacks permission to reserve a time.",
            coaching: "Your colleague is willing to help. Who can give them permission to book? It’s worth asking the practitioner, “Which decision do you need me to make before you can arrange coverage?”",
          },
          {
            text: "Move routine reviews, protect urgent referrals and return the scheduler to booking duty.",
            reasoning: "deductive",
            outcome: "The referral team keeps its urgent calls covered. The scheduler can confirm appointments by phone when the online slots open.",
            coaching: "Both teams need to know what changed and why. “I’ve moved the routine reviews so callers can choose from the same times. Can we try a booking before we open and check the referral backlog at noon?”",
          },
        ],
      },
      {
        observation: "For the next booking period, the scheduler is covering the line. You’re asked to sign off. The team tested the form with a mouse. A colleague suggests waiting until the end of the day to check keyboard and phone access.",
        question: "What would you authorize while the decision can still change?",
        options: [
          {
            text: "Approve the opening and review both routes at the end of the day.",
            reasoning: "deductive",
            outcome: "The scheduler confirmed bookings by phone. Someone who needed to book in writing still couldn’t confirm by keyboard. By the time the team finds out, the appointments are gone.",
            coaching: "An evening review could help the next person. What could you still do for someone who tried to book today? Who can reopen a time for them?",
          },
          {
            text: "Give the booking lead time to test both routes and authority to hold the opening.",
            reasoning: "deductive",
            outcome: "A tester still can’t confirm by keyboard. The scheduler completes a practice call with immediate confirmation. The lead holds the opening to arrange a written alternative for people who can’t use the phone.",
            coaching: "The team had room to act while people still had a choice of times. “Who can try booking in writing before I release the appointments? I’ll let you know this afternoon where the keyboard repair stands.”",
          },
          {
            text: "Open a few appointments online and invite staff to flag any problems.",
            reasoning: "abductive",
            outcome: "All the times go quickly. No one contacts the booking team. The team can’t tell who tried to book and stopped.",
            coaching: "People who got stuck may have left without a word. Could you hold some times open while the team checks which appointments people can choose and how long confirmation takes?",
          },
        ],
      },
      {
        observation: "A staff member shows you two earlier reviews. Both lost the keyboard finding after a senior sponsor asked for it to be removed. The staff member fears losing assignments. Your own staffing decision is part of the review.",
        question: "How would you look after the staff member while the review goes ahead?",
        options: [
          {
            text: "Ask the staff member to walk the sponsor through the test with you present.",
            reasoning: "abductive",
            outcome: "The staff member declines. You still have the records, but they’re now unsure whether they can ask for help privately.",
            coaching: "Your presence might help in some conversations. Here you could ask privately, “What are you worried might happen? I can raise the test result myself. Let’s talk about who may need to know.”",
          },
          {
            text: "Restore the finding in the current review and watch the next round of assignments.",
            reasoning: "inductive",
            outcome: "The current review includes the failed test. The same sponsor can still remove the finding, and staff have to come through you if it happens again.",
            coaching: "It’s worth checking why the same result disappeared twice. If someone may be hiding a finding or retaliating, who has authority to look into that independently of you and the sponsor?",
          },
          {
            text: "Keep the test result in the review and bring in someone authorized to look at both decisions independently.",
            reasoning: "deductive",
            outcome: "The reviewer receives the test records and can examine the changes independently. The staff member has a way to raise concerns without going through you or the sponsor.",
            coaching: "“Before you share more, let’s talk about who may need to know. I’ll follow up with you about your assignments on Friday.” You can act now to prevent harm and explain the booking decision to the team without sharing the person’s story.",
          },
        ],
      },
    ],
    variation: "This time a director controls the opening. You can assign staff but can’t hold appointments. What would you ask the director to decide before slots fill? Offer a workable way to preserve choice. If the director is involved in suppressing a finding, check which other authorized route is available.",
    reflect: "“I will protect ___ time and give ___ the authority to change ___. The decision can still change until ___. We’ll check whether people can ___, and I’ll report back by ___.”",
    resources,
  },
];
