/**
 * The words every leadership course shares, and the opening course, "Know your leadership style" (program owner, December 23,
 * 2026). The welcome is the program owner's own, approved that day. The questions in the opening course are the style
 * finder's (lib/leadership/style-finder.ts), word for word.
 */
/** The job families of lib/workforce/matrix.ts, in its order, with a name short enough for a button. */
export const ROLES = [["executive", "Executive leadership"], ["managers", "Managers and directors"], ["supervisors", "Supervisors"], ["policy", "Policy and program"], ["licensing", "Licensing and investigations"], ["eligibility", "Eligibility and public service"], ["data", "Data, research and evaluation"], ["finance", "Finance, contracts and grants"], ["enterprise", "Enterprise services"], ["admin", "Administrative and technical support"], ["technology", "Technology partners"]];

/** How the program owner says each style's name. */
export const SAID = { inclusive: "Inclusive leadership", transformative: "Transformative leadership", shared: "Shared leadership", empowering: "Empowering leadership", servant: "Servant leadership", coaching: "Coaching leadership", ethical: "Ethical leadership", transformational: "Transformational leadership", "adaptive-situational": "Adaptive leadership", participative: "Participative leadership", directive: "Directive leadership", transactional: "Transactional leadership", procedural: "Procedural leadership", charismatic: "Charismatic leadership", "laissez-faire": "Laissez-faire leadership", authoritarian: "Authoritarian leadership" };

export const SHARED = {
  welcome: "Hello, I'm Gary Banks. I'm the Equity and Inclusion Operations Consultant here at DHS, working in the Disability Services Division. In this short course, we'll look at one leadership style, how it can advance equity, and where it can get in the way.",
  role: "First, choose the role closest to yours. You don't need a title to lead. Later on, I'll show you this style in work like yours.",
  notice: "Here are five things you might notice. Open each one, and think about where you've seen it.",
  ways: "Here are the ways it helps. Open each one and take your time.",
  harms: "And here's what to watch for. Open each one. It's better to see it early.",
  yourWork: "Now let's bring it into your own work. Open the example for your role. Then ask yourself, where have I seen something like this?",
  choice: "What would you do? There's no score here, and nobody is judging you. Choose one, and I'll tell you what I think.",
  lands: "Every choice lands on someone. Open each one, and see what it does for your staff and for the people we serve.",
  actions: "So what do we do about it? Here are three things. Open each one.",
  listen: "If you have a few more minutes, listen to two people talk this style through. It's optional.",
  commit: "Last thing. Choose one commitment for this week. Nobody will check it but you. Write it down, and put it where you'll see it.",
};

export const START = {
  welcome: "Hello, I'm Gary Banks. I'm the Equity and Inclusion Operations Consultant here at DHS, working in the Disability Services Division. In this short course, we'll look at your own leadership style, how it affects other people, and where it can advance equity.",
  slides: {
    questions: ["How does my style advance equity?", "Where can it get in the way?"],
    questionsSay: "Keep two questions with you, here and in every course in this collection. How does my style advance equity? And where can it get in the way? This is for your own awareness. Nothing is scored.",
    what: ["How you use authority", "How you share decisions", "How you develop people"],
    whatSay: "So what is a leadership style? It's the way you use authority, the way you share decisions, and the way you develop people. You have one, whether or not you have a title.",
    many: ["Most of us use more than one."],
    manySay: "Most of us use more than one. We lean one way when we're rested, and another way when we're under pressure. Strong leaders move between styles on purpose.",
    finderSay: "Here's a situation. Choose what you usually do, and not what you think you should do. Then read what it might say about the style you reach for.",
    effect: ["What you intend", "What other people feel"],
    effectSay: "We judge ourselves by what we intended. Other people live with what we did. That space between the two is where equity is won or lost.",
    effectOpen: "Open a style to see what it can feel like on the other side. This comes from the leadership styles guide.",
    groups: ["Lead for equity", "Use with care"],
    groupsSay: "I've put the sixteen styles in two groups. The first group shares power and removes barriers, or builds the ground for that. Those are the ones I'd like everyone to take. The second group fits some moments, but those styles can shut people out if we're not careful.",
    person: ["We describe styles, never people."],
    personSay: "Please hear me on this. These groups describe styles. They don't describe people. Any style can be used well, and any style can be used poorly.",
    momentSay: "Let's try one. A new process starts next month, and it changes how people ask for an interpreter. Your team is busy, and the deadline is set.",
    moment: "A new process starts next month. It changes how people ask for an interpreter. Your team is busy, and the deadline is set.",
    clasSay: "You'll hear me use the CLAS Standards in these courses. They're the national standards for culturally and linguistically appropriate services. They ask one plain thing of us: services that people can understand, that respect them, and that work for them.",
    clas: ["The CLAS Standards", "Services people can understand, that respect them, and that work for them"],
    tomorrow: "Ask, “What is it like to be led by me?”",
    tomorrowSay: "Here's something you can do tomorrow. Ask one person you trust, what is it like to be led by me? Then listen. Don't explain. Just say thank you.",
    closeSay: "Thank you for spending this time with me. You don't have to change who you are. You only have to notice what you reach for, and who it works for. Start with Lead for equity, and I'll meet you there.",
  },
  choices: [
    { text: "Send the new steps today, with the date they start.", feedback: "People get clear direction, and in a rush that helps. That's directive leadership. What's missing is the reason, and anyone who could tell you what won't work." },
    { text: "Ask the people who handle these requests what could go wrong. Then send clear steps with the reason.", feedback: "This uses two styles on purpose. You ask first, and then you give clear direction. The person who needs an interpreter is less likely to be the one who finds the problem." },
    { text: "Let each person work out the change for themselves.", feedback: "It feels like trust. But with no shared plan, whether someone gets an interpreter will depend on who answers. That's drift, even when we mean well." },
  ],
  commits: ["I’ll notice which style I reach for when I’m under pressure.", "I’ll ask one person what it’s like to be led by me.", "I’ll take one course from Lead for equity this week."],
};
