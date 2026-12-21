import type cases from "./brief-cases.json";

// Keys are tied to the fictional situations, never inferred from a reader's identity.
export const questionPairs = {
  "african-american": [
    "Which neighbors would you like your aunt to introduce you to?",
    "How should we arrange the interviews around your travel plans?"
  ],
  "alaska-native": [
    "Which office received the request and what was requested?",
    "Who can confirm the appropriate consultation process before anyone replies?"
  ],
  "american": [
    "What would you like to know before your first meeting?",
    "Would an agenda or a short walkthrough help you join in?"
  ],
  "amharic": [
    "What parts of the decision would you like explained in Amharic?",
    "How would you like to receive the explanation after our conversation?"
  ],
  "arabic-speaking": [
    "What would make the notice easier to review before you choose?",
    "How can we check that you have the dates and the way to respond?"
  ],
  "bosnian": [
    "What would help you most with housing right now?",
    "Are there topics you would prefer to leave out of this conversation?"
  ],
  "burmese": [
    "Where did the conversation become hard to follow?",
    "What language or interpreting arrangement would you prefer next time?"
  ],
  "khmer": [
    "Which options would you like to discuss with your daughter?",
    "How would you like us to check your decision with you directly?"
  ],
  "chinese": [
    "What about the last instructions was hard to use?",
    "Which format could we try together before you leave?"
  ],
  "colombian": [
    "Which times would work around your shift?",
    "How can we confirm the appointment without interrupting your work?"
  ],
  "cuban": [
    "What help would you like your neighbor to provide for the trip?",
    "What is a good way to reach you privately about the results?"
  ],
  "deaf-deafblind-hard-of-hearing": [
    "Which parts of the discussion did you miss?",
    "What communication support would work for questions and replies as well as the presentation?"
  ],
  "ecuadorian": [
    "How would you like your name shown on the letter?",
    "How can we check the correction with you before the next letter goes out?"
  ],
  "ethiopian": [
    "What would you and your sister like to compare about the programs?",
    "When should we reconnect after you have time to talk?"
  ],
  "european-american": [
    "Which traditions, if any, would you like to share?",
    "How could we change the activity so people can participate without sharing a family story?"
  ],
  "filipino": [
    "Which weekend commitments would you like to protect?",
    "What schedule would let you keep them when support starts?"
  ],
  "french": [
    "Which documents would you like in French?",
    "How should we arrange the conversation in English?"
  ],
  "guatemalan": [
    "What would you like to know about who sees this information?",
    "Which questions should we clarify before you decide what to share?"
  ],
  "hmong": [
    "What would you like your uncle to explain about the schedule?",
    "How would you like to compare providers and let us know your choice?"
  ],
  "indian": [
    "What would let you take part in the discussion remotely?",
    "Can we test how you will ask questions before the training?"
  ],
  "japanese": [
    "How much time would help you think this through?",
    "Would it help to confirm the deadline and agree on a time to reconnect?"
  ],
  "karen": [
    "When did the letter reach you?",
    "How can we reach you once we check what options remain?"
  ],
  "kenyan": [
    "What would help you get back to this team?",
    "If the call drops, how would you like us to reconnect?"
  ],
  "korean": [
    "How would your parent like us to explain the choices?",
    "Whom would your parent like included in that conversation?"
  ],
  "lao": [
    "What would you like to try with the equipment?",
    "What would tell you whether it will work in your daily routine?"
  ],
  "latino": [
    "Which decision should the invitation describe more clearly?",
    "How will participants know which parts they can still change?"
  ],
  "lebanese": [
    "What scheduling details are you comfortable discussing here?",
    "Where would you prefer to talk about the rest?"
  ],
  "liberian": [
    "What were you expecting to hear back about?",
    "What time and method should we agree on for the next update, even if we are still waiting?"
  ],
  "mexican": [
    "Which pickup details may we share with each household?",
    "How can we check that both households have the same plan?"
  ],
  "minnesota": [
    "Where would it be easier for you to meet?",
    "Which travel or remote options would be worth checking together?"
  ],
  "native-american": [
    "What would you like us to understand as your own experience?",
    "How would you like us to describe your contribution without implying you speak for others?"
  ],
  "nigerian": [
    "How would you like to get the form?",
    "What help, if any, would you like while you fill it out yourself?"
  ],
  "oromo": [
    "Which part of the next letter would you like us to go through?",
    "What support should we arrange for future letters?"
  ],
  "puerto-rican": [
    "What would you like the new team to know about what worked?",
    "How would you like to review what we pass on?"
  ],
  "rural": [
    "What time would work for a phone conversation?",
    "How would you like to receive the materials if the video connection fails?"
  ],
  "russian-speaking": [
    "How would you prefer to arrange an interpreter for this appointment?",
    "How can we confirm the arrangement privately before you arrive?"
  ],
  "salvadoran": [
    "What time would work around school pickup?",
    "If the time cannot change, how would you like to give input before the decision?"
  ],
  "somali": [
    "How would you like us to record your name?",
    "Which records should we check with you once a correction is made?"
  ],
  "thai": [
    "Which costs matter most for your comparison?",
    "Would a side-by-side list of one-time and ongoing costs help?"
  ],
  "tribal-nations": [
    "Which Nation and which decision are involved?",
    "Who can verify the Nation’s designated contact and the correct government-to-government process?"
  ],
  "ukrainian": [
    "Which items on the document list are unclear?",
    "How would you like us to show what is required, what is optional and why?"
  ],
  "vietnamese": [
    "What would you like included in a reminder after our call?",
    "What format and delivery method will be easiest for you to refer back to?"
  ]
} satisfies Record<keyof typeof cases, [string,string]>;
