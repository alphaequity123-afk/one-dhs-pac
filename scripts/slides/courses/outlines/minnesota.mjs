/** The plan of the Minnesota culture course (see african-american.mjs for what each field means). */
export const course = { id: "minnesotacult", slug: "minnesota-culture", minutes: 25, pictures: [], community: "Minnesotans of many backgrounds" };

/**
 * The photograph for each slide that has one, by the slide's title. Every person in them is of the community the course
 * is about, in a setting that fits the slide (program owner, 2026-12-23). A slide not named here is drawn without one.
 */
export const shots = {
  "Minnesota culture": "mn-desk",
};

export const welcome = [
  { title: "What this brief helps you do", see: ["Meet people well", "Check your own habits and your own workplace"], as: "pair",
    say: ["The facts that follow are meant to help you meet people well, and the history is here so that the meeting is clearer, not so that you deliver a lecture."], more: ["A Note on This Guide|How to read this"] },
  { title: "Who this brief is about", see: ["Minnesota as a place and a civic culture", "All people have culture."], as: "over", say: ["All people have culture."],
    more: ["A Note on This Guide", "A Note on This Guide|Who this is", "A Note on This Guide|Who this is not"] },
];

export const parts = [
  { name: "Minnesota Nice", opener: { title: "What does “Nice” sound like?", line: "Reserved warmth, calm, and the no that sounds like a yes." }, slides: [
    { title: "A popular phrase, not a finding", see: ["It is not a finding about any one person."], as: "big", say: ["It is not a finding about any one person, and this brief uses it so that staff can check their own habits and their own workplace."], more: ["Heart of the Culture — Minnesota Nice"] },
    { title: "The no that sounds like a yes", see: ["“That’s interesting.”", "“I’ll have to think about it.”"], as: "pair", say: ["Listen for the no that sounds like a yes: “That’s interesting.” “I’ll have to think about it.” “Ope.” “Not too bad.”", "When you hear one, ask plainly what the person wants to happen."], more: ["Communication", "Communication|What a yes is not"] },
    { title: "What Nice helps, and what it hides", see: ["It helps a dense civic life run", "It can also hide harm"], as: "over", say: ["It can also hide harm: a raised voice from a Black parent gets called unprofessional, a Somali mother’s directness gets called rude, and a Tribal chair who will not smile through a bad consult gets called difficult."],
      more: ["Heart of the Culture — Minnesota Nice|What Nice oils, and what it hides", "Heart of the Culture — Minnesota Nice|Why it frames the work"] },
    { title: "Habits you will meet", explore: "Open the ones you see in your own workplace.", items: [["Equal process", ["Core Concepts", "Core Concepts|Equal process"]], ["Avoiding conflict", "Core Concepts|Conflict-avoidance as governance"], ["Understatement", "Core Concepts|Understatement"], ["Duty and display", "Core Concepts|Lutheran-civic residue"], ["Lake and winter", "Core Concepts|Lake and winter"], ["Education", "Core Concepts|Education as civic religion"], ["A progressive self-image", "Core Concepts|Progressive self-image"]] },
    { quiz: true, scene: "A plan and a pause", situation: "You explain the service plan. The person looks down and says, “That’s interesting.” Your next meeting starts in five minutes.", question: "What do you do first?", answers: [
      { text: "Write that the person agreed to the plan.", feedback: "Before you write down consent, check that the person actually agreed." },
      { text: "Ask what the person thinks of the plan, and leave room for a no.", fits: true, feedback: "Ask directly whether the person agrees, and leave room for a no." },
      { text: "Take the quiet as a yes and move on.", feedback: "Keep to medical and legal timelines, and ask whether the person agrees rather than assuming silence means yes." }] },
    { title: "Close every meeting plainly", see: ["What did we decide?", "Who will do it by when?"], as: "over", say: ["what did we decide?", "Who will do it by when?"], more: ["Etiquette", "Etiquette|Time and hospitality"] },
  ] },
  { name: "The place and its people", opener: { title: "Whose place is this?", line: "Homeland, arrivals, and the towns people come from." }, slides: [
    { title: "It begins with homeland", see: ["Dakota homeland, and Anishinaabe history on the lakes"], as: "photo", say: ["This place begins with Dakota homeland in creation stories, and with Anishinaabe history on the lakes and in the wild rice, long before any of the later arrivals."], more: ["Origins and the Founding of a Place", "Origins and the Founding of a Place|What followed"] },
    { title: "Minnesota origins, not guests", see: ["Black, Hmong, Somali, Latino and Karen Minnesotans", "These are Minnesota origins, not guests."], as: "over", say: ["These are Minnesota origins, not guests."], more: ["Origins and the Founding of a Place|Minnesota origins, not guests"] },
    { title: "Events that shaped the state", see: ["1862, Rondo, AIM in 1968, and Floyd in 2020"], as: "big", say: ["The memory here is 1862, Rondo, AIM 1968, ICWA and MIFPA, and Floyd, 25 May 2020, Minneapolis — American and Minnesota at once, which is why none of it is in the past."],
      more: ["Migration and Foundational Events", "Migration and Foundational Events|Foundational events", "Civil Rights Memory", "Civil Rights Memory|A badge is not automatically help"] },
    { title: "Name the town", see: ["Distance is operations.", "Rochester is not rural, and Bemidji is not Worthington"], as: "photo", say: ["Distance is operations."], more: ["Geography", "Geography|Name the town"] },
    { title: "Use a count with its date", see: ["A rate is not the person."], as: "photo", say: ["A rate is not the person, and population size is not culture size."], more: ["Statistics", "Statistics|What belongs where"] },
  ] },
  { name: "People and households", opener: { title: "Who does the form miss?", line: "Family, names, calendars and faith." }, slides: [
    { title: "Who the form misses", see: ["The form still expects a nuclear household", "Ask who should be in the room"], as: "photo", say: ["So ask who should be in the room, keeping in mind that Nice is not a family structure; it is how a meeting about family is supposed to feel — calm, brief, with no scene."], more: ["Family", "Family|Who the form misses"] },
    { title: "Greetings and names", see: ["Do not read a quiet greeting as coldness or a warm one as agreement.", "Ask how to say a name."], as: "over", say: ["Do not read a quiet greeting as coldness or a warm one as agreement.", "Ask how to say a name, and learn to pronounce Mille Lacs, Pezihutazizi, Cansa’yapi, and Maay names, because a last name is not something you invent."], more: ["Greetings", "Greetings|Names and titles", "Naming", "Naming|Say it"] },
    { quiz: true, scene: "A quiet greeting", situation: "A new colleague nods when you meet, says little, and sits down. You wonder whether something is wrong.", question: "What do you do first?", answers: [
      { text: "Decide that they are unfriendly.", feedback: "Do not read a quiet greeting as coldness or a warm one as agreement." },
      { text: "Ask how they would like to be addressed, and start the work.", fits: true, feedback: "Ask how the person wants to be addressed, and use a title until you know." },
      { text: "Tell them that people here are friendly.", feedback: "Nice is not kindness as such, because kindness can be direct, whereas Nice is a regulation of affect." }] },
    { title: "Calendars and faith", explore: "Because families pay that cost, it is a gate.", items: [["Minnesota’s calendar", "Dates and Calendar"], ["Other calendars", "Dates and Calendar|Other calendars"], ["Religion and healing", ["Religion and Healing", "Religion and Healing|Named, not mashed"]], ["LGBTQ people", ["LGBTQ", "LGBTQ|Outing is not culture"]]] },
    { title: "Music, letters, art and sport", explore: "There is no single Minnesota soundtrack.", items: [["Music", ["Music", "Music|Not one soundtrack"]], ["Literature", ["Literature", "Literature|Who Lake Wobegon left out"]], ["Art", ["Art", "Art|Festival is not consultation"]], ["Sports", ["Sports", "Sports|Not the only excellence"]]] },
  ] },
  { name: "Health, school and work", opener: { title: "What does fair look like here?", line: "Identical treatment is not always fair treatment." }, slides: [
    { title: "In the exam room", see: ["A reserved manner in the exam room can miss pain.", "Believe pain, and ask who should be in the room"], as: "photo", say: ["A reserved manner in the exam room can miss pain, so ask who should be in the room, book the language, and believe pain."], more: ["Health", "Health|Place and disparity", "Healthcare Encounters", "Healthcare Encounters|In the exam room"] },
    { title: "Two facts in one state", see: ["The progressive brand and racial disparity live in the same state."], as: "big", say: ["The progressive brand and racial disparity live in the same state, so date the figure whenever you use it."], more: ["Other Considerations", "Other Considerations|Public health in the hymn"] },
    { title: "School and work", see: ["A parent who needs a language is not illiterate.", "Do not assign culture or interpreter work to staff because of who they are."], as: "over", say: ["A parent who needs a language is not illiterate, and scientists, teachers, and people the school failed are all the portrait.", "Do not assign culture or interpreter work to staff because of who they are."], more: ["Education", "Education|Who is in the portrait", "Business and Work", "Business and Work|Who is this economy"] },
    { title: "Hair and dress", see: ["Hair is not a professionalism test."], as: "photo", say: ["Hair is not a professionalism test, and hair is not for touching, whatever the room’s habits are."], more: ["Hair and Dress", "Hair and Dress|In the room"] },
  ] },
];

export const close = { name: "Take it to your work", slides: [
  { title: "At DHS", see: ["Check your own meetings, hiring, and packets for these habits.", "Name them when they shape a decision."], as: "photo", say: ["Check your own meetings, hiring, and packets for these habits.", "Name them when they shape a decision, and do not ask staff of color to explain them."], more: ["How it hits DHS gates — the 40%"] },
  { title: "What to open next", see: ["No one page is enough on its own"], as: "photo", say: ["American culture is the water, this brief is the hymn, and the people pages are the household, which means no one page is enough on its own."], more: ["This is the Minnesota page", "This is the Minnesota page|What to open next", "Diaspora and Adjacent", "Diaspora and Adjacent|Open those doors"] },
] };
export const readLine = "Studying this hymn is cultural self-awareness for people who live inside it.";
export const reading = [["What this brief draws on", "Resources"], ["How to use it", "Resources|How to use this"]];
export const next = [["American culture: the full brief", "The brief this one follows.", "american"], ["Rural and Greater Minnesota: the full brief", "For distance, roads and broadband.", "rural"]];
