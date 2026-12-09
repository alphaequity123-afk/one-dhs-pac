/**
 * One applied practice per community course.
 *
 * The skill practised is the same for every community and it is not knowledge of the community: notice
 * the generalization you are about to act on, ask the person, and adapt what you do. A practice that
 * rewarded "knowing what this community wants" would contradict the program's own requirement that
 * community information is preparation, never a profile of the person in front of you, and it would
 * teach the wrong instinct.
 *
 * So each situation shows a staff member holding something they learned and deciding what to do with
 * it. The choices are moves, not facts. Every situation is invented. Each one is anchored on a subject
 * the community course itself covers — naming, language, family, dates of significance, history and
 * trust — so no claim is made here that the course does not already carry.
 *
 * Nothing is scored and nothing is stored. The reader's notes stay on the open page.
 */

export type PracticeChoice = {
  text: string;
  /** What the move is, for the reader: not a mark. */
  move: "acts on the generalization" | "asks the person" | "adapts the process" | "avoids the subject";
  feedback: string;
};

export type CommunityPractice = {
  /** Matches the course slug `cultural-intelligence-<id>`. */
  id: string;
  /** The course's own title, so the heading matches what the reader opened. */
  community: string;
  /** What the course covers that this situation draws on. */
  anchor: string;
  situation: string;
  choices: PracticeChoice[];
  /** Questions to use instead of the assumption. */
  questions: string[];
  /** One thing to carry into the week. */
  carry: string;
};

export const COMMUNITY_PRACTICE_SKILL = {
  heading: "Practise the move, not the facts",
  explanation:
    "What the course gives you is preparation. It does not tell you what the next person wants. The skill is noticing the moment you are about to act on something general, asking instead, and changing what you do with the answer.",
  moves: [
    "Notice the generalization you are about to act on.",
    "Ask the person, in a way that does not make them explain their whole culture.",
    "Adapt the process, not the person.",
  ],
} as const;

