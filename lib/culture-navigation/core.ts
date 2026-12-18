import type { Situation } from "./model.ts";

/** The first three authored situations: priorities, opportunity, and a planning conversation. */
export const CORE_SITUATIONS: Situation[] = [
  {
    id: "priorities-and-capacity", title: "What can wait when the team is stretched?", theme: "organization", setting: "Team workload",
    summary: "A new assignment comes in, and two colleagues start missing learning sessions. How could you find out what’s changed and help the team make time?",
    dsd: "A fictional DSD team has been asked to update guidance for partners. The same staff answer questions about disability services and prepare materials in the formats people request.",
    dhs: "A fictional DHS team has been asked to change how people request a service. The same staff handle current requests and prepare materials in the formats people need.",
    lenses: ["Time for accessible materials", "Who can change a deadline", "Hearing from colleagues"],
    role: {
      staff: "You know which parts of your work take time. What could you show your supervisor to help them see where you need a decision about priorities?",
      supervisors: "You can rearrange daily assignments. What could you move now, and where would you need a manager’s help with deadlines or staffing?",
      management: "You asked the team to take on this work. What could you simplify, put on hold or stop so people have time to do it well?",
    },
    interpret: { observation: "The team heard about the new work last week. Since then, two colleagues who usually come to staff learning sessions have missed both meetings.", question: "What’s your first thought about why they missed the sessions?", options: [
      { text: "They’ve lost interest in the sessions.", reasoning: "abductive", coaching: "Interests can change. You might ask each person privately, “Are these sessions still useful to you?”" },
      { text: "The new assignment has taken up the time they used to have.", reasoning: "abductive", coaching: "The timing gives you a reason to check. What landed on each person’s calendar that week? The new work might have affected them quite differently." },
      { text: "Something about the sessions may have changed.", reasoning: "abductive", coaching: "A different start time or a change in how people join could make it harder to attend. It’s worth asking what worked well before." },
      { text: "I’d like to hear from each of them before I draw a conclusion.", open: true, coaching: "A quiet invitation gives each colleague room to say as much as they like. You could ask, “I missed seeing you there. How have things been going this week?”" },
    ] },
    moments: [
      { observation: "The next session is coming up. You haven’t heard from either colleague about what got in the way.", question: "How would you approach them?", options: [
        { text: "Ask each person what’s on their plate and what would help.", reasoning: "abductive", outcome: "One colleague has two deadlines on the same day. The other says the new meeting time conflicts with a standing appointment.", coaching: "One person may need help sorting out deadlines. The other might simply need a different time. You could ask each of them, “Would it help if I raised that with the team?”" },
        { text: "Send everyone a friendly reminder about the next session.", reasoning: "abductive", outcome: "One colleague thanks you for the reminder and says they still can’t come. You don’t hear back from the other.", coaching: "A reminder can help someone who lost track of the date. If the difficulty is getting there, how could you ask about time, workload or access without putting anyone on the spot?" },
        { text: "Give them space to come back if they’re interested again.", reasoning: "abductive", outcome: "The schedule stays as it is. Later a colleague says, “I wanted to come. I had two things due that afternoon.”", coaching: "You may have wanted to spare someone the pressure to attend. There’s still time to ask, “Would you like to look at those deadlines together?”" },
      ] },
      { observation: "The team compares calendars. Several deadlines overlap, and staff still need time to prepare accessible materials. No one else is available to help yet.", question: "What would you suggest at the team meeting?", options: [
        { text: "Lay out what could change and ask who can make the call.", reasoning: "deductive", outcome: "The manager considers doing the work in stages, moving another deadline or arranging help. They ask who would have to wait under each plan.", coaching: "A useful reply would name the effect on staff and on people waiting for a service. “If we do this in stages, can we have each part ready in all the requested formats at the same time?”" },
        { text: "Ask whether everyone could fit in a little more this week.", reasoning: "deductive", outcome: "One colleague offers an extra hour. Another is already covering calls. The deadlines still overlap.", coaching: "It’s worth asking who can consistently spare that time. The manager still has a choice to make. “We have an extra hour and two deadlines. Which one can move?”" },
        { text: "Put the new work on hold so staff can finish what’s due.", reasoning: "deductive", outcome: "The team gets some time back. A partner hears two different dates because the manager and the team haven’t agreed on a change.", coaching: "A pause could give staff the time they need. Who can approve it, and who will make sure partners hear the same date?" },
      ] },
      { observation: "The manager agrees to do the work in stages and keep time for accessible materials. A colleague says, “I’m still worried about next week.”", question: "How would you respond?", options: [
        { text: "“Would it help to look at next week together and check back after the first deadline?”", reasoning: "inductive", outcome: "You spot a day when the same person is due to take calls and prepare materials. The supervisor agrees to look for coverage and follow up tomorrow.", coaching: "A lighter week on paper can still leave one person stretched. At the check-in, you could ask whether the coverage came through and what still needs to change." },
        { text: "“I’ll send everyone the new dates so you can plan around them.”", reasoning: "deductive", outcome: "People know the new dates. Your colleague still has a scheduling conflict and is unsure whom to tell.", coaching: "There’s room in that message for an invitation. “If two assignments still overlap, can you bring them to me today? I’ll follow up with the manager.”" },
      ] },
    ],
    variation: "This time the team has to meet a deadline set outside the program. You still have a say in how the work gets done. Who could help you check which changes would save time and keep the materials accessible?",
    reflect: "When a new request lands on your desk, what would you like to be able to ask about the work already there?",
    resources: [{ title: "Your work: role-specific resources", href: "/work" }, { title: "Leadership development", href: "/learn/leadership" }, { title: "Research: opportunity at work", href: "/research-and-evidence/racioethnic-equity" }],
  },
  {
    id: "opportunity-and-access", title: "An invitation is only the beginning", theme: "organization", setting: "Joining a project",
    summary: "Everyone was invited to join a project. Several colleagues sounded interested. What would make it possible for them to join?",
    dsd: "In this fictional DSD project, staff can learn how to write clearer guidance by working with the partners who use it.",
    dhs: "In this fictional DHS project, staff can learn how to improve a service by working together on the steps people take to request it.",
    lenses: ["Who gets a chance to learn", "Time to take part", "How people are chosen"],
    role: {
      staff: "You’d like to join the project. What would you need to know about the time involved? You can ask for help with coverage without sharing personal details.",
      supervisors: "Several people on your team are interested. What coverage can you arrange, and who can help if more people want to join than you can spare?",
      management: "You decide how people join the project. Whose work schedules have you planned around? Where could you set aside staff time so others can take part too?",
    },
    interpret: { observation: "Everyone received the invitation. Several people who sounded interested haven’t put their names forward.", question: "What might be holding them back?", options: [
      { text: "They’ve had a closer look and decided the project isn’t for them.", reasoning: "abductive", coaching: "People can change their minds. A brief check leaves that choice with them. “How does the project sound to you now that you’ve seen the details?”" },
      { text: "They may have trouble finding someone to cover their work.", reasoning: "abductive", coaching: "That could be especially hard for someone who answers calls or sees people by appointment. It’s worth asking which hours are hardest to cover." },
      { text: "They’re unsure anyone would choose them.", reasoning: "abductive", coaching: "People might hesitate if they think the team already has someone in mind. You could ask what the invitation told them about how people will be chosen." },
      { text: "I’d like to find out what people considered before deciding.", open: true, coaching: "“What would you want to know before putting your name forward?” That lets someone ask about the work, the hours or their chances without having to explain a personal decision." },
    ] },
    moments: [
      { observation: "The project meets when the service desk is busiest. A colleague tells you, “I’d really like to do this. I just can’t make that time work.”", question: "What would you say to your colleague?", options: [
        { text: "“Would it help to look at what needs covering during the meeting?”", reasoning: "deductive", outcome: "Your colleague explains that someone needs to be at the desk, and nobody is free to take over then.", coaching: "You’ve heard what’s getting in the way. With your colleague’s agreement, you can take the coverage question to a supervisor and leave personal details out of it." },
        { text: "“The invitation is open to everyone. There’s still time to sign up.”", reasoning: "deductive", outcome: "Your colleague says, “I know. Who’d be here to help people at the desk?” The meeting time still won’t work.", coaching: "Your colleague knows they can apply. They’re looking for help with their shift. What would it take to give someone on desk duty the same chance to join?" },
      ] },
      { observation: "The supervisor confirms the gap in desk coverage. The project team needs time together to make decisions. People could prepare for those discussions at other times.", question: "Which arrangement would you explore?", options: [
        { text: "Find a time when someone can cover the desk and offer a choice of preparation times.", reasoning: "deductive", outcome: "The team finds a quieter hour to meet. Staff could review the materials earlier in the week if the project lead can set aside time for it.", coaching: "Your colleague could help make decisions while someone else covers the desk. Before they count on it, who will confirm the hours for both preparation and meetings?" },
        { text: "Keep the meeting time and invite people to review the materials on their own time.", reasoning: "deductive", outcome: "Another person offers to read the materials at home. Your colleague declines and still has to cover the desk when the group makes decisions.", coaching: "Someone who can spare an evening now has a chance to learn that your colleague still lacks. What could the project lead move to make room for learning during work hours?" },
      ] },
      { observation: "The project lead approves a new meeting time, desk coverage and preparation time during the workday. More people join.", question: "How would you find out what the change meant for people?", options: [
        { text: "Ask what helped people contribute and what still got in the way.", reasoning: "inductive", outcome: "People describe skills they’ve picked up. Several mention that the meeting materials arrive after the time set aside to read them.", coaching: "The schedule helped people get there. A small change in when materials go out might help them contribute. How could you check whether people have enough time to prepare next time?" },
        { text: "Compare how many people came before and after the change.", reasoning: "inductive", outcome: "The numbers show that more people came. You still don’t know who had the materials in time to prepare or whose ideas shaped a decision.", coaching: "The count gives you a place to start. You could ask, “When did you get a chance to shape the project? Was there a discussion you wanted more time to prepare for?”" },
      ] },
    ],
    variation: "This time everyone has coverage. A colleague asks, “Do I have a chance if I’ve never been on a project like this?” How would you find out who makes the choice, what they look for and whether everyone gets that information in time to apply?",
    reflect: "Think about an opportunity you offered or wanted to take. What made it possible to say yes? What would have helped?",
    resources: [{ title: "Research: opportunity at work", href: "/research-and-evidence/racioethnic-equity" }, { title: "Learning pathways", href: "/learn" }, { title: "Tools for your work", href: "/learn/tools" }],
  },
  {
    id: "participation-and-choice", title: "Making room for the person's voice", theme: "people", setting: "Planning conversation",
    summary: "You ask someone what they’d like from their services. The person beside them answers first. How could you find out what kind of help they want?",
    dsd: "In this fictional DSD meeting, you’re talking with an adult about the support they’d like in daily life. They’ve brought a support person with them.",
    dhs: "In this fictional DHS meeting, you’re talking with an adult about what they’d like to change in their service plan. A support person has joined them.",
    lenses: ["What support means to each person", "Ways to communicate", "Time to make a choice"],
    role: {
      staff: "How could you learn what help the person wants? If someone else may have formal authority to decide, how do you usually confirm what it covers?",
      supervisors: "A staff member turns to you for help. What time or communication support can you arrange? Which decisions need someone else’s approval?",
      management: "You decide how much time staff have for planning meetings. What would help them prepare materials in the format each person wants and allow enough time to hear from them?",
    },
    interpret: { observation: "You ask, “What would you like to be different?” The adult looks toward the person beside them. That person answers.", question: "What do you make of that glance?", options: [
      { text: "The support person stepped in too soon.", reasoning: "abductive", coaching: "You might be concerned that the adult lost a chance to answer. What could you ask them before deciding whether to step in yourself?" },
      { text: "The adult wanted the other person to answer for them.", reasoning: "abductive", coaching: "A glance can mean a great deal between people who know each other. You could check with the adult about how they’d like to handle this question." },
      { text: "The adult may need more time or another way to respond.", reasoning: "abductive", coaching: "A little space may help. You could pause, then offer a few ways to respond. Which of those would the person find useful?" },
      { text: "I’m unsure. I’d like to ask how they want to take part.", open: true, coaching: "People who share a family or cultural background can have different ideas about what feels respectful. Asking this person leaves room for their own way of doing things." },
    ] },
    moments: [
      { observation: "The support person has finished speaking. You still haven’t heard how the adult wants to answer or what help they’d welcome.", question: "How would you continue the conversation?", options: [
        { text: "Ask the adult, “How would you like to go through these questions?”", reasoning: "abductive", outcome: "You offer a few choices in writing and give the person time. They point to the questions they’d like help with and circle the ones they want to answer themselves.", coaching: "They’ve shown you where they want help. You can check again as the conversation unfolds. “Would you like to start with one you circled?”" },
        { text: "Turn to the support person to decide what should go in the plan.", reasoning: "deductive", outcome: "The support person describes the changes they’d like to see. You’re still unsure which changes the adult wants.", coaching: "Helping someone communicate and having authority to decide are different responsibilities. What does the adult want help with? If there’s a formal arrangement, your usual process can help you confirm exactly what it covers." },
        { text: "Ask the support person to step outside so the adult can speak privately.", reasoning: "abductive", outcome: "The adult asks the support person to stay. They seem less comfortable continuing the conversation.", coaching: "You may have wanted to give the person privacy. You could ask, “I’m sorry I didn’t ask you first. Would you like to keep going together or take a break?” If you have a specific concern about safety, follow your usual process for getting help." },
      ] },
      { observation: "The adult wants the support person to stay and asks to see some questions in writing, one at a time. There are only a few minutes left.", question: "What could you offer in the time you have?", options: [
        { text: "“Would you like to pick one question now and choose a time to come back to the rest?”", reasoning: "deductive", outcome: "The person picks a question and wants to meet again with the rest in writing. The team still needs to confirm when everyone can meet.", coaching: "It helps to be clear about what you can promise. “I’ll get the questions ready and check the times. How would you like me to get back to you?”" },
        { text: "“Could I read the rest aloud now so you don’t have to come back?”", reasoning: "deductive", outcome: "You finish the form. Looking back at it, you’re unsure which answers reflect what the adult wanted to say.", coaching: "You were trying to save the person a trip. They asked to see some questions in writing. Could you offer a way to finish in that format without another trip, if that’s what they’d prefer?" },
      ] },
      { observation: "At the next visit, the adult works through the written questions at their own pace. A colleague wonders whether other people would also welcome a choice of formats sooner.", question: "What might help the next person who comes in?", options: [
        { text: "Look at when the team asks about formats, keeping this conversation private.", reasoning: "inductive", outcome: "The team compares the time available to prepare materials with the time staff need. They try asking about formats when someone books a visit.", coaching: "People may appreciate being asked earlier. How could you check whether the materials arrived in time and worked for the person? You can learn about the timing without telling anyone’s story." },
        { text: "Keep the written questions handy for this person’s next visit.", reasoning: "inductive", outcome: "The person has what they asked for at the next visit. Another appointment runs short while staff look for materials in a different format.", coaching: "Remembering a preference can make a return visit easier. What could the team ask when someone books a first visit so they have that same chance to take part?" },
      ] },
    ],
    variation: "Another person would prefer to answer privately. Someone else would like an interpreter. How could you ask each person what would help and arrange it before the meeting?",
    reflect: "Whose preferences do you tend to hear through someone else? What would make it easier to ask that person directly?",
    resources: [{ title: "Community briefs and preparation", href: "/minnesota-communities" }, { title: "Tools for your work", href: "/learn/tools" }, { title: "Intercultural communication", href: "/learn/leadership/development/communication" }],
  },
];
