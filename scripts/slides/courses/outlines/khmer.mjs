/** The plan of the Cambodian (Khmer) Minnesotans course (see african-american.mjs for what each field means). */
export const course = { id: "khmerminnesota", slug: "cambodian-khmer-minnesotans", minutes: 25, pictures: [], community: "Khmer" };

/**
 * The photograph for each slide that has one, by the slide's title. Every person in them is of the community the course
 * is about, in a setting that fits the slide (program owner, 2026-12-23). A slide not named here is drawn without one.
 */
export const shots = {
  "Cambodian (Khmer) Minnesotans": "kh-desk",
};

export const welcome = [
  { title: "Say the name", see: ["Khmer: kuh-MARE", "Then ask."], as: "big",
    say: ["Start by learning to pronounce Khmer: a common English rendering is kuh-MARE, and then you ask."], more: ["A Note on This Guide", "A Note on This Guide|How to read this"] },
  { title: "Who this brief is about", see: ["Not a generic “Asian” household", "More than 1 in 4 live in Greater Minnesota"], as: "over", say: ["The diversity inside this people is the point."],
    more: ["A Note on This Guide|Who this is", "A Note on This Guide|Who this is not"] },
];

export const parts = [
  { name: "A people and a history", opener: { title: "What sits in the room?", line: "A long state history, and four years that broke it." }, slides: [
    { title: "Older than the refugee file", see: ["Older than the French protectorate, too"], as: "big", say: ["Khmer peoplehood is older than the refugee file and older than the French protectorate."], more: ["Origins and the Founding of a People", "Origins and the Founding of a People|History for the meeting", "Origins and the Founding of a People|What people brought"] },
    { title: "1975 to 1979", see: ["The Khmer Rouge emptied the cities and abolished money and schools"], as: "big", say: ["On 17 April 1975, Phnom Penh fell, and the Khmer Rouge emptied the cities, abolished money and schools, murdered intellectuals, monks, and anyone marked as an enemy, and worked and starved the rest."], more: ["Khmer Rouge, 1975–1979, and the Camps — Foundational Event", "Khmer Rouge, 1975–1979, and the Camps — Foundational Event|Foundational events", "Khmer Rouge, 1975–1979, and the Camps — Foundational Event|Who you meet"] },
    { title: "Know it. Do not ask for it.", see: ["Do not open with 1975."], as: "big", say: ["Do not ask a survivor to narrate killing for your professional development, and do not use genocide remembrance as an icebreaker in a waiver meeting."], more: ["Conflict, War, and the State", "Conflict, War, and the State|The badge"] },
    { title: "Home in Minnesota", see: ["Do not assume Minneapolis", "Or that the person has been to Cambodia"], as: "pair", say: ["Do not assume Minneapolis, and do not assume the person in front of you has been to Cambodia, since secondary migration built parts of this map."], more: ["The Geography of the Khmer World", "The Geography of the Khmer World|Homeland", "The Geography of the Khmer World|Minnesota", "Minnesota and Cambodian History", "Minnesota and Cambodian History|Places"] },
    { title: "Ask how the person identifies", see: ["One checkbox holds many histories"], as: "photo", say: ["U.S. forms file Khmer people under a racial checkbox that also holds Hmong, Chinese, Indian, and Korean histories they do not share, so ask how the person identifies."], more: ["Khmer — the heart of a people", "Khmer — the heart of a people|In this state"] },
  ] },
  { name: "Language and names", opener: { title: "What does the form assume?", line: "Khmer on the line, name order, and time to answer." }, slides: [
    { title: "Book Khmer", see: ["Not an “Asian” interpreter", "Not Thai, not Lao"], as: "photo", say: ["The language is Khmer, also called Cambodian, and it is not Hmong, not Vietnamese, not Lao, and not “Asian interpreter,” so an interpreter labeled Asian or Thai or Lao will not work for this household."], more: ["Language and Communication", "Language and Communication|Language"] },
    { quiz: true, scene: "The form in two languages", situation: "You bring an elder a form in English and in Khmer. The elder holds the Khmer page for a while, then sets both down.", question: "What do you do first?", answers: [
      { text: "Leave the forms and ask for them back next week.", feedback: "Literacy in Khmer script is not guaranteed for every elder, and literacy in English is not guaranteed for every parent, which means the form itself is a gate." },
      { text: "Go through it aloud with the Khmer interpreter, and check that the plan was understood.", fits: true, feedback: "If you get a short yes, check that the plan was understood, and ask whether it works for them." },
      { text: "Ask the grandchild to explain it.", feedback: "Do not make a Cambodian coworker the interpreter, and remember that the child is not the interpreter either." }] },
    { title: "Which name comes first?", see: ["Ask how the person writes it, says it, and in what order"], as: "photo", say: ["Ask which part of the name is the family name and in what order the person says it, because the form that demands first-middle-last and a hyphen can invent a person."], more: ["Naming Conventions", "Naming Conventions|How to file", "Family|Who speaks"] },
    { title: "Before you treat a yes as agreement", see: ["Ask again, plainly"], as: "photo", say: ["Before you treat a yes as agreement, ask again, plainly and without embarrassing anyone."], more: ["Core Concepts", "Core Concepts|Checking for agreement"] },
    { title: "Art, letters, music and sport", explore: "This is not a people without letters.", items: [["Literature", ["Literature", "Literature|Literacy in the lobby"]], ["Art", ["Art", "Art|Guest"]], ["Music", ["Music", "Music|Variation"]], ["Sports", ["Sports", "Sports|Not the whole person"]]] },
  ] },
  { name: "Family, faith and respect", opener: { title: "How do you enter this home?", line: "Who decides, the wat, greetings and dates." }, slides: [
    { title: "Who is in the room", see: ["The person who gives care may not match the checkbox"], as: "photo", say: ["Ask who should be in the room, because a nuclear English form has already decided who that is, and it may be wrong."], more: ["Family", "Family|Who is in the household"] },
    { title: "The wat", see: ["A civic and ritual center for many"], as: "photo", say: ["The Theravada Buddhist temple is a civic and ritual center for many, but you should not make a monk the case plan unless this family asked."], more: ["Core Concepts|Wat", "Religion and Healing", "Religion and Healing|Streams", "Religion and Healing|Practice"] },
    { title: "In the home", see: ["In a home with an altar, ask where to sit", "Ask before touching anyone, including a child"], as: "over", say: ["In a home with an altar, ask where to sit, and ask before touching anyone, including a child."], more: ["Greetings", "Greetings|Titles", "Greetings|This room", "Etiquette", "Etiquette|In the home", "Etiquette|Time", "Hair, Dress, and Body", "Hair, Dress, and Body|Dress"] },
    { title: "Plan around the year", explore: "Ask which dates matter to this person or family.", items: [["Khmer New Year", "Dates of Significance"], ["Pchum Ben and 17 April", "Dates of Significance|Calendar"]] },
  ] },
  { name: "Health, school and safety", opener: { title: "What keeps people away?", line: "Trauma, fear, and an English-only form." }, slides: [
    { title: "Do not skip the screening", see: ["Believe reported pain", "Do not invent a rate"], as: "over", say: ["Intergenerational trauma and PTSD sit in this community’s U.S. health literature, and under-identified mental health is a pattern in some rooms, so do not invent a rate, and do not skip screening."], more: ["Health", "Health|Access", "Health-care and Human-service Encounters", "Health-care and Human-service Encounters|Language", "Health-care and Human-service Encounters|The meeting"] },
    { quiz: true, scene: "A quiet visit", situation: "At a waiver visit, an elder says she has not slept well for years. Her son says, “She lived through it all. You should ask her about that time.”", question: "What do you do first?", answers: [
      { text: "Ask her to tell you what happened in those years.", feedback: "Do not ask a survivor to narrate killing for your professional development, and do not use genocide remembrance as an icebreaker in a waiver meeting." },
      { text: "Ask her about her sleep and what help she wants, and offer the screening.", fits: true, feedback: "Date what you cite, and do not invent a Minnesota rate, nor skip screening because you have no module." },
      { text: "Note that sleep is a family matter and move on.", feedback: "Date what you cite, and do not invent a Minnesota rate, nor skip screening because you have no module." }] },
    { title: "Fear is not noncompliance", see: ["Do not collect status you do not need"], as: "big", say: ["The deportation climate is current structure, so do not collect status you do not need, and do not treat fear as noncompliance."], more: ["Other Considerations", "Other Considerations|Named harms"] },
    { title: "School has to reach the parent", see: ["Limited English is not illiteracy", "The child is not the interpreter"], as: "photo", say: ["A parent who speaks fluent Khmer and limited English is not illiterate."], more: ["Education", "Education|School and language"] },
    { title: "Use the name the person uses", see: ["Ask who they want to know"], as: "photo", say: ["Use the name the person uses, and do not share what they tell you unless a rule requires it."], more: ["LGBTQ", "LGBTQ|This person"] },
  ] },
];

