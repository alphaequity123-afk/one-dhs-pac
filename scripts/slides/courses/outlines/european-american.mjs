/** The plan of the European American Minnesota course (see african-american.mjs for what each field means). */
export const course = { id: "euroamerican1", slug: "european-american-minnesota", minutes: 25, pictures: [], community: "European American" };

/**
 * The photograph for each slide that has one, by the slide's title. Every person in them is of the community the course
 * is about, in a setting that fits the slide (program owner, 2026-12-23). A slide not named here is drawn without one.
 */
export const shots = {
  "European American Minnesota": "ea-desk",
};

export const welcome = [
  { title: "What this brief helps you do", see: ["See these traditions as culture", "Defer to the family in front of you"], as: "pair",
    say: ["Always defer to the family in front of you, and open the people brief that matches the household you are actually meeting rather than relying on this page to describe them."], more: ["A Note on This Guide|How to read this"] },
  { title: "Who this brief is about", see: ["A set of historic cultures, not one people", "It does not claim that racism is symmetrical"], as: "over", say: ["This brief does not describe one white people, and it is not a substitute for the briefs on Somali, Hmong, and African American communities or on the eleven nations."],
    more: ["A Note on This Guide", "A Note on This Guide|Who this is", "A Note on This Guide|Who this is not"] },
];

