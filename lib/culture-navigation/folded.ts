import type { Situation } from "./model.ts";

/**
 * Six situations first written for a separate simulator and folded into the Navigator (owner, 2026-12-04).
 * Each scene is told from the seat of the person doing the work; the role text says how each layer reads it.
 */
const PERSON_CENTERED = { title: "Community-Based Services Manual: Person-centered practices (policy summary)", href: "/r/community-based-services-manual-person-centered-practices-policy-summary" };
const INFORMED_CHOICE = { title: "Community-Based Services Manual: Guide to encouraging informed choice and discussing risk (policy summary)", href: "/r/community-based-services-manual-guide-to-encouraging-informed-choice-and-discuss" };
const LANGUAGE_ACCESS = { title: "Community-Based Services Manual: Limited English Proficiency program, interpreter and translation services (policy summary)", href: "/r/community-based-services-manual-limited-english-proficiency-program-interpreter" };
const USING_BRIEFS = { title: "Using Community Briefs Well: Questions, Not Descriptions", href: "/r/gc-using-community-briefs" };
const HONEST_INFLUENCE = { title: "Community Engagement With an Honest Account of Influence", href: "/r/community-engagement-with-an-honest-account-of-influence" };
const DIRECT_INDIRECT = { title: "Direct and indirect communication", href: "/r/dc-i33-direct-and-indirect-communication" };

