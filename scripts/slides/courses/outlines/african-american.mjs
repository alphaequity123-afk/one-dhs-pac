/**
 * The plan of the African American and Black Minnesotans course: which ideas stand on its slides, and which part of the
 * brief is behind each slide's "Learn more" button. The brief's own words are read from its files (brief-course.mjs).
 *
 * `see`: the idea or two on the slide. `say`: the brief's own sentences it comes from, word for word (left out: `see` is).
 * `more`: chapters or "Chapter|Section" of the brief, each used once. `topic`: which of the brief's four topics leads the part.
 */
export const course = { id: "blackminnesota", slug: "african-american-minnesotans", minutes: 45, pictures: [], community: "Black" };

/**
 * The photograph for each slide that has one, by the slide's title. Every person in them is Black, and each shows the
 * setting its slide is about: a family at home for family, a church for faith, a repast for a death (program owner,
 * 2026-12-23). A slide not named here is drawn without a photograph.
 */
export const shots = {
  "African American and Black Minnesotans": "aa-cover",
  "Meet Denise": "aa-denise",
  "What does a name carry?": "aa-album",
  "A story on the record": "aa-recorder",
  "Not one life": "aa-many",
  "An introduction": "aa-intro",
  "Identity and belonging: before you move on": "aa-form",
  "What makes a neighborhood?": "aa-rondo",
  "A route through the neighborhood": "aa-freeway",
  "What people brought": "aa-kitchen",
  "Black Minnesota": "aa-festival",
  "Minnesota’s Black history": "aa-museum",
  "The meeting moves": "aa-meeting",
  "Place and memory: before you move on": "aa-porch",
  "Who belongs in the conversation?": "aa-dinner",
  "A place to organize": "aa-church",
  "Different kinds of support": "aa-aunt",
  "Kinship, not only biology": "aa-cousins",
  "When someone dies": "aa-repast",
  "The invitation": "aa-planning",
  "Family and faith: before you move on": "aa-sofa",
  "What does respect look like?": "aa-greeting",
  "Start with the greeting": "aa-frontdesk",
  "What you may hear, what not to read into": "aa-listen",
  "In someone’s home": "aa-home",
  "A name on the form": "aa-waiting",
  "An example handoff": "aa-phone",
  "Who gets the last word?": "aa-newspaper",
  "On stage in Saint Paul": "aa-stage",
  "The cultural heartbeat": "aa-music",
  "After the listening session": "aa-session",
  "Voice and storytelling: before you move on": "aa-mic",
  "What sits behind trust?": "aa-clinic",
  "Trauma and strength": "aa-choir",
  "The trust gap in health care": "aa-doctor",
  "The waiver assessment": "aa-assess",
  "Civil rights is a living record": "aa-history",
};

export const welcome = [
  { title: "What this brief helps you do", see: ["Meet people well", "Know what a form may land on"], as: "pair",
    say: ["The facts that follow are meant to help you meet people well: how family is named, what respect looks like, what a greeting carries, and what a form may land on."], more: ["A Note on This Guide|How to read this"] },
  { title: "Who this brief is about", see: ["African Americans, who are also called Black Americans", "African and Afro-Caribbean communities have their own pages"], as: "over",
    say: ["This brief is about African Americans, who are also called Black Americans.", "Somali, Nigerian, Liberian, Ethiopian, Eritrean, Ghanaian, Haitian, Cuban, and other African and Afro-Caribbean communities have their own pages."],
    more: ["A Note on This Guide", "A Note on This Guide|Who this is", "A Note on This Guide|Who this is not"] },
];