export const COMMUNITY_PRACTICES: CommunityPractice[] = [
  {
    id: "somali",
    community: "Somali Minnesota",
    anchor: "Naming conventions, and interpreters",
    situation:
      "Illustrative situation: You are preparing a benefits review appointment. The file shows three names and no family name in the field your form calls \"last name\". A colleague tells you that the second name is always the father's, so you should file it as the surname and move on. The appointment is in ten minutes.",
    choices: [
      {
        text: "File the second name as the surname, as your colleague described.",
        move: "acts on the generalization",
        feedback:
          "This is the move worth catching. Your colleague may be broadly right about the naming pattern and still leave you wrong about this person: how someone's name is recorded elsewhere, what they are called, and what they want on a letter are three different things. Acting on the pattern also puts the error into every record and notice that follows, where it is much harder to undo than it is to ask.",
      },
      {
        text: "Ask how they want their name recorded, and what they would like to be called in the appointment.",
        move: "asks the person",
        feedback:
          "This is the move. It takes one question, it treats the person as the authority on their own name, and it does not ask them to explain Somali naming to you. Record the answer where the next worker will see it, so they do not have to ask again — asking once is respectful, asking at every contact is a burden.",
      },
      {
        text: "Use the whole string as written in every field so nothing is lost.",
        move: "avoids the subject",
        feedback:
          "Careful but not sufficient. It avoids guessing, which is good, and it still leaves the person addressed oddly in letters and called the wrong thing at the counter. Avoiding the question is not the same as answering it.",
      },
      {
        text: "Note that your form has one field for a concept that does not fit, and raise it with whoever owns the form.",
        move: "adapts the process",
        feedback:
          "This is the move that outlasts the appointment. The mismatch is in the form, not in the person, and you have just found a barrier that affects everyone whose name does not fit the field. Do this as well as asking — not instead of it, since the person in front of you still needs the appointment to go well.",
      },
    ],
    questions: [
      "How would you like your name written on letters from us?",
      "What should I call you today?",
      "Is your name recorded differently anywhere else that we should match?",
    ],
    carry:
      "Find one form or letter template in your own work with a field that assumes a name shape. Write down what it would take to change it.",
  },
  {
    id: "hmong",
    community: "Hmong Minnesota",
    anchor: "Family, and who takes part in a decision",
    situation:
      "Illustrative situation: You are arranging support planning for an older adult. Four family members arrive with the person and expect to be in the room. Your meeting template has one line for \"client\" and one for \"authorized representative\". You remember a course saying that decisions are often made with family rather than alone.",
    choices: [
      {
        text: "Explain that the meeting is for the person and their authorized representative, and ask the others to wait.",
        move: "acts on the generalization",
        feedback:
          "This treats the template as the rule and the people as the exception. It may also be the move that ends the planning: a person who has to choose between your process and the people who will actually provide the support will often choose the people, and may not come back.",
      },
      {
        text: "Ask the person who they want in the room and what each person's part is.",
        move: "asks the person",
        feedback:
          "This is the move, and note what it protects. Family involvement is common in many communities and it is not universal within any of them — this person may want everyone there, or may want one person, or may want to be asked privately. Only they can say, and asking keeps the choice theirs rather than their family's or yours.",
      },
      {
        text: "Let everyone in, since the course said family involvement is usual here.",
        move: "acts on the generalization",
        feedback:
          "This looks like the respectful choice and it skips the same step as refusing them. You have decided for the person using something general. Informed choice means the person decides who is present, including deciding to exclude a relative — which is exactly the decision that becomes impossible once the room is full.",
      },
      {
        text: "Offer the choice in a way the room allows: ask privately first, then bring in whoever they name.",
        move: "adapts the process",
        feedback:
          "This is the strongest version. It takes the question out of the room where it is hard to answer honestly, and it adapts your process rather than asking the family to adapt to your template. Write down what you changed, because your template will meet this again next week.",
      },
    ],
    questions: [
      "Who would you like with you for this conversation?",
      "Is there anything you would rather we talk about with just you?",
      "Who helps you with decisions like this, and what do you want their part to be?",
    ],
    carry:
      "Look at one meeting template you use. Note where it assumes how many people are present and who speaks.",
  },
  {
    id: "karen",
    community: "Karen Minnesota",
    anchor: "History, displacement and trust in services",
    situation:
      "Illustrative situation: A family you are working with has missed two appointments and has not returned calls from the office. Your colleague suggests closing the case for non-engagement. You know from the course that many Karen families came to Minnesota after long periods in camps, and that contact from officials has not always been safe.",
    choices: [
      {
        text: "Close the case for non-engagement, as the procedure allows.",
        move: "acts on the generalization",
        feedback:
          "Procedurally available and it answers the wrong question. Non-engagement describes what your records show, not why. Closing converts an unanswered call into a lost service, and the person carries that cost, not the office.",
      },
      {
        text: "Record that distrust of officials is likely, given the community's history, and try again later.",
        move: "acts on the generalization",
        feedback:
          "This is sympathetic and it is still a profile. You have written a reason into the file that you have not checked, and it may be entirely wrong — the missed appointments could be a shift pattern, a bus route, a phone passed between family members, or a letter that arrived in a language nobody in the house reads. A kind assumption is still an assumption, and it can stop you asking.",
      },
      {
        text: "Find out how this family prefers to be contacted, and what made the appointment times difficult.",
        move: "asks the person",
        feedback:
          "This is the move. It treats the missed appointment as information about your process rather than about their character. What history gives you here is patience and a reason to try a second route, not a conclusion about why.",
      },
      {
        text: "Change what you can change: offer a time outside work hours, a different place, or contact through someone they already trust.",
        move: "adapts the process",
        feedback:
          "This is the move that usually works, and it tests the assumption by doing. If the family engages once the time and route change, the barrier was yours. Note what you altered, because the next family will meet the same default.",
      },
    ],
    questions: [
      "What time of day is actually possible for you?",
      "How would you prefer we reach you, and who is the right person to call?",
      "Was there anything about the letter or the place that made it hard to come?",
    ],
    carry:
      "Take one case marked non-engagement and write down three things about your own process that could explain it.",
  },
  {
    id: "oromo",
    community: "Oromo Minnesota",
    anchor: "Language variation, and interpreters",
    situation:
      "Illustrative situation: You book an interpreter for a home visit. The scheduling system offers \"Ethiopian\" as a language. The person's file says they speak Oromo. A colleague says to book Amharic because it is the official language and the interpreter will manage.",
    choices: [
      {
        text: "Book Amharic, since the interpreter will manage.",
        move: "acts on the generalization",
        feedback:
          "This is the move to catch, and it is worth being plain about the cost. Oromo and Amharic are different languages, and the reason the official language is the official language is itself part of a political history that may matter to this person. \"The interpreter will manage\" means the person will manage, in a language that may not be theirs, during a conversation about their own support.",
      },
      {
        text: "Book Oromo, and confirm with the person which language and dialect they want.",
        move: "asks the person",
        feedback:
          "This is the move. The file gives you a starting point, not an answer: ask which language they want for this conversation, and whether a particular dialect or a particular interpreter's background matters. Written and spoken preference can also differ.",
      },
      {
        text: "Ask the person's adult child to interpret, since they are usually there anyway.",
        move: "acts on the generalization",
        feedback:
          "Convenient and it changes what the person can say. A relative in the interpreter's seat is also a relative, with their own view of the right outcome, and the person may not raise money, risk, safety or disagreement in front of them. It also hands a child responsibility for their parent's service.",
      },
      {
        text: "Report that the scheduling system offers a country where it should offer a language.",
        move: "adapts the process",
        feedback:
          "This is the structural half, and it is the half that helps people you will never meet. A system that lists \"Ethiopian\" will keep producing this error for every worker who uses it. Do both: book correctly today, and tell whoever owns the list.",
      },
    ],
    questions: [
      "Which language would you like for this conversation?",
      "Is there a dialect or a particular interpreter you would prefer, or prefer not to have?",
      "Would you like letters in this language too, or a different one?",
    ],
    carry:
      "Check one list or dropdown in a system you use that names languages. Note any entry that is a country, not a language.",
  },
  {
    id: "korean",
    community: "Korean Minnesota",
    anchor: "Foundational events, and assumptions about who is in a family",
    situation:
      "Illustrative situation: You are completing a family history section with a Korean American client in her fifties. She says she was adopted and raised in a small Minnesota town, and that she does not have the medical history your form asks for. The form will not submit without it, and you have another appointment in fifteen minutes.",
    choices: [
      {
        text: "Enter \"unknown\" and move on, since the form needs something.",
        move: "avoids the subject",
        feedback:
          "Reasonable under time pressure, and it loses the point. \"Unknown\" in a medical history field may later be read as \"not asked\" or as a gap in her care. It also closes a conversation she has just opened about something that will keep coming up every time she meets a form like yours.",
      },
      {
        text: "Ask the course's material about Korean family structure to fill in what is typical.",
        move: "acts on the generalization",
        feedback:
          "This is the clearest version of the error the whole practice is about. General knowledge about Korean families tells you nothing about this woman, who was raised in a Minnesota town and has told you so. Filling a medical record from a cultural generalization would be wrong as practice and unsafe as data.",
      },
      {
        text: "Ask what she does know, what she would like recorded, and what she would rather not repeat next time.",
        move: "asks the person",
        feedback:
          "This is the move. She is the only source, and she has probably answered this question many times. Asking what she wants recorded gives her some control over a form that keeps asking her for something she cannot supply.",
      },
      {
        text: "Record it as she describes it and raise that the field assumes a family medical history exists.",
        move: "adapts the process",
        feedback:
          "This is the lasting half. A required field that assumes known biological family affects adoptees, people in care, people estranged from family and people whose records were lost — a wide group whose only shared feature is that your form does not fit them. That is a barrier worth naming where it can be fixed.",
      },
    ],
    questions: [
      "What would you like us to record here?",
      "Is there anything you would rather not be asked again at the next appointment?",
      "What do you need from us that this form is not asking about?",
    ],
    carry:
      "Find one required field in your own work that assumes a kind of family. Write down who it excludes.",
  },
  {
    id: "mexican",
    community: "Mexican Minnesota",
    anchor: "Language variation, and what a name tells you",
    situation:
      "Illustrative situation: A new referral arrives with a Spanish surname. You book a Spanish interpreter and prepare the Spanish version of the notice. When you meet, the person speaks English with you throughout and asks why an interpreter is in the room.",
    choices: [
      {
        text: "Explain that it is standard for Spanish-surnamed clients, so nothing is missed.",
        move: "acts on the generalization",
        feedback:
          "This is the move to catch, and the phrase \"standard for\" is the signal. A surname is not a language. The person in front of you has just been told, in effect, that your office assumed something about her from her name, and she now has to decide whether correcting it is worth the trouble.",
      },
      {
        text: "Apologize, ask what she would prefer for this conversation and for letters, and record the answer.",
        move: "asks the person",
        feedback:
          "This is the move, including the recording. Her preference may differ between speaking and reading, and between a routine letter and a decision notice. Writing it down means the next worker does not repeat the assumption — which is the part she will actually notice.",
      },
      {
        text: "Keep the interpreter, since it costs nothing to have one present.",
        move: "acts on the generalization",
        feedback:
          "It is not free to her. An extra person in a conversation about her household changes what she will say, and keeping the interpreter after she has asked why tells her the assumption stands. It also books an interpreter away from someone who needed one.",
      },
      {
        text: "Find out why the referral triggered a language booking, and whether a name is driving it.",
        move: "adapts the process",
        feedback:
          "This is the useful question. If a surname is quietly setting the language flag — in a template, a habit or a workflow rule — then this will happen to many people, and some of them will not say anything. That is the version worth fixing.",
      },
    ],
    questions: [
      "What language would you like for this conversation?",
      "What language would you like letters and notices in?",
      "Would you like an interpreter at future appointments, or not?",
    ],
    carry:
      "Check how language preference gets set in your own workflow. Note whether a name can set it without anyone asking.",
  },
  {
    id: "rural",
    community: "Rural Minnesota (place, not a race)",
    anchor: "Place as a condition of access, not a culture",
    situation:
      "Illustrative situation: A person lives 40 miles from the nearest office. Your service requires two in-person appointments three weeks apart. He misses the second. The note on file reads \"appears unmotivated\". You know the course treats rural as a place with conditions, not a culture with traits.",
    choices: [
      {
        text: "Accept the note and offer motivational support alongside the service.",
        move: "acts on the generalization",
        feedback:
          "This takes a judgment about a person and builds a plan on it. \"Appears unmotivated\" is not an observation; it is a conclusion with the evidence removed. Eighty miles of driving, one vehicle in a household, a shift that cannot move and no transit are all invisible in that phrase.",
      },
      {
        text: "Ask what getting to the second appointment would actually have taken.",
        move: "asks the person",
        feedback:
          "This is the move, and it usually produces a number: miles, hours, a day's lost pay, a borrowed car. Those are conditions you can sometimes change, which is more than you can do with a judgment about motivation.",
      },
      {
        text: "Treat rural distance as the explanation and record it as a barrier.",
        move: "acts on the generalization",
        feedback:
          "Closer, and still a conclusion drawn without him. Distance is the likely barrier and it may not be the operative one — it could be a work pattern, a caring responsibility, a health day, or a letter that arrived after the date. Recording the plausible reason stops you finding the real one.",
      },
      {
        text: "Ask what your service requires to be in person, and whether this appointment is one of them.",
        move: "adapts the process",
        feedback:
          "This is the question with the most reach. Requirements accumulate by habit, and \"in person\" is often one of them. If the second appointment could be a phone call for anyone who asks, the barrier disappears for every person at a distance, not just this one.",
      },
    ],
    questions: [
      "What would it take for you to get here — time, travel, cost?",
      "Would a call or a video appointment work better for this step?",
      "Is there a time of day or week that is genuinely possible?",
    ],
    carry:
      "Take one in-person requirement in your own service. Write down why it is in person and what would change if it were not.",
  },
  {
    id: "ukrainian",
    community: "Ukrainian Minnesota",
    anchor: "Dates of significance, and recent arrival",
    situation:
      "Illustrative situation: You are planning a community information session. A colleague suggests a date and adds that it would be a good chance to acknowledge the war, and to ask attendees to share their experiences so staff understand better. Your Culture Calendar shows an observance that week.",
    choices: [
      {
        text: "Go ahead as suggested: mark the date and invite people to share their experiences.",
        move: "acts on the generalization",
        feedback:
          "Well meant, and it puts the cost on the attendees. Asking people to narrate displacement so that staff can understand turns an information session into unpaid teaching, in public, about the worst thing that has happened to them. Some will do it; some will not come back.",
      },
      {
        text: "Check what the observance that week actually is, and what the session is for.",
        move: "asks the person",
        feedback:
          "This is the first move and it is nearly free. The Culture Calendar names the observance and its source; a date you have not read is a date you may get wrong, and solemn and celebratory occasions are not interchangeable. Then ask what people came for — which is usually the service, not a commemoration.",
      },
      {
        text: "Avoid the subject entirely so nobody is put on the spot.",
        move: "avoids the subject",
        feedback:
          "Safer than the first option and still a decision made for people. Silence can read as indifference, and some attendees may want the date marked. The difference that matters is between offering and requiring: an acknowledgement people can take or leave is not the same as a request to speak.",
      },
      {
        text: "Make the session about what people need from the service, and offer the acknowledgement without asking anyone to speak.",
        move: "adapts the process",
        feedback:
          "This is the version that holds. It keeps the session useful, marks the date for those who want it, and asks nothing of anyone. If you do want people's experience to shape the service, pay for it, prepare for it, and do it where they are not performing for a room.",
      },
    ],
    questions: [
      "What do people actually want from this session?",
      "What is the observance that week, and what kind of occasion is it?",
      "Who is being asked to do work here, and are they being asked or required?",
    ],
    carry:
      "Look at the next event you are planning. Note anything in it that asks attendees to explain themselves for staff benefit.",
  },
];

const BY_ID = new Map(COMMUNITY_PRACTICES.map(practice => [practice.id, practice]));

/** The community id in a course slug, or undefined when the slug is not a community course. */
export function communityIdFromSlug(slug: string): string | undefined {
  const match = /^cultural-intelligence-(.+)$/.exec(slug);
  return match?.[1];
}

/** The practice for a course slug, when one has been written. */
export function practiceForSlug(slug: string): CommunityPractice | undefined {
  const id = communityIdFromSlug(slug);
  return id ? BY_ID.get(id) : undefined;
}
