/** The plan of the Rural and Greater Minnesota course (see african-american.mjs for what each field means). */
export const course = { id: "ruralminnesota", slug: "rural-and-greater-minnesota", minutes: 25, pictures: [], community: "rural Minnesota" };

/**
 * The photograph for each slide that has one, by the slide's title. Every person in them is of the community the course
 * is about, in a setting that fits the slide (program owner, 2026-12-23). A slide not named here is drawn without one.
 */
export const shots = {
  "Rural and Greater Minnesota (place, not a race)": "ru-desk",
};

export const welcome = [
  { title: "What this brief helps you do", see: ["Meet people well", "Plan for miles, ice and county hours"], as: "pair",
    say: ["The facts that follow are meant to help you meet people well, and the history is here so that the meeting is clearer, not so that you deliver a lecture."], more: ["A Note on This Guide|How to read this"] },
  { title: "Who this brief is about", see: ["A place, not a race", "Rural is not code for white."], as: "over", say: ["This brief is about rural Minnesota as geography and infrastructure rather than as a racial type, and rural is not code for white."],
    more: ["A Note on This Guide", "A Note on This Guide|Who this is", "A Note on This Guide|Who this is not"] },
];

export const parts = [
  { name: "Name the town", opener: { title: "Which town do you mean?", line: "Greater Minnesota is not one region and not one people." }, slides: [
    { title: "Not one region", see: ["Name the town."], as: "photo", say: ["Greater Minnesota is not one region, and it helps to say so plainly before naming the parts."], more: ["Geography", "Geography|Regions", "Geography|Who lives here"] },
    { title: "Homelands first", see: ["Dakota and Anishinaabe homelands come first", "Rural Minnesota is not empty of Nations or of immigrants."], as: "over", say: ["Dakota and Anishinaabe homelands come first, and this page does not get to start with a homestead as if the land were empty.", "Rural Minnesota is not empty of Nations or of immigrants."], more: ["Origins and the Founding of a Place", "Origins and the Founding of a Place|Towns on this land", "Origins and the Founding of a Place|Later chapters of the same map"] },
    { title: "What changed these towns", see: ["Farm crisis, mine closures, hospital consolidation, immigrant labor"], as: "photo", say: ["The foundational events here are the farm crisis, mine closures, hospital consolidation, and immigrant labor in plants and dairy."], more: ["Migration and Foundational Events", "Migration and Foundational Events|Work, not a festival", "Civil Rights Memory", "Civil Rights Memory|What still applies"] },
    { title: "Place is not a race", see: ["Do not romanticize it.", "Do not pathologize it."], as: "pair", say: ["Place is identity for some people and distance for others, so do not romanticize it and do not pathologize it.", "The group is not the person, and place is not a race."], more: ["Heart of Place", "Heart of Place|In a county building", "Heart of Place|Open both pages", "Other Considerations", "Other Considerations|Rural is not code for white"] },
  ] },
  { name: "Distance and access", opener: { title: "What does the trip cost?", line: "Miles, ice, broadband and a closed office day." }, slides: [
    { title: "What shapes a day here", explore: "Open each one before you set a time or send a notice.", items: [["Distance", ["Core Concepts", "Core Concepts|Distance"]], ["County capacity", "Core Concepts|County capacity"], ["Neighbors", "Core Concepts|Neighbor as infrastructure"], ["Church", "Core Concepts|Church as channel for some"], ["The plant shift", "Core Concepts|Plant shift as calendar"], ["Broadband", "Core Concepts|Broadband"], ["Print and phone", "Core Concepts|Print and phone"]] },
    { title: "Print and phone still matter", see: ["Do not assume voicemail works, and do not assume broadband."], as: "photo", more: ["Minnesota", "Minnesota|Access", "Minnesota|Partners in that county", "Communication", "Communication|What not to assume", "Communication|Open the people page"] },
    { quiz: true, scene: "The missed visit", situation: "It is January. A person who lives an hour and a half from your office misses a morning visit and does not answer the phone.", question: "What do you do first?", answers: [
      { text: "Record that the person refused the visit.", feedback: "A skipped visit may be diesel and ice rather than refusal." },
      { text: "Ask about the roads, the trip and the phone, and offer another way to meet.", fits: true, feedback: "Build travel time into the plan, and explain county hours clearly." },
      { text: "Email a link to a video meeting.", feedback: "Do not assume voicemail works, and do not assume broadband." }] },
    { title: "Plan the time with people", see: ["Build travel time into the plan.", "Ask which dates shape this household"], as: "over", say: ["Build travel time into the plan, and explain county hours clearly.", "Plant shifts, harvest, winter roads, school sports Fridays, Ramadan, Lent, and ricing all shape the calendar, so ask which ones shape this household."],
      more: ["Etiquette", "Etiquette|If someone misses an appointment", "Dates and Calendar", "Dates and Calendar|Literacy, not engagement", "Migration and Foundational Events|Calendars that collide"] },
  ] },
  { name: "People in these towns", opener: { title: "Who is in the room?", line: "Households, names, faith and work." }, slides: [
    { title: "Who should be in the room", see: ["A neighbor, a grandmother, or a coworker from the plant", "Ask who should be in the room"], as: "photo", say: ["Ask who should be in the room, because plant-town households may be mixed-status, three-name Somali, clan-name Hmong, two-surname Latino, or Dakota/Anishinaabe kin who do not match the English form."], more: ["Family", "Family|Who should be in the room", "Family|Family: a community portrait"] },
    { title: "Greetings and names", see: ["Follow this room.", "Ask how to say a name."], as: "over", say: ["Follow this room, since a handshake is common in many rooms and a metro protocol is not professionalism here.", "Ask how to say a name, because the form that only fits Mary Jones is a gate here too."], more: ["Greetings", "Greetings|Respect", "Naming", "Naming|Names already in these towns"] },
    { quiz: true, scene: "The interpreter", situation: "You booked a Spanish interpreter for a family in a dairy county. The family is quiet, and the interpreter looks unsure.", question: "What do you do first?", answers: [
      { text: "Ask which language the family uses at home, and book that one.", fits: true, feedback: "Maay in Worthington is still Maay, and Mixtec in a dairy county is still Mixtec, which is why a Spanish interpreter may still not work." },
      { text: "Go on, and speak more slowly.", feedback: "English is common here but not universal, and because cell gaps are real and print still matters, you book the language they ask for." },
      { text: "Ask a coworker from the same country to help.", feedback: "Do not assign either to staff because of who they are." }] },
    { title: "Faith, privacy and dress", explore: "Outing someone to a small town is not culture.", items: [["Religion and healing", ["Religion and Healing", "Religion and Healing|Clergy", "Religion and Healing|Not a copy of the metro"]], ["LGBTQ people", ["LGBTQ", "LGBTQ|Name and privacy"]], ["Hair and dress", ["Hair and Dress", "Hair and Dress|Same place"]]] },
    { title: "It is not one economy", see: ["Farm, mine, plant, hospital, school, Main Street, tribal enterprise"], as: "photo", say: ["Farm, mine, timber, plant, hospital, school, small Main Street, remote professional, county employment, and tribal enterprise all run here, so it is not one economy."], more: ["Business and Work", "Business and Work|Colleagues"] },
    { title: "School, music, sport and letters", explore: "A small district is not a place without culture.", items: [["Education", ["Education", "Education|Education: a community portrait"]], ["Music", ["Music", "Music|Not engagement"]], ["Sports", ["Sports", "Sports|Not the only excellence"]], ["Literature", ["Literature", "Literature|Language"]], ["Art", ["Art", "Art|Guest"]]] },
  ] },
  { name: "Health and hospitals", opener: { title: "How do they get there?", line: "Closures, long drives, and care that needs broadband." }, slides: [
    { title: "Ask how they get there", see: ["Specialists may be hours away.", "Telehealth needs broadband"], as: "photo", say: ["Specialists may be hours away, EMS time is real, and telehealth needs broadband."], more: ["Health|Getting there", "Healthcare Encounters"] },
    { title: "Closures change care", see: ["Hospital closure and service reduction are operations, not background."], as: "big", more: ["Health", "Health|Dated facts"] },
    { title: "Where babies are born", see: ["Paperwork that assumes a local birth may already be wrong"], as: "photo", say: ["If the hospital dropped labor and delivery, paperwork that assumes a local birth is already wrong, so date the local fact before you rely on it."], more: ["Healthcare Encounters|Maternity"] },
  ] },
];

export const close = { name: "Take it to your work", slides: [
  { title: "At DHS", see: ["A notice that only works on good broadband is a gate", "Do not use rural as code for white"], as: "over", say: ["Notices that only work on good broadband are a gate, which is why print in the office still matters, and a skipped visit may be diesel and ice rather than refusal."], more: ["How it hits DHS gates — the 40%"] },
  { title: "Use a count with its date", see: ["Date local facts such as miles, hospital, and broadband."], as: "photo", more: ["Statistics", "Statistics|Hospitals and health"] },
  { title: "What to open next", see: ["Open this place brief and the household’s people page together"], as: "photo", say: ["When both apply, open the people brief and this place brief together, and name the town, because Greater Minnesota is not one region and not one people."], more: ["Diaspora and Adjacent", "Diaspora and Adjacent|Name the town"] },
] };
export const readLine = "Copying Minneapolis and stopping is not notice.";
export const reading = [["Where to start", "Resources"], ["How to use them", "Resources|How to use them"]];
export const next = [["Minnesota culture: the full brief", "The state’s own habits and history.", "minnesota"]];