export const parts = [
  { name: "Identity and belonging", topic: 1,
    see: { "A story on the record": ["Denise describes herself as a Black Minnesotan and recalls her grandmother coming from Mississippi."] },
    act: ["Invite speakers to supply a short introduction and review edits before publication.", "Ask “How would you like me to introduce you?”"], slides: [
    { title: "Double consciousness", see: ["Being both Black and American"], as: "big", say: ["He called this double consciousness: the ongoing tension and synthesis between full participation in American life and the maintenance of a distinct, valued, deeply rooted Black cultural identity."],
      more: ["The Heart of the People", "The Heart of the People|Double consciousness"] },
    { title: "Not one life", see: ["Always defer to the person in front of you."], as: "photo", more: ["The Heart of the People|Not one life"] },
    { title: "Treat concepts as hypotheses", see: ["Hypotheses, not a script for the person in front of you"], as: "big", say: ["Treat them as hypotheses, not as a script for the person in front of you."], more: ["Core Concepts"] },
    { title: "Words you may hear", explore: "Open the ones that are new to you.", items: [
      ["Soul", "Core Concepts|Soul"], ["Sankofa", "Core Concepts|Sankofa"], ["Ubuntu", "Core Concepts|Ubuntu"], ["The cookout", "Core Concepts|The cookout"],
      ["The Talk", "Core Concepts|The Talk"], ["The race", "Core Concepts|The race"], ["The hustle", "Core Concepts|The hustle"], ["The ancestors", "Core Concepts|The ancestors"]] },
    { title: "Ideas people carry", explore: "Open the ones you want to know more about.", items: [
      ["Blackness", "Core Concepts|Blackness"], ["Respect", "Core Concepts|Respect"], ["Making a way out of no way", "Core Concepts|Making a way out of no way"], ["Black Excellence", "Core Concepts|Black Excellence"],
      ["Joy as resistance", "Core Concepts|Joy as resistance"], ["Code-switching", "Core Concepts|Code-switching"], ["The Black vote", "Core Concepts|The Black vote"], ["Pride in Black institutions", "Core Concepts|Pride in Black institutions"]] },
  ] },
  { name: "Place and memory", topic: 0,
    see: { "A route through the neighborhood": ["Construction of Interstate 94 displaced residents and split the neighborhood.", "A resident’s account might tell you whose front door was once a short walk away."] },
    act: ["Ask whose perspective is missing from attendance numbers.", "Ask “Where would you feel comfortable meeting, and what would make getting there easier?”"], slides: [
    { title: "How the community began", see: ["About 388,000 enslaved Africans were brought directly here", "The community grew here"], as: "pair", say: ["Of those, about 388,000 were brought directly to British North America and the United States.", "African Americans came into being through one of the largest forced migrations in history, and then through a life in North America that no other large enslaved population in the Americas matched: the community grew here."],
      more: ["Origins and the Founding of a People", "Origins and the Founding of a People|Across the Atlantic"] },
    { title: "What people brought", see: ["Music, the church, food, names", "The way family is held"], as: "photo", say: ["It lives in the music, the church, the food, the names, and the way family is held."],
      more: ["Origins and the Founding of a People|West and Central Africa", "Origins and the Founding of a People|What they brought"] },
    { title: "The Great Migration", see: ["About six million people moved, from the 1910s until the 1970s", "They left to escape racial violence and to find work, education and freedom"], as: "over",
      say: ["The driving force behind the mass movement was to escape racial violence, pursue economic and educational opportunities, and obtain freedom from the oppression of Jim Crow."],
      more: ["The Great Migration — Foundational Demographic Event", "The Great Migration — Foundational Demographic Event|What it transformed"] },
    { title: "South, North and back again", see: ["1910: about 90 percent lived in the South", "2020: roughly 55 percent"], as: "pair", say: ["In 1910, about 90 percent of Black Americans lived in the South.", "By 2020 the share had stabilized at roughly 55 percent, as the Reverse Migration (1970s–present) brought Black Americans from Northern cities back to Atlanta, Charlotte, Houston, Dallas, and other Southern metros of the New South."],
      more: ["The Geography of African America", "The Geography of African America|After the Great Migration", "The Geography of African America|Regions now"] },
    { title: "Black Minnesota", see: ["More than 450,000 Black Minnesotans", "Nearly 8 percent of the state (March 2024)"], as: "photo", say: ["Minnesota’s African American population is modest in absolute terms, more than 450,000 Black Minnesotans, nearly 8 percent of the state (Minnesota Compass, March 2024), and it is culturally significant and historically deep."],
      more: ["Minnesota and African American History", "Minnesota and African American History|Places"] },
    { title: "Minnesota’s Black history", see: ["Dred and Harriet Scott, Roy Wilkins, Lena O. Smith, Nellie Stone Johnson, Prince"], as: "photo", say: ["Lena O. Smith was Minnesota’s first Black female attorney (1921) and a civil rights pioneer."],
      more: ["Minnesota and African American History|Minnesota’s Black history includes"] },
  ] },
  { name: "Family and faith", topic: 2,
    see: { "A place to organize": ["In 1866, Robert Thomas Hickman and fellow worshippers founded Pilgrim Baptist Church in Saint Paul."],
      "A room can mean many things": ["What matters to her about the room is the quiet and the level entrance.", "The building alone tells us little about her beliefs."],
      "Different kinds of support": ["Denise wants Aunt Jo to introduce neighbors for the interviews.", "She wants to arrange her own ride."] },
    act: ["Describe the agreed role precisely.", "Ask “Who would you like involved today? What may I share with them?”"], slides: [
    { title: "Kinship, not only biology", see: ["A cousin may be as close as a sibling.", "Ask who should be in the room."], as: "photo", say: ["Ask who the person counts as close family, because a cousin may be as close as a sibling.", "All of this comes down to one working question: ask who should be in the room."],
      more: ["Family", "Family|Kinship, not only biology"] },
    { title: "What the numbers miss", see: ["Children counted with a single mother are often raised by a whole network"], as: "big", say: ["Many children formally counted as living with a single mother are in fact being raised by extended kinship networks that include grandmothers, aunts, fathers (even if not co-residing), godparents, and community elders."], more: ["Family|What the numbers miss"] },
    { title: "Who holds a family together", explore: "Open each one, then think about who you would ask.", items: [["Black matriarchs", "Family|Black matriarchs"], ["Fatherhood", "Family|Fatherhood"], ["Authority and children", "Family|Authority and children"], ["Elders", "Family|Elders"]] },
    { title: "When someone dies", see: ["Ask the family what they need, including time away from work or a program."], as: "photo", more: ["Family|Marriage and homegoing"] },
    { title: "The Black church", see: ["The most significant institution in African American history", "A spiritual, political, economic and cultural center"], as: "pair", say: ["The Black church is the most significant institution in African American history."], more: ["Religion|The Black church"] },
    { title: "Faith takes many forms", explore: "About 22 percent of African Americans are religiously unaffiliated, per Pew.", items: [["The picture as a whole", "Religion"], ["Christian denominations", "Religion|Major Black Christian denominations"], ["How people worship", "Religion|Distinctive features of Black worship"], ["The Black Muslim tradition", "Religion|Islam — the Black Muslim tradition"], ["African traditional religions", "Religion|African traditional religions and conjure"], ["People with no religion", "Religion|Religious “nones”"]] },
  ] },
  { name: "Respect in every meeting", opener: { title: "What does respect look like?", line: "Greetings, names, and the way people talk." }, slides: [
    { title: "Start with the greeting", see: ["Use a title and last name until the person invites you to do otherwise.", "Let the other person set the greeting."], as: "photo", more: ["Greetings", "Greetings|Address and honorifics", "Greetings|Physical greetings"] },
    { title: "What you may hear, what not to read into", see: ["Do not read eye contact or body language as a sign of attitude, honesty or disrespect."], as: "photo", more: ["Greetings|Verbal greetings", "Greetings|Eye contact and body language"] },
    { title: "Say the name right", see: ["Ask how to say a name.", "Ask, listen, repeat back, and get it right."], as: "over", more: ["Naming Conventions", "Naming Conventions|Religious names and surnames"] },
    { title: "The names are not the problem", see: ["The same résumé got fewer callbacks with a name like Lakisha or Jamal"], as: "big", say: ["The names are not the problem. The racism is.", "Bertrand and Mullainathan (2004) showed that identical résumés with names like Lakisha or Jamal received 50 percent fewer callbacks than those with names like Emily or Greg."],
      more: ["Naming Conventions|Historical patterns", "Naming Conventions|The 1960s–1970s African name revival", "Naming Conventions|Distinctive Black American names"] },
    { title: "The way people talk", see: ["AAVE is a legitimate, rule-governed dialect.", "Do not call it “broken” or “wrong,” in speech or in a case note."], as: "pair", say: ["It is not “broken English,” “incorrect English,” or “slang.”", "Do not call AAVE “broken” or “wrong,” in speech or in a case note."],
      more: ["Communication", "Communication|AAVE", "Communication|In the conversation", "Communication|Silence"] },
    { title: "In someone’s home", see: ["Greet each person when you enter.", "Follow the household’s lead."], as: "photo", say: ["Greet each person when you enter, and follow the household’s lead on a handshake, hug or nod."], more: ["Etiquette", "Etiquette|Dining", "Etiquette|Soul food"] },
    { title: "Space and time", see: ["Do not touch anyone’s hair or skin without an explicit invitation.", "If someone is late, first check time, transport, interpreter and work schedule."], as: "over", say: ["Do not touch anyone’s hair or skin without an explicit invitation.", "If someone arrives late or misses an appointment, first check the time, transport, interpreter and work schedule."], more: ["Etiquette|Personal space, time, dress, gifts"] },
    { title: "What to avoid", see: ["Do not ask one Black person to speak for all Black people"], as: "big", say: ["Tokenizing, meaning asking the Black person in the room to speak for all Black people, closes the meeting."], more: ["Etiquette|What respect looks like here"] },
    // Written for this course from the brief's own words; the feedback is the brief's.
    { quiz: true, scene: "A name on the form", situation: "You are about to call the next person into the meeting. You have not seen this name before, and you are not sure how to say it.", question: "What do you do first?", answers: [
      { text: "Use a shorter version of the name.", feedback: "Do not Anglicize or simplify creatively spelled names." },
      { text: "Ask the person how to say it, and repeat it back.", fits: true, feedback: "Ask, listen, repeat back, and get it right." },
      { text: "Call out the appointment time and skip the name.", feedback: "Pronouncing African American names correctly is a basic act of respect." }] },
    { guide: true },
  ] },
  { name: "Voice and storytelling", topic: 3,
    see: { "The Black press": ["The Minneapolis Spokesman and St. Paul Recorder began publishing in 1934."],
      "An everyday record": ["A case note says Denise declined transportation.", "She declined one pickup time."] },
    act: ["Separate what participants said from the team’s interpretation.", "Ask “What would you want the next person to understand?”"], slides: [
    { title: "How stories are told", explore: "Leave time for a person to tell the story in full.", items: [["Call and response", "Communication|Call and response"], ["Signifying and roasting", "Communication|Signifying, the dozens, roasting"], ["Storytelling and humor", "Communication|Storytelling and humor"]] },
    { title: "The cultural heartbeat", see: ["Black American music is one of the most globally influential cultural traditions", "Minneapolis was a major Black music center in the 1980s"], as: "photo", say: ["Per the Carnegie Hall Timeline of African American Music and the National Museum of African American History and Culture, Black American music is one of the most globally influential cultural traditions."],
      more: ["Music — The Cultural Heartbeat", "Music — The Cultural Heartbeat|Genres and origins", "Music — The Cultural Heartbeat|Memory and politics", "Music — The Cultural Heartbeat|Minnesota"] },
    { title: "Letters, art and sport", explore: "Sport is not the only excellence.", items: [["Literature and letters", ["Literature and Letters", "Literature and Letters|The record"]], ["Art, film and theater", "Art and Visual Culture"], ["Sports", "Sports"]] },
    { title: "Dates to plan around", explore: "Check these before you set a meeting or a deadline.", items: [["The year", ["Dates of Significance", "Dates of Significance|The year"]], ["Juneteenth", "Dates of Significance|Juneteenth"], ["Kwanzaa", "Dates of Significance|Kwanzaa"], ["Life-cycle events", "Dates of Significance|Life-cycle events"], ["Festivals and Minnesota dates", "Dates of Significance|Cultural festivals and Minnesota dates"]] },
  ] },
  { name: "Health, work and rights", opener: { title: "What sits behind trust?", line: "Racism today, health care, work, and the record people remember." }, slides: [
    { title: "This is current", see: ["Anti-Black racism remains a daily lived experience.", "This is not history. It is current."], as: "pair", say: ["Anti-Black racism remains a daily lived experience for African Americans across all classes, regions, and contexts.", "This is not history. It is current."], more: ["Other Considerations", "Other Considerations|Forms"] },
    { title: "Trauma and strength", see: ["Racial trauma is real, accumulating, and intergenerational.", "Church, family, music and ancestral practices are strengths"], as: "photo", say: ["Racial trauma is real, accumulating, and intergenerational.", "Church community, family, music, and ancestral practices are cultural strengths, and they are not a substitute for care."], more: ["Other Considerations|Trauma and mental health"] },
    { title: "The trust gap in health care", see: ["Believe reported pain.", "Listen to symptoms, and build trust over time."], as: "photo", say: ["Believe reported pain, listen to symptoms, and build trust over time."], more: ["Health and Healthcare|The trust gap", "Healthcare Encounters", "Healthcare Encounters|Trust and maternal health"] },
    { title: "A rate is not the person", see: ["Black Americans have worse outcomes in many conditions", "A rate is not the person."], as: "over", say: ["Black Americans have higher prevalence and worse outcomes in many conditions.", "A rate is not the person."], more: ["Health and Healthcare", "Health and Healthcare|Conditions"] },
    { quiz: true, scene: "The waiver assessment", situation: "During a waiver assessment, Mrs. Brown says her pain is a nine out of ten. She is calm as she says it.", question: "What do you do first?", answers: [
      { text: "Record that she looks comfortable.", feedback: "A waiver assessment that does not believe reported pain is a structural failure." },
      { text: "Record the pain as she reports it, and ask how it affects her day.", fits: true, feedback: "Believe reported pain, listen to symptoms, and build trust over time." },
      { text: "Ask her daughter whether the pain is really that bad.", feedback: "Take pain seriously; Black pain is under-treated, so believe reports." }] },
    { title: "Who else is in the picture", explore: "Open each one before you plan a meeting or a policy.", items: [["Black LGBTQ people", ["The Black LGBTQ Community", "The Black LGBTQ Community|Culture and gathering"]], ["Hair and the CROWN Act", ["Black Hair, Beauty, and Bodies", "Black Hair, Beauty, and Bodies|Forms", "Black Hair, Beauty, and Bodies|Beauty and colorism"]], ["Education", ["Education", "Education|HBCUs", "Education|School as a gate and a ladder"]], ["Business and work", ["Business and Work", "Business and Work|The tradition", "Business and Work|Style and networks", "Business and Work|Government and politics"]]] },
    { title: "Civil rights is a living record", see: ["Knowledge of this history is basic literacy.", "A DHS badge is not automatically help."], as: "photo", more: ["The Civil Rights Movement and Beyond", "The Civil Rights Movement and Beyond|Key moments", "The Civil Rights Movement and Beyond|The record"] },
  ] },
];

