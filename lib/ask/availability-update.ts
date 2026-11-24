const callRequest = /\b(?:calls?|call[- ]?backs?|phoning|phone (?:call|conversation))\b/i;
const uncertainCoverage = /\b(?:before (?:i|we) (?:know|confirm|check)|(?:do not|don't|cannot|can't|not yet|haven't|have not) (?:yet )?(?:know|confirm(?:ed)?|verif(?:y|ied)|check(?:ed)?)|(?:not sure|unsure|uncertain|unconfirmed|unknown)|(?:check|checking|verify|confirm|awaiting) (?:who|whether|if|(?:staff(?:ing)? |evening )?(?:availability|coverage))|(?:if|whether) (?:someone|anyone|staff|a caller) (?:is|are|can|will be))\b/i;
const askForPromise = /\b(?:what (?:can|should|may) (?:i|we) (?:safely )?(?:promise|tell|offer|say|commit)|(?:can|should|may) (?:i|we) (?:promise|guarantee)|how (?:can|should) (?:i|we) (?:respond|reply|promise)|(?:wants?|would like|requests?|asks? for|requested|asked for) (?:an? |the )?(?:[\w-]+ ){0,2}call(?:back)?)\b/i;
const alreadyArranged = /\b(?:call(?:back)?|call back|caller|appointment|coverage|availability|staffing|slot) (?:is|was|has been) (?:already |now )?(?:confirmed|scheduled|booked|arranged)|\b(?:we|i|they)(?:'ve| have)? (?:already )?(?:confirmed|booked|scheduled) (?:the |an? |their )?(?:[\w-]+ ){0,2}call(?:back)?\b/i;
const reporting = /\b(?:pilot (?:results?|report)|closure rate|aggregate|percent(?:age|ile)?|median|average|dashboard|report (?:on|shows?|says?)|metric[s]?)\b/i;

/** Match an individual request for a call whose availability still needs checking. */
export function expectsAvailabilityUpdate(question: string): boolean {
  const text = question.replace(/[’‘]/g, "'");
  return !/\bcall for (?:proposals|applications|papers|nominations)\b/i.test(text) && callRequest.test(text) && uncertainCoverage.test(text) && askForPromise.test(text)
    && !alreadyArranged.test(text) && !reporting.test(text);
}

const updateAction = String.raw`(?:let (?:you|them|the person) know|updat(?:e|ing) (?:you|them|the person)|(?:get|getting) back to (?:you|them|the person)|(?:report|reporting|check|checking) back|(?:confirm|confirming) the (?:result|outcome)|(?:respond|hear (?:back )?from (?:me|us)))`;
const deadline = /^(?:by|at|before|within|no later than)\s+(?:\[[^\]]+\]|\d|(?:(?:a|an|the|our|your|that|this|my|their|agreed|confirmed|specific|set|reliable|realistic|next)\s+){1,3}(?:time|deadline|hour|minute|day)|noon|midday|midnight|close of business|end of (?:the )?day|today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday)/i;
const relativeTime = /^(?:today|tomorrow|this (?:afternoon|evening)|in \d+ (?:minutes?|hours?))\b/i;
// Attach a deadline to the update itself, including offers such as "an update from me by four".
const staffUpdate = String.raw`(?:an? (?:status |staffing |availability )?update from (?:me|us|our team)|(?:provid(?:e|ing)|giv(?:e|ing)|send(?:ing)?|offer(?:ing)?) (?:you |them |the person )?an? (?:status |staffing |availability )?update)`;
const updateWithDeadline = new RegExp("(?:" + updateAction + "|" + staffUpdate + ")\\s+(?:again\\s+)?", "gi");
const timeForUpdate = new RegExp("\\b(?:when (?:you|i|we|they)(?:'ll| will| can)?|(?:time|deadline) to)\\s+" + updateAction, "i");
const updateDeadline = /\b(?:time|deadline) (?:for (?:an?|the|your|my|our) (?:availability )?update|when (?:a |the )?(?:staffing |availability )?update (?:will|can) be (?:given|sent))\b/i;

/** For an unconfirmed call, give the person a dependable time to hear back. */
export function completeAvailabilityUpdate(answer: string): string {
  if (!answer.trim()) return answer;
  const text = answer.replace(/[’‘]/g, "'").replace(/[*_]/g, "");
  if (timeForUpdate.test(text) || updateDeadline.test(text)) return answer;
  for (const match of text.matchAll(updateWithDeadline)) {
    // A time attached to a later call or appointment is a different commitment.
    const afterAction = text.slice(match.index + match[0].length);
    if (deadline.test(afterAction) || relativeTime.test(afterAction)) return answer;
  }
  return answer.trimEnd() + "\n\nIf 4 p.m. is a time you can meet, ask, “Would it work if I update you by 4 p.m., even if I’m still checking who can call?”";
}