export const close = { name: "Take it to your work", slides: [
  { title: "At DHS", see: ["Record who was reached and what happened next", "Cambodian staff are not the interpreter pool"], as: "over", say: ["On notices and comment, do not count an eList and an English PDF as reaching this community, and record who was reached and what follow-up happened.", "In the workforce, Cambodian staff are not the interpreter pool and not the community."], more: ["How it hits DHS gates — the 40%", "Work, Markets, and Government", "Work, Markets, and Government|Work", "Work, Markets, and Government|Staff", "Minnesota and Cambodian History|Partners"] },
  { title: "Use a count with its date", see: ["A rate is not the person"], as: "photo", say: ["Counts disagree across ACS vintages and definitions, so date the number you cite."], more: ["Counts, Dated", "Counts, Dated|Counts", "Counts, Dated|What the count is not"] },
  { title: "Never one “Asian” module", see: ["Some households are mixed, so ask this household."], as: "photo", say: ["Never one Asian module, and never one “Southeast Asian” interpreter."], more: ["Adjacent Peoples — Do Not Mash", "Adjacent Peoples — Do Not Mash|Adjacent doors"] },
] };
export const readLine = "Pay partners, and report back.";
export const reading = [["Where to start", "Doors and Sources"], ["Public sources", "Doors and Sources|Public doors"], ["Where to learn more", "Doors and Sources|Where to learn more"]];
