export const amplifyPath = "/one-dsd/amplify";
export const teamPath = "/one-dsd/team";
export const insidePath = amplifyPath + "/inside-dsd";
export const toolkitPath = "/learn/equity-toolkit#analysis-1";

export type Activity = {
  title: string;
  intro: string;
  example: string;
  guide: string;
  steps: [string, string][];
  draft: string;
  fields: [string, string][];
  next: [string, string][];
};

export const amplifyActivities: Record<string, Activity> = {
  "book-club": {
    title: "Start a book club",
    intro: "Invite colleagues from another section to read a few pages with you. One conversation can be enough.",
    example: "“Which part of the reading reminded you of something we do here? Who gets heard in that situation, and whose perspective could we be missing?”",
    guide: "A half hour together",
    steps: [
      ["5 min", "Welcome everyone. Offer a chance to speak, type or simply listen. It’s fine to come without having finished the reading."],
      ["7 min", "Share a short passage in a format everyone can use. Give people time to read or listen at their own pace."],
      ["10 min", "Compare what stood out. Where do your sections approach the same question differently?"],
      ["5 min", "Invite anyone who wants to share one idea they might try. What would tell them it helped?"],
      ["3 min", "Decide together whether to meet again. If an idea should travel further, agree on the words and who can hear them."],
    ],
    draft: "Book club invitation",
    fields: [
      ["What shall we read?", "Include a title, a short selection and where to find an accessible copy."],
      ["What caught your attention?", "Give colleagues a reason to join and a question to think about."],
      ["When and how can people join?", "Include the time, place, ways to participate and how to ask for access support."],
    ],
    next: [["Try a reading about everyday assumptions", "/one-dsd/workplace/water-we-swim-in"], ["Find a reading in the Library", "/library"], ["Explore more ideas for gathering", amplifyPath + "/gatherings"]],
  },
  discussion: {
    title: "Host a conversation",
    intro: "Start with a question that colleagues in different roles can answer from experience. You can take turns hosting.",
    example: "“When work passes from one section to another, what helps you pick it up without asking someone to explain everything again?”",
    guide: "A 20-minute conversation",
    steps: [
      ["3 min", "Share your question. Leave room for quiet reflection, chat or listening. Agree to leave out names and personal details."],
      ["7 min", "Invite each section to describe one thing that helps. What does a colleague in another role see that you might miss?"],
      ["7 min", "Explore a small change together. For a handoff, try naming who will follow up and when. Would that save a second call?"],
      ["3 min", "Thank everyone. You can end here. If the group wants an answer, agree on the wording, who will ask and how to bring the answer back."],
    ],
    draft: "Conversation invitation",
    fields: [
      ["What would you like to explore together?", "Choose one everyday question."],
      ["Who might see this differently?", "Invite colleagues across sections or roles."],
      ["How can people join in?", "Offer a time, an accessible way to meet and an option to write or listen."],
    ],
    next: [["Browse team discussions", "/learn/leadership/team-kits"], ["Shape an idea together", amplifyPath + "/ideas"], ["Get tips for hosting with a colleague", amplifyPath + "/co-leads"], ["Bring an agreed question to the One DSD Team", teamPath + "#bring-an-idea"]],
  },
  "inside-item": {
    title: "Write an invitation or update",
    intro: "Have something to share in Inside DSD? Write a few lines that someone in another section can understand and use.",
    example: "“We tried sending meeting questions a day ahead. Colleagues who couldn’t attend added ideas in writing. What’s working in your meetings?”",
    guide: "Before you share",
    steps: [
      ["Invite", "Say who might be interested and how they can join. Include a date only once it’s confirmed."],
      ["Or update", "Say what you heard, what changed and what you’re still looking into. Give people a way to respond."],
      ["Check", "If the idea came from a group, agree on the words and audience together. Leave out names, quotes and identifying details."],
    ],
    draft: "My Inside DSD draft",
    fields: [
      ["What’s the headline?", "Keep it short and specific."],
      ["What would you like colleagues to know?", "Give a little context, then share your invitation or update."],
      ["What comes next?", "How could a colleague participate, respond or hear more?"],
    ],
    next: [["Return to Inside DSD", insidePath], ["Plan a conversation", amplifyPath + "/discussion"]],
  },
};

