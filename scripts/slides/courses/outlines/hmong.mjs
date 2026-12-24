/** The plan of the Hmong Minnesotans course (see african-american.mjs for what each field means). */
export const course = { id: "hmongminnesota", slug: "hmong-minnesotans", minutes: 30, pictures: [], community: "Hmong" };

/**
 * The photograph for each slide that has one, by the slide's title. Every person in them is of the community the course
 * is about, in a setting that fits the slide (program owner, 2026-12-23). A slide not named here is drawn without one.
 */
export const shots = {
  "Hmong Minnesotans": "hm-desk",
};

export const welcome = [
  { title: "Say the name", see: ["Hmong is pronounced mung."], as: "big",
    say: ["The name is pronounced mung, because the H is silent, so if you say Huh-mong in a lobby, you have already told the household you did not study."], more: ["A Note on This Guide", "A Note on This Guide|How to read this"] },
  { title: "Who this brief is about", see: ["A majority of this community was born here", "St. Paul is a national hub, but it is not the whole map"], as: "over", say: ["The diversity inside this people is the point."],
    more: ["A Note on This Guide|Who this is", "A Note on This Guide|Who this is not"] },
];

export const parts = [
  { name: "A people and a war", opener: { title: "How did families come to Minnesota?", line: "A people without a state, a secret war, and a new home." }, slides: [
    { title: "Older than the camp", see: ["Older than Laos, the CIA file, and the refugee camp"], as: "big", say: ["Hmong peoplehood is older than Laos, older than the CIA file, and older than the refugee camp."], more: ["Origins and the Founding of a People", "Origins and the Founding of a People|Clan, language, writing", "Origins and the Founding of a People|What people brought"] },
    { title: "The Secret War", see: ["1961 to 1975", "Recruited by the United States, then left behind"], as: "over", say: ["From 1961 to 1975 the United States, through the CIA, recruited Hmong forces under General Vang Pao to fight in Laos — a war the Geneva Accords had said should not be there.", "When the United States left in 1975, the Pathet Lao and Vietnamese forces treated Hmong allied families as the enemy."], more: ["The Secret War, 1975, and the Camps — Foundational Event", "The Secret War, 1975, and the Camps — Foundational Event|The Secret War"] },
    { title: "The airlift and the walk", see: ["Most people were not on the planes; they walked"], as: "big", say: ["Most people were not on the planes; they walked, and Thai camps followed, Ban Vinai among the named ones, with years passing before resettlement."], more: ["The Secret War, 1975, and the Camps — Foundational Event|Airlift, walk, camps", "Conflict, War, and the State", "Conflict, War, and the State|Not a personality"] },
    { title: "People chose each other", see: ["Sponsors scattered families", "Clan brought them back together"], as: "pair", say: ["Secondary migration built Minnesota, because church sponsors scattered people and clan pulled them back together."], more: ["The Secret War, 1975, and the Camps — Foundational Event|Minnesota", "The Geography of the Hmong World", "The Geography of the Hmong World|Diaspora"] },
    { title: "Let the family say where home is", see: ["The person in front of you may never have been to Laos"], as: "photo", say: ["Frogtown is not the whole, and the person in front of you may never have been to Laos, so let the family tell you where home has been."], more: ["The Geography of the Hmong World|In Minnesota", "Minnesota and Hmong History", "Minnesota and Hmong History|Places, not a blob", "Minnesota and Hmong History|Institutions"] },
  ] },
  { name: "Names, clan and language", opener: { title: "What can the form not see?", line: "Clan names, two dialects, and a yes that needs checking." }, slides: [
    { title: "The last name is a clan name", see: ["The same last name often means the same clan", "Every Lee is not related"], as: "over", say: ["The same last name often means the same clan, and marriage is supposed to be outside the clan.", "Every Lee is not related, and two Lees in a household are not automatically a married couple, because they may be clan-kin of a kind your form does not have a box for."], more: ["Naming Conventions", "Naming Conventions|Given names"] },
    { title: "Two varieties, one label", see: ["White Hmong and Green Hmong", "Confirm which one this household speaks"], as: "pair", say: ["The two varieties are White Hmong and Green Hmong / Mong Leng, and you confirm which one this household speaks, because an interpreter labeled Hmong who does not speak this household’s dialect still will not work."], more: ["Origins and the Founding of a People|White Hmong and Green Hmong", "Language and Communication"] },
    { quiz: true, scene: "The interpreter request", situation: "A grandmother needs an interpreter for a home visit. Your request form says only “Hmong.”", question: "What do you do first?", answers: [
      { text: "Send the request as it is.", feedback: "An interpreter labeled Hmong who does not speak this household’s dialect still will not work." },
      { text: "Ask which variety the household speaks, and write it on the request.", fits: true, feedback: "You do not need to become a linguist, but you do need to put the variety on the interpreter request." },
      { text: "Ask a Hmong coworker to come along.", feedback: "A Hmong coworker is not the interpreter, and the interpreter line is still yours to book." }] },
    { title: "Before you treat a yes as agreement", see: ["Ask again, plainly", "Embarrass no one"], as: "pair", say: ["Before you treat a yes as agreement, ask again, plainly and without embarrassing anyone."], more: ["Core Concepts|Checking for agreement", "Language and Communication|Tone and yes"] },
    { title: "Memory in cloth, voice and reed", explore: "This is not a people without letters.", items: [["Literature", ["Literature", "Literature|Letters"]], ["Story cloth", ["Art", "Art|Guest"]], ["Music", ["Music", "Music|Not entertainment"]], ["Sports", ["Sports", "Sports|Not a case plan"]]] },
  ] },
  { name: "Family, faith and respect", opener: { title: "Who should be in the room?", line: "Clan, elders, healers, pastors and greetings." }, slides: [
    { title: "More than a nuclear form", see: ["About 4.3 people in the average household", "The one who gives care may not match the checkbox"], as: "over", say: ["Households are larger than a nuclear English form, and Compass puts the average household size at about 4.3.", "Elders, in-laws, adult children, and clan obligation sit in the same week, which means the person who cares for the child may not match the waiver checkbox."], more: ["Family", "Family|Household size", "Family|Marriage and labor"] },
    { title: "Ask who counts as kin", see: ["Kwvtij: clan-kin"], as: "photo", say: ["Kwvtij — clan-kin — is not a metaphor, so ask who the person counts as kin."], more: ["Hmoob / Moob — the heart of a people", "Hmoob / Moob — the heart of a people|In Minnesota", "Hmoob / Moob — the heart of a people|Kwvtij"] },
    { title: "Ideas people carry", explore: "Hypotheses, not a script for the person in front of you.", items: [["Clan", ["Core Concepts", "Core Concepts|Clan"]], ["Ancestors", "Core Concepts|Ancestors"], ["Txiv neeb: the healer", "Core Concepts|Txiv neeb"], ["Christianity", "Core Concepts|Christianity"], ["Soul-calling and soul-loss", "Core Concepts|Hu plig / poob plig"], ["Farming and market", "Core Concepts|Farming and market"]] },
    { title: "Pastor or healer", see: ["If they name a healer, listen."], as: "photo", say: ["A pastor or a txiv neeb is the case plan when this family asked for that.", "Traditional practice is not witchcraft, and church is not the evolved version."], more: ["Religion and Healing", "Religion and Healing|Pastor and healer"] },
    { title: "When a funeral meets your deadline", see: ["Name the conflict instead of punishing it"], as: "big", say: ["You still keep medical and legal time, and you name the conflict instead of punishing it."], more: ["Religion and Healing|Funerals"] },
    { title: "In the home", see: ["Follow the greeting you are given", "In a home with an altar, ask where to sit."], as: "over", say: ["Wait to see how the person greets you, and follow their lead.", "In a home with an altar, ask where to sit."], more: ["Greetings", "Greetings|Names", "Etiquette", "Etiquette|Time and the plan", "Hair, Dress, and Body", "Hair, Dress, and Body|Hair and silver"] },
    { title: "Plan around the year", explore: "A calendar click is not community engagement.", items: [["Hmong New Year", "Dates of Significance"], ["May 14 and public life", "Dates of Significance|May 14 and public life"]] },
  ] },
  { name: "Health, school and safety", opener: { title: "What keeps people away?", line: "Late answers, English-only forms, and fear at the door." }, slides: [
    { title: "Late is the finding", see: ["Identification is not a community personality"], as: "big", say: ["Late identification is the finding, and identification is not a community personality, so date the study when you cite it."], more: ["Health", "Health|Under-count"] },
    { quiz: true, scene: "A delay at age three", situation: "A father says his daughter does not answer to her name. He says the family has held a soul-calling, and he asks what services exist.", question: "What do you do first?", answers: [
      { text: "Tell him the ceremony and the services do not mix.", feedback: "They can sit next to a fierce wish for services, and you can hold both at once." },
      { text: "Take the concern seriously and help him get the screening, with both in the plan.", fits: true, feedback: "They can sit next to a fierce wish for services, and you can hold both at once." },
      { text: "Skip the screening for now.", feedback: "Inventing a rate does not help, and skipping screening because “Hmong families don’t have that” does not help either." }] },
    { title: "At the visit", see: ["Confirm the variety, offer gender match, and ask who should hear."], as: "photo", more: ["Health-care and Human-service Encounters", "Health-care and Human-service Encounters|In the encounter"] },
    { title: "School has to reach the parent", see: ["Limited English is not illiteracy"], as: "photo", say: ["A parent who speaks fluent Hmong and limited English is not illiterate."], more: ["Education", "Education|Language at the door"] },
    { title: "Fear is not noncompliance", see: ["Collect the status the work requires, and not more"], as: "big", say: ["It changes who opens the door, who signs, and who will not put a relative’s name on a form, so collect the status the work requires, and not more, because fear is not noncompliance."], more: ["Other Considerations", "Other Considerations|Marriage, disability, status", "Other Considerations|History that still sits in the room"] },
    { title: "Use the name the person uses", see: ["Do not share what they tell you unless a rule requires it"], as: "photo", say: ["Use the name the person uses, and do not share what they tell you unless a rule requires it."], more: ["LGBTQ", "LGBTQ|Law"] },
  ] },
];

export const close = { name: "Take it to your work", slides: [
  { title: "At DHS", see: ["Record who was reached and what follow-up happened", "Hmong staff are not the interpreter pool"], as: "over", say: ["Notices and comment: do not count an eList and an English PDF as reaching this community, and record who was reached and what follow-up happened.", "Workforce: Hmong staff are not the interpreter pool, and they are not the community."], more: ["How it hits DHS gates — the 40%", "Work, Markets, and Government", "Work, Markets, and Government|Relationship and the notice"] },
  { title: "Use a count with its date", see: ["Counts disagree because definitions disagree"], as: "photo", say: ["Counts disagree because definitions disagree, so date the number."], more: ["Counts, Dated", "Counts, Dated|Other counts"] },
  { title: "Open the right page", see: ["Some households are mixed, so ask this household"], as: "photo", say: ["Open the Karen brief for Karen, and open this one for Hmong; some households are mixed, so ask this household."], more: ["Adjacent Peoples — Do Not Mash", "Adjacent Peoples — Do Not Mash|Open the right page"] },
] };
export const readLine = "Use these resources yourself before you ask a colleague to explain, and pay partners.";
export const reading = [["Sources and partners", "Doors and Sources"], ["Where to learn more", "Doors and Sources|Where to learn more"]];