export const FOLDED_SITUATIONS: Situation[] = [
  {
    id: "the-son-looks-to-his-mother", title: "The son looks to his mother", theme: "people", setting: "Support planning",
    summary: "A young man looks to his mother, and she answers for him. How can you hear what he wants and make room for the support he values?",
    dsd: "In a fictional support plan review, you ask a young man with a developmental disability what he’d like from his day program. His mother answers. The plan will shape how he spends his days for the next year.",
    dhs: "In a fictional service planning meeting, you ask a young man with a developmental disability what he’d like from his day program. His mother answers. The decisions you make together will shape his days for the next year.",
    lenses: ["How he likes to communicate", "Person-centered planning", "Family support"],
    role: {
      staff: "You’re helping with his plan. How would he like to share his ideas? Who would he like involved? If there’s a formal decision-making arrangement, check what it covers through your usual process.",
      supervisors: "A colleague is preparing for this meeting. What time or communication support could you help arrange so the young man can take part as he wishes?",
      management: "You decide how much time teams have for planning meetings and follow-up. What would you change if staff often run out of time before hearing from the person whose plan it is?",
    },
    interpret: { observation: "Twice you’ve asked what he’d like to do. Both times he looked at his mother and she answered.", question: "What do you make of that glance?", options: [
      { text: "His mother may be speaking over him.", reasoning: "abductive", coaching: "You want to make sure he has a chance to answer. You might ask, “How would you like your mother to help today, if at all?” Give him time to respond in his own way." },
      { text: "Maybe he likes to talk things over with her first.", reasoning: "abductive", coaching: "That could be how they usually decide. You can ask what works for them and whether he’d like to do it that way today." },
      { text: "He may want more time, pictures or a quieter room.", reasoning: "inductive", coaching: "He’s looked to her twice. A change of pace might help. You could offer a pause and ask him what would make it easier to share an idea." },
      { text: "I’d like to hear from him about what that glance means.", open: true, coaching: "A simple invitation leaves room for his answer. “I noticed you looked at your mom when I asked. How would you like to talk this through?”" },
    ] },
    moments: [
      { observation: "His mother has answered both times. You haven’t yet heard how the two of them usually make decisions.", question: "What would you try next?", options: [
        { text: "Ask him how they usually decide together and what would help him share his ideas today.", reasoning: "abductive", outcome: "His mother explains that he often checks with her first when he’s meeting someone new. He nods and says, “I can talk. I need more time.”", coaching: "He’s told you something you can act on now. You might say, “Take your time. I’m listening.” Before the next meeting, ask how he’d like to prepare." },
        { text: "Tell his mother that the answer needs to come from him, and turn your chair toward him.", reasoning: "abductive", outcome: "His mother goes quiet. The young man looks down and says, “Whatever she said.” The room feels tense.", coaching: "You wanted to hear his voice. The sudden shift may have put him on the spot. You could ask, “Did I rush you? How would you like to go on from here?”" },
        { text: "Accept his mother’s answer and move on. She’s supported him at every meeting.", reasoning: "deductive", basis: PERSON_CENTERED, outcome: "You start drafting the plan from his mother’s answers. He says nothing more.", coaching: "His mother’s experience matters, and the plan needs to reflect his wishes. If you haven’t heard them yet, leave the question open. A shorter follow-up with pictures and more time could give him another way to answer." },
      ] },
      { observation: "With more time, he says he’d like a job at the grocery store where his cousin works. His mother looks worried.", question: "How would you respond?", options: [
        { text: "Ask him what appeals to him about the store, then invite his mother to share her concern.", reasoning: "deductive", basis: INFORMED_CHOICE, outcome: "He likes the idea of earning money and seeing his cousin. His mother wonders how he’ll manage the bus ride.", coaching: "His goal gives you a place to start. The bus ride is something they can plan for together. How would he feel about trying the route with someone he chooses?" },
        { text: "Remind his mother that his own preference has to come first.", reasoning: "abductive", outcome: "His mother says, “So my opinion doesn’t count?” The young man looks uneasy.", coaching: "He may want his mother involved. You can check with him first. If he does, you might say to her, “I’d like to hear what concerns you. What could help him try the job he wants?”" },
        { text: "Suggest a more sheltered program for now because it seems safer.", reasoning: "deductive", basis: INFORMED_CHOICE, outcome: "The young man's face falls. He stops talking for the rest of the meeting.", coaching: "It’s natural to think about safety. What feels safest to you could take his preferred job off the table. What would he like to know about the work and the trip before he decides?" },
      ] },
      { observation: "You’re nearly out of time. He’s shared a goal and his mother has a concern. You haven’t written the plan yet.", question: "What would you like them to leave with?", options: [
        { text: "Summarize what each of them said, check that it is accurate, and agree who does what next.", reasoning: "inductive", outcome: "As you read back his goal, he adds, “I want to start in the spring.” You add that to the plan.", coaching: "That pause gave him another chance to shape the plan. You might ask, “What else should I add or change? How would you like to get your copy?”" },
        { text: "Thank them, and say the written plan will follow in a few days.", reasoning: "abductive", outcome: "They thank you and leave. You’re unsure who will follow up about the job.", coaching: "He may leave wondering who will take the next step. Before everyone goes, you could ask, “Who would you like to talk to about the job? How can I help?”" },
      ] },
    ],
    variation: "In another family, the young man answers right away. Later his mother tells you privately that she disagrees but didn’t want to undermine him. How could you listen to her concern, respect what she shared privately and ask him who he wants involved?",
    reflect: "Think of a plan you help write. Whose words are easiest to find in it? What could make the person’s own wishes clearer?",
    briefs: [
      { title: "Cambodian (Khmer) Minnesotans: disability and access", href: "/r/community-khmer--disability-and-access", note: "One question you might bring to the meeting is “Who would you like to help you think this through, if anyone?”" },
      { title: "Somali Minnesotans: disability and access", href: "/r/community-somali--disability-and-access", note: "The brief found no sources describing a role for clan or elders in disability decisions. The person can tell you who matters to them." },
    ],
    resources: [PERSON_CENTERED, INFORMED_CHOICE, USING_BRIEFS],
  },
  {
    id: "quiet-in-the-meeting", title: "Quiet in the meeting", theme: "team", setting: "Team meeting",
    summary: "A new colleague does thoughtful work in writing and rarely speaks in meetings. How does your team decide whose ideas it hears and who gets a chance to lead?",
    dsd: "On a fictional disability services team of eight, a colleague joined from a county role two months ago. Their written work is strong. They’ve said very little in the last three meetings.",
    dhs: "On a fictional human services program team of eight, a colleague joined from a county role two months ago. Their written work is strong. They’ve said very little in the last three meetings.",
    lenses: ["What silence might mean", "Different ways to contribute", "Feeling safe to speak"],
    role: {
      staff: "You’re a teammate. You can make room for others and suggest changes to the person who runs the meeting. That person decides how meetings work and who takes on each assignment.",
      supervisors: "You lead the meetings and meet individually with staff. What could you change together? Decisions about a person’s role or pay still follow your usual process.",
      management: "You oversee several teams. When a chance to lead comes up, whose work do supervisors notice? What would you like them to consider when choosing someone?",
    },
    interpret: { observation: "A newer team member has said almost nothing in three team meetings. When ideas are invited, the same two senior colleagues answer first.", question: "What might the silence mean?", options: [
      { text: "Maybe they’re losing interest in the work.", reasoning: "abductive", coaching: "The quality of their writing gives you another piece of the picture. You could ask, “How’s the work going for you? What would you like to do more of?”" },
      { text: "They may like time to think or prefer sharing ideas one on one.", reasoning: "inductive", coaching: "Their writing suggests that time to think could help. What might you ask privately about how they like to contribute?" },
      { text: "The pace may leave little room once the same two people jump in.", reasoning: "inductive", coaching: "You’ve noticed who goes first. Next time you could check how long the group pauses before settling on an idea. Is there time for a second thought?" },
      { text: "I’m curious about the meeting itself and how it feels to join in.", open: true, coaching: "You might pay attention to what happens when someone tries to speak. Later, ask your colleague privately, “What’s working for you in these meetings? What would you change?”" },
    ] },
    moments: [
      { observation: "This week the team needs ideas for managing the workload. A senior colleague answers first again. The newer team member is taking notes.", question: "What would you try?", options: [
        { text: "“Could we take a minute to write, then go around for one idea each? It’s fine to pass.”", reasoning: "inductive", outcome: "Your new colleague suggests a way to make it easier for counties to transfer work to the team. Two others build on it.", coaching: "A little time to think may have helped several people. You could ask how the pause felt and whether getting the question ahead of time would help too." },
        { text: "Say, “I’d love to hear from someone new,” and look toward your new colleague.", reasoning: "abductive", outcome: "Your colleague flushes and says, “I don’t have anything yet.” The senior colleague continues.", coaching: "You meant to include them. That moment in the spotlight might have felt like a test. A private check-in gives you a chance to ask how they’d like to join in next time." },
        { text: "Let the discussion run, trusting that people will speak when they are ready.", reasoning: "inductive", outcome: "The meeting ends with the same two voices shaping the plan.", coaching: "Waiting can be a way to show respect. After four meetings, you’ve also seen whose ideas shape the plan. What could you try to invite suggestions from people who need a little longer?" },
      ] },
      { observation: "After the meeting a senior colleague tells you privately, “They don’t seem very confident.”", question: "How would you respond?", options: [
        { text: "“What gave you that impression? I’ve seen some thoughtful work from them in writing.”", reasoning: "abductive", outcome: "The senior colleague pauses and says, “I haven’t seen their writing.”", coaching: "You’ve offered another way to see a colleague’s contribution. It may help to ask, “What do we need to know about their work that a meeting can’t tell us?”" },
        { text: "Agree that confidence matters, and suggest a presentation skills course.", reasoning: "abductive", outcome: "When the team discusses who could lead the next project, someone mentions confidence. The new colleague misses out.", coaching: "A course could help someone who wants to practice presenting. Before suggesting one, ask what the work calls for. Whose way of showing confidence feels most familiar to you?" },
        { text: "Thank them for raising it and move on to the next topic.", reasoning: "abductive", outcome: "The conversation ends. At the next meeting the same concern comes up again.", coaching: "You may have wanted time to think. You can still come back to it. “I’ve been thinking about what you said. Can I ask what you noticed?”" },
      ] },
      { observation: "A project is coming up that would give someone a chance to lead. Usually the first person to speak up gets the assignment.", question: "What would you suggest to the person choosing the lead?", options: [
        { text: "Explain what the project needs, welcome interest in writing or in person and consider examples of each person’s work.", reasoning: "inductive", outcome: "The new colleague writes to express interest, shares an example from their county role and gets the assignment.", coaching: "Being quick to volunteer may have given some people an advantage. What did you learn by asking for examples of people’s work? Who else might welcome an invitation next time?" },
        { text: "Choose the senior colleague who often speaks up and has led similar projects.", reasoning: "inductive", outcome: "The project goes smoothly. Your newer colleague starts looking for work elsewhere.", coaching: "Experience matters. If the same people usually lead, others may have little chance to build it. How could you invite someone to try a smaller part of the next project?" },
      ] },
    ],
    variation: "This time your colleague tells you they’re comfortable listening in meetings and prefer to share ideas in writing. Their work is excellent. When could the team review written suggestions so they count before a decision is made? What would you ask your colleague about that plan?",
    reflect: "When has someone changed your thinking outside a meeting? How did their idea make its way into the team’s decision?",
    resources: [{ title: "Building psychological safety on teams", href: "/r/dc-l74-building-psychological-safety-on-teams" }, DIRECT_INDIRECT, { title: "Leadership development", href: "/learn/leadership" }],
  },
  {
    id: "the-caller-who-said-yes", title: "The caller who said yes", theme: "people", setting: "Eligibility call", units: ["dhs"],
    summary: "A caller said yes when you asked if she knew what to send. Two weeks later, the paperwork hasn’t arrived. How could you find out what would help?",
    dsd: "On a fictional disability services call, you ask through an interpreter if the caller knows which documents to send. She says yes. Two weeks pass without any documents. In this example, the request is due to close in ten days.",
    dhs: "On a fictional Medical Assistance renewal call, you ask through an interpreter if the caller knows which documents to send. She says yes. Two weeks pass without any documents. In this example, the renewal is due to close in ten days.",
    lenses: ["Working with interpreters", "Checking your explanation", "What might be in the way"],
    role: {
      staff: "You handle renewal calls. You can find out what’s been difficult and explain the options in plain language. The program decides which documents count, so check before promising an alternative.",
      supervisors: "You help staff prepare for calls. What would give them time to listen, explain the options and work with an interpreter?",
      management: "You oversee renewals. Where could you make a difference by changing the notice, allowing more time for calls or making it easier to arrange an interpreter?",
    },
    interpret: { observation: "On the first call, she answered yes to every question, including whether she knew which documents to send. You haven’t received them.", question: "What might explain the delay?", options: [
      { text: "Maybe the renewal isn’t a priority for her.", reasoning: "abductive", coaching: "You may be thinking about the deadline. A question like “How did it go when you tried to get those papers?” could tell you more about what the last two weeks were like for her." },
      { text: "She may have been letting me know she was listening.", reasoning: "abductive", coaching: "A yes can mean several things in any language. You could check what came across by asking her to walk you through the next step." },
      { text: "Some of the program terms may have been hard to interpret.", reasoning: "abductive", coaching: "A familiar term at work can be hard to explain in any language. You could ask the interpreter which words need clarification and give the caller an example." },
      { text: "I’d like to ask how it went after the call. It could be the notice, the words or getting copies.", open: true, coaching: "A broad question gives her room to tell you what mattered. If it helps, you can ask about one step at a time, from reading the notice to finding a way to send the papers." },
    ] },
    moments: [
      { observation: "You’ve reached the caller again with an interpreter on the line. You still don’t know what happened after the first call.", question: "How would you begin?", options: [
        { text: "“I’m calling about your renewal. How did it go when you tried to get the documents?”", reasoning: "abductive", outcome: "After a pause, she explains that her employer pays her in cash. She has no pay stubs and thought those were the only documents she could send.", coaching: "The pause gave her room to explain. On another call, it may take longer. You can ask one short question at a time and leave room for the interpreter to finish each exchange." },
        { text: "Read through the document list slowly and ask, “Does that make sense?”", reasoning: "abductive", outcome: "She says yes again. You’re still unsure which documents she has.", coaching: "Slowing down can help, and a different question may help even more. You could ask, “Which of these papers do you already have?”" },
        { text: "Open with the deadline. “There are ten days left before your renewal closes.”", reasoning: "inductive", outcome: "Her voice tightens. The interpreter relays, “I’m trying.” The call ends quickly.", coaching: "The date matters. Hearing it first may add to the pressure she’s feeling. You can ask what’s been hard, explain the time left and work out a plan together." },
      ] },
      { observation: "You learn that her employer pays her in cash. She has no pay stubs and thinks they’re the only way to show what she earns.", question: "What would you offer?", options: [
        { text: "Check which documents the program accepts and explain the alternatives in plain language with the interpreter.", reasoning: "inductive", outcome: "In this example, the program accepts an employer statement. The interpreter asks for a clearer explanation. “A letter from your employer saying how much you earn” makes sense to the caller. She can get one.", coaching: "A few familiar words can make a big difference. You could check with the caller, “What would you like me to go over about the letter?” Confirm what the program accepts for her situation." },
        { text: "Tell her the renewal needs pay stubs and can’t go ahead without them.", reasoning: "deductive", outcome: "She says she can’t get pay stubs. In this version, the renewal closes.", coaching: "You know what she thought she needed. Whether the program accepts other documents is still worth checking. “Let me find out what else you can send” gives you time to confirm the options before she gives up." },
        { text: "Suggest a community organization that helps families with paperwork.", reasoning: "abductive", outcome: "She thanks you and asks, “Who would I call? What should I ask them for?”", coaching: "You may be able to answer her question on this call. If she’d like more help, you could offer a specific contact and explain what to ask for." },
      ] },
      { observation: "Imagine she’s learned that a letter from her employer could work. You have a few minutes left.", question: "How would you close the call?", options: [
        { text: "“I want to be sure I explained it clearly. What will you send, and when?” Offer a way to call back.", reasoning: "inductive", outcome: "She describes the letter and when she’ll send it. Four days later, it arrives.", coaching: "You gave her a chance to check your explanation. A short written reminder in her language may help too, if available. What format would she find useful?" },
        { text: "Ask whether she has any other questions, then thank her and end the call.", reasoning: "abductive", outcome: "She says, “No, thank you.” You hang up wondering whether she knows when to send the letter.", coaching: "She may have no questions and still be uncertain about the timing. Before you end the call, you could ask, “Would it help to go over the dates together?”" },
      ] },
    ],
    variation: "Another caller knows exactly what to send. She’s working double shifts and hasn’t been able to get to a copier. What could you ask about her schedule? Which ways of sending documents could you check with the program before offering them?",
    reflect: "Think of a time you heard yes and moved on. What could you ask next to see how well you explained the next step?",
    briefs: [
      { title: "Burmese Minnesota: disability and access", href: "/r/community-burmese--disability-and-access", note: "Long waits, difficulty establishing eligibility and trouble getting an interpreter can all slow things down. Which part of the process would you ask about first?" },
      { title: "Karen Minnesotans: disability and access", href: "/r/community-karen--disability-and-access", note: "You could ask the caller and interpreter which words they use. If a translation is available, would the caller find it helpful in writing or prefer to talk it through?" },
      { title: "Cuban Minnesota: disability and access", href: "/r/community-cuban--disability-and-access", note: "A person may still want help even when a step goes unfinished. How might hours, cost, language or agency rules affect what they can do?" },
    ],
    resources: [LANGUAGE_ACCESS, USING_BRIEFS, { title: "Tools for your work", href: "/learn/tools" }],
  },
  {
    id: "the-quiet-listening-session", title: "The quiet listening session", theme: "community", setting: "Community listening session",
    summary: "Thirty people come to a listening session and very few speak. What could you learn from your community partners before you describe the meeting to others?",
    dsd: "A fictional disability services team invites people to discuss a proposed change to a service. Thirty come. Only a few speak. Your team has three weeks to summarize what it heard.",
    dhs: "A fictional human services team proposes a change to a service families use across the state. Thirty people come to discuss it. Only a few speak. Your team has three weeks to summarize what it heard.",
    lenses: ["Working with community partners", "Trust and past experiences", "What people can influence"],
    role: {
      staff: "You helped plan the session. You can ask partners what they noticed and plan the next conversation together. Who can tell you which decisions people can still influence?",
      supervisors: "Your team has three weeks. How could you give staff time to follow up with partners? Who can help you explain what’s still open for discussion?",
      management: "You asked for the summary and decide what can still change. How will you support partners’ time, explain what’s open and let people know how their ideas shaped your decision?",
    },
    interpret: { observation: "Thirty people came to the session. Almost no one spoke, and the few comments were brief and polite.", question: "What might be going on?", options: [
      { text: "Maybe people are comfortable with the change.", reasoning: "abductive", coaching: "When you hope a proposal will work, quiet can feel reassuring. How might you check whether people support the change before you put that in a summary?" },
      { text: "People may wonder if speaking up will help or worry about what could happen if they do.", reasoning: "inductive", coaching: "Earlier experiences can shape how a new invitation feels. You might ask a partner, “What did people hear back the last time they came?”" },
      { text: "The room, the microphone, the timing or the language may have made it hard to join in.", reasoning: "abductive", coaching: "A change in format could make a difference. What would you ask participants about how they’d prefer to share their thoughts?" },
      { text: "I’d like to hear how the session felt to the people who came and to the partners who helped.", open: true, coaching: "You could ask, “What felt useful today? Was there something you wanted to say and didn’t get a chance to?” People may want different ways to respond." },
    ] },
    moments: [
      { observation: "After the session, a community partner who helped with outreach stays behind to stack chairs.", question: "What would you ask?", options: [
        { text: "“Thanks for helping bring people together. What did you notice? What might make it easier to join in next time?”", reasoning: "abductive", outcome: "The partner says several people came last year and never heard what happened. Some worry that speaking up could affect their services.", coaching: "Your partner has given you something important to follow up on. Others may see things differently. How could you invite people to share concerns privately and explain who would see their comments?" },
        { text: "“Did you get the sense people generally support the change?”", reasoning: "abductive", outcome: "The partner pauses. “Hard to say. I only spoke to a few people.”", coaching: "It can be hard to speak for a roomful of people. You could ask about one thing your partner saw or heard and let them tell you what stood out." },
        { text: "Thank the partner for their work and say you’re pleased so many people came.", reasoning: "abductive", outcome: "The partner looks surprised and leaves. Your next email goes unanswered.", coaching: "Your thanks may have sounded like you were satisfied with the conversation, too. You could ask, “I’m glad people came, and I’m wondering why it was so quiet. What did I miss?”" },
      ] },
      { observation: "You’re planning another conversation. Some decisions are final. People who shared ideas last year still haven’t heard how the team used those ideas.", question: "What would you do before asking people to come back?", options: [
        { text: "Find out what happened to last year’s suggestions. Explain what’s decided and what people can still influence.", reasoning: "deductive", basis: HONEST_INFLUENCE, outcome: "People ask pointed questions at the next session. Several share experiences. Your partner says, “This felt different.”", coaching: "People are giving you their time again. A specific example of what changed last year, or why a suggestion didn’t go ahead, helps them decide how they want to contribute now." },
        { text: "Reassure people that everything they share will shape the final policy.", reasoning: "deductive", outcome: "More people speak. When the policy comes out, one asks, “Why did you invite me to discuss a decision you’d already made?”", coaching: "You wanted people to know they matter. Some decisions were final before you met. What could you say now about where their ideas still have a chance to make a difference?" },
        { text: "Keep the same format and send extra reminders to encourage more people to come.", reasoning: "abductive", outcome: "Attendance is similar. The room is quiet again.", coaching: "A reminder might help someone who missed the date. What about the people who came and stayed quiet? You could ask partners about smaller groups, phone calls or a place people already know." },
      ] },
      { observation: "It’s time to send your summary to the people making the decision.", question: "How would you describe what you heard?", options: [
        { text: "Describe the views people shared, whose perspectives may be missing and how you’ll follow up. Leave out identifying details.", reasoning: "inductive", outcome: "The team agrees to send participants a short update before it settles on the final policy.", coaching: "You can describe themes across the conversations while leaving room for other views. You might ask your partner to review the draft. “What are we missing? Is there anything we’ve misunderstood?”" },
        { text: "Say that the community generally supports the change because few people raised concerns.", reasoning: "abductive", outcome: "The policy moves forward. Months later, families raise concerns no one had written down.", coaching: "A quiet room can leave you with very little to go on. How would your summary read if you included only the views you could confirm from people’s own words?" },
      ] },
    ],
    variation: "In another region people speak up right away. Several disagree sharply with the proposal. What concerns would you want to capture in their own words? How would you check that you understood them and let them know what happened next?",
    reflect: "When you last asked for input, did the people who gave it hear what happened next?",
    briefs: [
      { title: "Minnesota culture: disability and access", href: "/r/community-minnesota--disability-and-access", note: "Past experiences with state institutions can shape trust. You might ask partners what people remember about earlier invitations to speak." },
      { title: "African American and Black Minnesotans: disability and access", href: "/r/community-african-american--disability-and-access", note: "Some survey participants described mistrust as a barrier. How would you explain what information you’ll share, who will receive it and why?" },
    ],
    resources: [HONEST_INFLUENCE, { title: "Community Partnership that Can Influence a Decision", href: "/r/community-partnership-that-can-influence-a-decision" }, { title: "Community briefs and preparation", href: "/minnesota-communities" }],
  },
  {
    id: "the-blunt-email", title: "The blunt email", theme: "team", setting: "Working with a colleague",
    summary: "A colleague’s short reply stings. They’ve also raised a concern about your draft. How could you look into it and find a way to work well together?",
    dsd: "In a fictional DSD project, you’ve drafted guidance for partners. A colleague on another team writes, “This won’t work. Section 3 contradicts the statute. Fix before Friday.” It’s the first time you’ve worked together.",
    dhs: "In a fictional DHS project, you’ve drafted program guidance. A colleague on another team writes, “This won’t work. Section 3 contradicts the statute. Fix before Friday.” It’s the first time you’ve worked together.",
    lenses: ["How a message lands", "Checking a concern", "Working through tension"],
    role: {
      staff: "You wrote the draft. You can check the concern and decide how to respond. The final wording of section 3 still goes through the usual review.",
      supervisors: "A teammate brings you an email that upset them. How could you listen to what bothered them and help them decide what needs attention first?",
      management: "You’re sponsoring the guidance. Both teams need time to review it together. What expectations about feedback and deadlines would help them do that?",
    },
    interpret: { observation: "The email gets straight to the concern about section 3. There’s no greeting, explanation or signature.", question: "What’s your first impression?", options: [
      { text: "It feels like they’re dismissing my work.", reasoning: "abductive", coaching: "A reply that short can sting, especially after you’ve put care into a draft. You can take a moment before you respond. What part of their concern could you check today?" },
      { text: "They may prefer short, direct messages.", reasoning: "inductive", coaching: "Brief replies can be a familiar way of working on some teams. You could ask this colleague how they like to handle feedback when a question needs discussion." },
      { text: "They might be up against a deadline too.", reasoning: "abductive", coaching: "A busy week could explain the hurry. You can check what they need by Friday while you look into section 3." },
      { text: "I’d like to check the concern about section 3 and learn more about how they work.", open: true, coaching: "You can take the concern seriously while you’re still sorting out how the message felt. What would you want to ask about the passage they flagged?" },
    ] },
    moments: [
      { observation: "You’ve read the message twice. It still bothers you. You haven’t compared section 3 with the statute yet.", question: "What would you do first?", options: [
        { text: "Compare section 3 with the statute. Thank them for flagging it and ask about the wording.", reasoning: "deductive", outcome: "You find a problem in one sentence. Your colleague replies, “That’s the one. Happy to look again.”", coaching: "You’ve found something specific to work on together. “Thanks for catching that. Does this revision address your concern?” If the meaning is still unclear, the usual review can help resolve it." },
        { text: "Forward the email to a teammate and ask, “Does this sound rude to you?”", reasoning: "abductive", outcome: "Your teammate replies with a laughing emoji. Later the message circulates and the colleague who wrote it hears about it.", coaching: "It’s understandable to want a second opinion. You might ask for help with your own reply without passing along the email. If it has already circulated, what could you do to repair trust?" },
        { text: "Ask for a more respectful tone and say you’ll look at section 3 later.", reasoning: "abductive", outcome: "They write back, “I was trying to be efficient.” Another day goes by before anyone looks at section 3.", coaching: "It’s fair to say how a message landed. You might ask, “Can we look at that sentence together? I’d also like to talk about how we give each other feedback.”" },
      ] },
      { observation: "Section 3 is fixed. Another passage could use a second look. You still feel a little uneasy about working together.", question: "How would you ask for their input?", options: [
        { text: "Call to thank them for the catch and ask how they like to give and receive feedback.", reasoning: "abductive", outcome: "They say they write short emails when they’re busy and prefer a call for complex questions. You sort out the other passage in ten minutes.", coaching: "You’ve learned what helps them. What might you ask for in return? “A brief note about why a change matters helps me make the edit. Would that work for you?”" },
        { text: "Send a detailed email with the full background, three options and the trade-offs.", reasoning: "abductive", outcome: "They write back, “Option 2.” You still need to explain the choice in your draft.", coaching: "The detail may have helped them choose. A narrower question could help you understand why. “What makes the second option work better here? I’m happy to talk it through.”" },
        { text: "Leave it for now. An awkward conversation might make a busy week harder.", reasoning: "abductive", outcome: "The next time you need a review, a week passes before you hear back.", coaching: "A delay could have several explanations. You can check in without guessing why. “Is there a better time or way for me to send these questions?”" },
      ] },
      { observation: "A teammate will work with this colleague next month. They ask, “What’s it like working with them?”", question: "What would you say?", options: [
        { text: "“They caught something important in my draft. I’d suggest asking if a call would help with the tricky parts.”", reasoning: "inductive", outcome: "Your teammate suggests a call. The two agree on a time and work through the questions together.", coaching: "You shared a specific experience and gave your teammate a way to start. A call may work well for one project. Your teammate can ask what would help with this one." },
        { text: "“They can be difficult over email. I’d be ready for a blunt reply.”", reasoning: "inductive", outcome: "Your teammate starts the project cautiously, reading each short message as a sign of tension.", coaching: "You may want to spare a teammate the surprise you felt. A specific example lets them form their own impression. You could offer, “Their first message was brief. It helped to ask about the sentence they flagged.”" },
      ] },
    ],
    variation: "A different colleague sends the same short email. On the phone they apologize and mention a family emergency. How would you respond with care, protect their privacy and check who can help with the draft before Friday?",
    reflect: "Whose way of communicating do you find hardest to read? What would you like to ask them?",
    resources: [DIRECT_INDIRECT, { title: "Intercultural conflict styles", href: "/r/dc-i72-intercultural-conflict-styles" }, { title: "Direct and indirect approaches to conflict", href: "/r/dc-i73-direct-and-indirect-approaches-to-conflict" }],
  },
  {
    id: "who-speaks-at-the-visit", title: "Who speaks at the visit", theme: "people", setting: "Licensing visit",
    summary: "A relative answers most of your questions during a licensing visit. How can you clarify his role and hear directly from the license holder and the people who live there?",
    dsd: "On a fictional licensing visit, you meet the license holder at an adult foster care home where two adults with disabilities live. She’s held the license for three years. Her father-in-law answers most of your questions, though his name isn’t on the license.",
    dhs: "On a fictional routine visit as a licensor, you meet the license holder at an adult foster care home where two adults live. She’s held the license for three years. Her father-in-law answers most of your questions, though his name isn’t on the license.",
    lenses: ["Hearing from each person", "Family roles", "Fair process"],
    role: {
      staff: "You’re conducting the visit or helping prepare for it. You can explain why you’re asking each question and offer time to talk privately. Findings and follow-up still go through the licensing process.",
      supervisors: "You review visit notes with staff. What would help a colleague describe what they saw and heard, especially when a question is still open?",
      management: "You decide how staff plan visits and write up what they learn. Does the schedule give each person time to talk? Where would you find their own words in the notes?",
    },
    interpret: { observation: "The license holder’s father-in-law answers most questions. His name isn’t on the license. She’s said very little.", question: "What might be happening?", options: [
      { text: "I wonder if they’re keeping something from me.", reasoning: "abductive", coaching: "You may want to look more closely at who does the work. A useful place to start is to ask the license holder to walk you through a typical day." },
      { text: "He may be doing some of the work I expected her to do.", reasoning: "abductive", coaching: "That could matter for the visit. What would you ask each of them about the work they do and who takes responsibility for it?" },
      { text: "She may feel nervous or prefer to have someone help her answer.", reasoning: "abductive", coaching: "A visit can feel stressful. You might offer a choice about where to sit or a chance to speak privately. How would she like to go through the questions?" },
      { text: "I’d like to ask each of them about their role and hear from the people who live here.", open: true, coaching: "You can explain why you want to hear from each person. That gives the family a chance to describe who does what and residents a chance to tell you about daily life." },
    ] },
    moments: [
      { observation: "Her father-in-law answers a question about medication records. You haven’t yet asked the license holder directly.", question: "What would you do next?", options: [
        { text: "Thank him and turn to her. “I’d like to hear from you as the license holder. Could you show me how you handle the records?”", reasoning: "deductive", outcome: "She walks you through the records. Her father-in-law nods. She explains that he helps with maintenance and often speaks for the family during visits from officials.", coaching: "You explained why her account matters and gave her room to answer. At the start of a visit, a brief word about who you’ll need to hear from can help everyone know what to expect." },
        { text: "Write in your notes that the license holder didn’t answer the question about medication records.", reasoning: "abductive", outcome: "A supervisor reading the note wonders if she declined to answer. She never had the chance.", coaching: "A few missing words can change how someone reads the note. You could write, “Her father-in-law answered before I asked her directly.” When could you return to the question with her?" },
        { text: "Keep asking her father-in-law about the records because he seems familiar with them.", reasoning: "deductive", outcome: "You have a detailed account from him and still haven’t heard how she handles the records.", coaching: "His experience may help. She holds the license, and you still need her account. You might turn to her and say, “Could you walk me through the last entry?”" },
      ] },
      { observation: "One of the two people who live here is in the next room. You haven’t spoken with her yet.", question: "How would you invite her to talk?", options: [
        { text: "Offer to talk privately. Ask how she’d like to communicate, who she wants with her and what life here is like.", reasoning: "abductive", outcome: "She asks to have her sister on the phone. She says she likes the home and would love to get out into the community more often.", coaching: "She’s told you what’s going well and what she’d like to change. You might ask, “What would you like to do more often?” The other person who lives here may prefer a different way to talk." },
        { text: "Ask the license holder how the resident is doing. They see each other every day.", reasoning: "abductive", outcome: "The license holder says everything is fine. You still haven’t heard from the person who lives here.", coaching: "The license holder can describe what she sees. The person who lives here may have something else in mind. What would help you ask her directly?" },
        { text: "Talk with her in the familiar surroundings of the living room while the family is there.", reasoning: "inductive", outcome: "She says everything is fine, glancing at the license holder.", coaching: "She may feel comfortable with the family nearby or want more privacy. A glance alone tells you very little. You could offer time to talk privately and ask whom she’d like to include." },
      ] },
      { observation: "As you write your notes, imagine you’ve heard from both the license holder and a resident. The license holder explained that her father-in-law helps with maintenance.", question: "What would help the next person reading your notes?", options: [
        { text: "Describe what you saw, who said what, who was present and how each person described their role.", reasoning: "abductive", outcome: "Your supervisor can follow how you reached your conclusions and see which questions still need an answer.", coaching: "A detail such as who was present can help someone understand the conversation. If you’re still unsure about a responsibility, what would you want to check at the next contact?" },
        { text: "Write that the family seemed evasive so the next licensor knows to look closely.", reasoning: "abductive", outcome: "The next licensor arrives expecting the family to hold something back.", coaching: "The word “evasive” could shape the next visit. What can you describe directly? You could start with who answered, then include the explanation you heard and any questions you still need to check." },
      ] },
    ],
    variation: "In another home, the license holder answers every question and a resident is eager to talk. How could you make time for both? What would you ask each resident about privacy, communication and the support they’d like?",
    reflect: "Whose account do you usually hear first? How might you make space for someone whose experience is harder to hear?",
    briefs: [
      { title: "Cambodian (Khmer) Minnesotans: disability and access", href: "/r/community-khmer--disability-and-access", note: "A question you might bring to the visit is “Who would you like to have with you, if anyone?”" },
      { title: "Vietnamese Minnesotans: disability and access", href: "/r/community-vietnamese--disability-and-access", note: "The sources in this brief say little about how families make disability-related decisions. The person you’re visiting can tell you who they’d like to involve." },
    ],
    resources: [PERSON_CENTERED, USING_BRIEFS, { title: "Tools for your work", href: "/learn/tools" }],
  },
];