export const close = { name: "Take it to your work", slides: [
  { title: "At DHS", see: ["A dress and speech code that punishes locs, braids, or AAVE is not neutrality.", "Record who was reached and what follow-up happened."], as: "over",
    say: ["Workplace culture and service delivery are both candidates.", "A dress and speech code that punishes locs, braids, or AAVE is not neutrality."], more: ["How it hits DHS gates — the 40%"] },
  { title: "Use a count with its date", see: ["A rate is not the person.", "Date the vintage you cite."], as: "pair", more: ["Population Statistics", "Population Statistics|Geography", "Population Statistics|Minnesota, 2024", "Population Statistics|Key indicators, national, dated"] },
  { title: "Whose brief is this?", see: ["Shared race is not one culture", "Those communities have their own pages"], as: "over", say: ["Those communities have their own pages, and this page does not swallow them."], more: ["Diaspora and Adjacent", "Diaspora and Adjacent|In the world", "Diaspora and Adjacent|Recent African immigrants", "Diaspora and Adjacent|Afro-Caribbean communities", "Diaspora and Adjacent|Minnesota’s Black population"] },
] };

/** Books, places and media the brief names. The brief gives no addresses for them, so they are for reading, not links. */
export const reading = [["Before you start", "Recommended Resources"], ["Books", "Recommended Resources|Books — foundational"], ["National sources", "Recommended Resources|Public doors"], ["Minnesota", "Recommended Resources|Minnesota"], ["Black-owned media", "Recommended Resources|Black-owned media"]];

/** What the example handoff shows: the need, and who follows up. */
export const handoff = ["The need: a 7:15 wheelchair-accessible ride from the side entrance", "The follow-up: a call to Denise Friday by noon"];