export const teamActivities: Record<string, Activity> = {
  listening: {
    title: "Listen to your section",
    intro: "Give colleagues a say while there’s still time to change a decision. Explain what’s open, who will hear the themes and when you’ll come back.",
    example: "“We’re looking at how we share opportunities to lead projects. When do you usually hear about them? What would give you enough time to put yourself forward?”",
    guide: "Questions to borrow",
    steps: [
      ["Start", "What’s helping you do your work? What tends to get in the way? Give people the option to pass or follow up in writing."],
      ["Stay interviews", "In a one-to-one conversation, ask what makes someone want to stay and what would help them grow. Ask what support they’d value from you."],
      ["Exit conversations", "Ask what a new colleague should know and what could have made staying easier. Invite suggestions about the work itself. Agree on any themes the person would like shared."],
      ["Look again", "Who hasn’t had a chance to weigh in? Consider schedules, language, location and how people prefer to communicate."],
      ["Come back", "Check your understanding together. Agree on what can be shared and with whom. Set a time to return, even if the answer is still pending."],
    ],
    draft: "Themes to bring back",
    fields: [
      ["What did colleagues agree to share?", "Keep to common themes. Leave out personal stories and individual concerns."],
      ["What still needs a closer look?", "Whose experience might be missing?"],
      ["How will people hear back?", "Identify the role that can respond, how to reach colleagues and a time to check in."],
    ],
    next: [["Shape a recommendation", teamPath + "/recommendation"], ["Explore stay and exit interviews", "/r/stay-and-exit-interviews"], ["Practice responding to a concern", "/one-dsd/workplace/practice#employee-voice"]],
  },
  recommendation: {
    title: "Recommend a change",
    intro: "Help the person making a decision see what’s happening, who feels the effect and what a first step could look like.",
    example: "“Could we announce project openings in writing across all sections and allow a week for replies? We could then check whether colleagues on different schedules had time to respond.”",
    guide: "Make the choice clear",
    steps: [
      ["Listen", "Ask colleagues how the current approach works for them. Check what they want shared and what should stay in the conversation."],
      ["Compare", "Consider two options with the Equity Analysis Toolkit. Who gains access? Could either option create a new barrier for staff or people using services?"],
      ["Follow up", "Ask the leader who can make the change for a response. Tell the section what was decided, why and when you’ll check the effect."],
    ],
    draft: "A recommendation for discussion",
    fields: [
      ["What are you noticing?", "Describe a pattern, who is affected and what you still need to learn."],
      ["What could change?", "Compare the options. Which would you suggest and why?"],
      ["Whose decision is needed?", "Name the role and the support needed to try it."],
      ["How will you know it helped?", "Choose a result to check and a date to share an update with the section."],
    ],
    next: [["Use the Equity Analysis Toolkit", toolkitPath], ["Prepare an update", teamPath + "/follow-up"]],
  },
  training: {
    title: "Lead a short practice session",
    intro: "Build a few minutes of practice into a meeting. Choose one decision colleagues make often and let them try a different response.",
    example: "“A renewal notice gives a phone number as the only way to ask for help. How would you make the next step usable for someone who communicates in writing?”",
    guide: "A 15-minute session",
    steps: [
      ["2 min", "Name the skill. For example, an accessible next step gives people a way to respond that works for them."],
      ["3 min", "Show a fictional example. Ask who could act on the notice as written and who might have to ask for help."],
      ["6 min", "Invite colleagues to rewrite the next step, alone or together. Check that each option they propose is actually available."],
      ["4 min", "Compare the wording. What would you try in a real notice? How could you find out whether more people were able to respond?"],
    ],
    draft: "My session outline",
    fields: [
      ["What will people practice?", "Choose one skill and a familiar situation."],
      ["How will you show it?", "Use a fictional example everyone can read or hear."],
      ["What will colleagues try?", "Offer a choice of speaking, writing or reflecting quietly."],
      ["What will you revisit?", "Name one change people might notice in the work."],
    ],
    next: [["Review a resource", teamPath + "/resource-selections"], ["Explore team discussions", "/learn/leadership/team-kits"]],
  },
  "resource-selections": {
    title: "Review a resource",
    intro: "Try a reading, recording or tool with a colleague before you recommend it. Think about a specific question it could help someone answer.",
    example: "“The recording shows how to invite feedback. Can a colleague who reads the transcript find the same example and use it to open a meeting?”",
    guide: "A closer look",
    steps: [
      ["Relevance", "Check who made it and when. Which part fits the work here? What might need more context or a more current source?"],
      ["Access", "Try the links and keyboard controls. Look for readable text, captions and a transcript. Check whether examples make sense across roles and cultures."],
      ["Try it", "Ask someone in another role to use it on a real question. What was clear? Where did they have to guess?"],
      ["Decide", "Recommend it, suggest a change or set it aside. Share what you learned and choose when to look again."],
    ],
    draft: "Resource review",
    fields: [
      ["What did you try?", "Include the title, source and the question it could help answer."],
      ["Who could use it?", "Describe what was helpful and which perspectives or access needs it may miss."],
      ["What would you recommend?", "Explain what to keep or change and when to check it again."],
    ],
    next: [["Explore the Library", "/library"], ["Build a short practice session", teamPath + "/training"]],
  },
  "follow-up": {
    title: "Share what changed",
    intro: "Bring an answer back to colleagues in the place they raised the question. A short update can also help your section describe its work at the end of the quarter.",
    example: "“We started posting project openings a week ahead. Colleagues on part-time schedules said the extra time helped. We’re checking next with staff who work away from a desk.”",
    guide: "What would people want to know?",
    steps: [
      ["What we heard", "Use the words the group agreed to share. Describe the barrier without identifying anyone."],
      ["What happened", "Explain the decision and why it was made. If it’s still open, say who’s looking into it and when you’ll check again."],
      ["What changed", "Posting an opportunity is an action. Finding out whether people had time to apply tells you about the result. If you don’t know yet, say so."],
      ["What’s next", "Invite another perspective. Share the update with the people who raised the question before reaching a wider audience."],
    ],
    draft: "An update for my section",
    fields: [
      ["What question did people raise?", "Use only the theme they agreed to share."],
      ["What did we decide or try?", "Include the reason or describe what’s still open."],
      ["What difference did it make?", "Include what you know and what you’re still checking."],
      ["When will we check back?", "Give colleagues a way to respond and a time to expect another update."],
    ],
    next: [["Draft a shorter Inside DSD update", amplifyPath + "/inside-item"], ["Plan a listening conversation", teamPath + "/listening"]],
  },
};