export const parts = [
  { name: "Name the stream", opener: { title: "Which tradition do you mean?", line: "German, Norwegian, Irish, Finnish and more, each with its own story." }, slides: [
    { title: "Separate traditions", see: ["German, Norwegian, Swedish, Finnish, Irish, Czech, Polish"], as: "photo", say: ["The full mosaic, stream by stream, is still deepening, but it is already clear that German, Norwegian, Swedish, Finnish, Irish, Czech, and Polish are separate grammars rather than a race poster."], more: ["Origins and the Founding of Settler Cultures Here|What people brought", "Diaspora and Adjacent", "Diaspora and Adjacent|Adjacent doors"] },
    { title: "The nations were already here", see: ["Settler cultures arrived after the Indigenous nations"], as: "big", say: ["The settler cultures of Minnesota arrived in layers after the Indigenous nations who were already here: first the French, then the Yankees, then the large German and Scandinavian streams, followed by Irish, Slavic, and other groups, each of which built its presence through homestead, railroad, church, and cooperative institutions."], more: ["Origins and the Founding of Settler Cultures Here", "Origins and the Founding of Settler Cultures Here|History for the meeting", "Migration and Foundational Events", "Migration and Foundational Events|Foundational events", "Migration and Foundational Events|Who you meet"] },
    { title: "Name the stream and the town", see: ["The Iron Range is not a Minneapolis suburb."], as: "photo", say: ["Name the stream and the town together, since the Iron Range is not a Minneapolis suburb."], more: ["Geography", "Geography|Homeland", "Geography|Minnesota"] },
    { title: "Use a count with its date", see: ["One person can appear in more than one count", "The overlap is the point"], as: "pair", say: ["People could report more than one ancestry, which is why one person can appear in more than one of these counts."], more: ["Statistics", "Statistics|Counts", "Statistics|What the count is not"] },
  ] },
  { name: "The unmarked default", opener: { title: "Neutral for whom?", line: "Fairness, time, disagreement and “professional.”" }, slides: [
    { title: "“We treat everyone the same”", see: ["Ask who the rule was built for"], as: "big", say: ["When a unit says “we don’t see color, we treat everyone the same,” ask what that rule assumes about the people it serves and who it was built for."], more: ["Heart — Unmarked Grammar", "Heart — Unmarked Grammar|In this state"] },
    { title: "Four habits to test", explore: "Open each one, then look for it in your own unit.", items: [["Fairness", ["Core Concepts", "Core Concepts|Identical process and fairness"]], ["Disagreement", "Core Concepts|Disagreement"], ["Time", "Core Concepts|Time and appointments"], ["Restraint", "Core Concepts|Restraint and professionalism"]] },
    { quiz: true, scene: "A gentle no", situation: "You suggest a date for a home visit. The person says, “Well, we’ll see,” and changes the subject.", question: "What do you do first?", answers: [
      { text: "Put the date in the calendar.", feedback: "Ask directly, and treat a gentle no as a no." },
      { text: "Ask directly whether the date works, and accept a no.", fits: true, feedback: "Say what you mean, and ask directly whether the person agrees." },
      { text: "Send three more dates by email.", feedback: "Whether someone answers bluntly or gently, ask whether they agree." }] },
    { title: "The habits at work", see: ["Name it without mocking it"], as: "photo", say: ["Name it without mocking it, and at the same time do not let it write the cap and call that “just being adult,” because an unmarked habit can quietly set limits on a household."], more: ["Minnesota", "Minnesota|Places", "Minnesota|Partners", "Communication", "Communication|Language", "Etiquette", "Etiquette|In the home", "Etiquette|Time"] },
    { title: "Dress and hair", see: ["The unmarked is not neutral"], as: "photo", say: ["Do not police dress, and do not treat the unmarked as neutral when it is one culture’s standard."], more: ["Hair and Dress", "Hair and Dress|Dress"] },
  ] },
  { name: "Households and everyday life", opener: { title: "What matters to this household?", line: "Family, names, faith and the calendar." }, slides: [
    { title: "“Just the parents” is a choice", see: ["Ask who should be in the room.", "The person who talks may not be the one who decides"], as: "photo", say: ["Inviting “just the parents” is already a design choice rather than a neutral default, so ask who should be in the room."], more: ["Family", "Family|Who is in the household", "Family|Who speaks"] },
    { title: "Greetings and names", see: ["Ask how this person wants to be greeted and addressed", "Ask which name order this person uses"], as: "over", say: ["Ask how this person wants to be greeted and addressed, whether with a handshake, a first name, or a title.", "Ask which name order this person uses, because first, middle, and last is one convention among many."], more: ["Greetings", "Greetings|Titles", "Greetings|This room", "Naming", "Naming|How to file"] },
    { title: "Faith and the calendar", explore: "Religion and ethnicity are not the same.", items: [["Religion and healing", ["Religion and Healing", "Religion and Healing|Streams", "Religion and Healing|Practice"]], ["Dates and calendar", ["Dates and Calendar", "Dates and Calendar|Calendar"]], ["LGBTQ people", ["LGBTQ", "LGBTQ|This person"]]] },
    { quiz: true, scene: "The shared holiday", situation: "Your team plans an end-of-year lunch. A colleague says, “Everyone here grew up with this.”", question: "What do you do first?", answers: [
      { text: "Plan the lunch around the food most people know.", feedback: "Which dates matter differs by household, so ask." },
      { text: "Ask the team which dates and foods matter to them.", fits: true, feedback: "Which dates matter differs by household, so ask." },
      { text: "Cancel the lunch.", feedback: "Name it without mocking it, and at the same time do not let it write the cap and call that “just being adult,” because an unmarked habit can quietly set limits on a household." }] },
    { title: "Music, sport, letters and art", explore: "Ask what, if any, matters to this household.", items: [["Music", ["Music", "Music|Variation"]], ["Sports", ["Sports", "Sports|Not the whole person"]], ["Literature", ["Literature", "Literature|Literacy in the lobby"]], ["Art", ["Art", "Art|Guest"]]] },
  ] },
  { name: "Health, school, work and the record", opener: { title: "Who do the defaults work for?", line: "The clinic, the school, the workplace and civil rights." }, slides: [
    { title: "The clinic’s defaults", see: ["English, on time, a nuclear family", "Believe reported pain for everyone"], as: "photo", say: ["Ask whether the clinic’s defaults of English, on-time, and a nuclear family work for this household."], more: ["Healthcare Encounters", "Healthcare Encounters|Language", "Healthcare Encounters|The meeting", "Health", "Health|Access"] },
    { title: "School and work", see: ["Ask what school and college mean to this family.", "Identity is not a staffing plan"], as: "over", say: ["Ask what school and college mean to this family.", "Identity is not a staffing plan, and this unmarked system is still the system everyone works inside, whoever happens to sit at the desk."], more: ["Education", "Education|School and language", "Business and Work", "Business and Work|Work", "Business and Work|Staff"] },
    { title: "The record still stands", see: ["Racism is a structure"], as: "big", say: ["Racism is a structure rather than a both-sides placement-rate argument."], more: ["Other Considerations", "Other Considerations|Named harms", "Civil Rights Memory", "Civil Rights Memory|The badge"] },
  ] },
];

export const close = { name: "Take it to your work", slides: [
  { title: "At DHS", see: ["Treating everyone the same can keep the same gates in place"], as: "photo", say: ["360° does not cancel the record, but it does explain how a majority-white institution that treats everyone the same keeps reproducing the same gates while calling the result professionalism."], more: ["How it hits DHS gates — the 40%"] },
] };
export const readLine = "Open the stream this household names rather than the one you assume.";
export const reading = [["Where to start", "Resources"], ["Public sources", "Resources|Public doors"], ["How to use them", "Resources|Where to learn more"]];
export const next = [["Minnesota culture: the full brief", "The state’s own habits and history.", "minnesota"], ["American culture: the full brief", "The national habits this one sits in.", "american"]];
