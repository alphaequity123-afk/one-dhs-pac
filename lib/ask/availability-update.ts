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

const updateAction = String.raw`(?:let (?:you|them|the person) know|updat(?:e|ing) (?:you|them|the person)|(?:get|getting) back to (?:you|them|the person)|(?:report|reporting|check|checking) back|(?:confirm|confirming) the (?:result|outcome)|respond|hear (?:back )?from (?:me|us))`;
const updateNoun = String.raw`(?:(?:an?|the|my|our|your|their|another|next) (?:requested )?(?:(?:status|availability|staffing) )?|(?:status|availability|staffing) )update`;
const status = new RegExp("\\b(?:" + updateAction + "|" + updateNoun + ")\\b", "gi");
const timeForUpdate = new RegExp("\\b(?:when (?:you|i|we|they)(?:'ll| will| can)?|(?:time|deadline) to)\\s+" + updateAction, "i");
const updateDeadline = /\b(?:time|deadline) (?:for (?:an?|the|your|my|our) (?:availability )?update|when (?:a |the )?(?:staffing |availability )?update (?:will|can) be (?:given|sent))\b/i;

// Keep the clock intact when separating sentences. A bare number needs a time preposition.
const time = /\[[^\]\n]{0,50}(?:time|deadline|hour|noon)[^\]\n]{0,30}\]|\b(?:\d{1,2}(?::\d{2}\b|\s*[ap]m\b)|(?:by|at|before) \d{1,2}(?::\d{2})?(?:\s*[ap]m)?\b|noon|midday|midnight|close of business|end of (?:the )?day|today|tomorrow|this (?:afternoon|evening)|(?:in|within) (?:an?|\d+) (?:minutes?|hours?)|(?:at|by|before) (?:a|the|an|our|your|that) (?:(?:reliable|specific|realistic|agreed|confirmed|set) )?(?:time|deadline)|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/gi;
const otherEvent = /\b(?:call(?:back)?|appointment|shift|schedul\w*|availab\w*|coverage|confirm\w*|hear from|if|once|until|then|and)\b/i;
const incomingRequest = /\b(?:wait(?:ing)? for|await(?:ing)?|request(?:ed|ing)? (?:an?|the) (?:status )?update|ask(?:ed|ing)? (?:the |a |our |your )?(?:scheduler|supervisor|manager|coordinator|caller|staff|team)|(?:can|could|would) you (?:send|give|provide) (?:me|us)|(?:scheduler|supervisor|manager|coordinator|caller) (?:will|can|may|might|to|should|offered|promised|agreed))\b/i;
const requestToAnother = /\bask(?:ed|ing)? (?:[\w'-]+ ){1,3}to (?:provide|send|give|report|update)\b/i;
const otherSource = /\bupdate (?:by \S+ )?from (?!me\b|us\b|our team\b|you\b)|\b(?:scheduler|coordinator|manager|supervisor|caller)'s (?:status )?update\b/i;
const incomingUpdate = /\b(?:(?:i|we)(?:'ll| will| can| may| should)? (?:get|receive|need)|ask(?:ed|ing)? (?:[\w'-]+ ){1,3}for) (?:an? |the )?(?:status |availability |staffing )?update\b/i;
const unavailableUpdate = /\b(?:no (?:status )?update|(?:cannot|can't|unable to) (?:promise |provide |send |offer )?(?:an? )?(?:status )?update)\b/i;
const timedAppointment = /^\s+(?:call(?:back)?|appointment|shift|slot)\b/i;
const appointmentTime = /\b(?:call(?:back)?|appointment|shift|coverage|availability|available)(?:\s+(?:is|starts?|at|by|before|for)){0,3}\s*$/i;

function hasTimedStatus(sentence: string): boolean {
  if (incomingRequest.test(sentence) || incomingUpdate.test(sentence) || requestToAnother.test(sentence) || otherSource.test(sentence) || unavailableUpdate.test(sentence)) return false;
  if (timeForUpdate.test(sentence) || updateDeadline.test(sentence)) return true;

  for (const update of sentence.matchAll(status)) {
    for (const clock of sentence.matchAll(time)) {
      const earlier = update.index < clock.index ? update : clock;
      const later = earlier === update ? clock : update;
      const between = sentence.slice(earlier.index + earlier[0].length, later.index);

      // The time must belong to this update. A separate call, shift or condition breaks the link.
      if (between.length > 65 || otherEvent.test(between)) continue;
      if (timedAppointment.test(sentence.slice(clock.index + clock[0].length))) continue;
      if (clock[0].startsWith("[") && otherEvent.test(clock[0])) continue;
      if (earlier === clock && appointmentTime.test(sentence.slice(0, clock.index))) continue;
      return true;
    }
  }
  return false;
}

/** For an unconfirmed call, give the person a dependable time to hear back. */
export function completeAvailabilityUpdate(answer: string): string {
  if (!answer.trim()) return answer;
  const text = answer.replace(/[’‘]/g, "'").replace(/[*_]/g, "")
    .replace(/\b([ap])\.m\.(?=\s+[A-Z]|$)/g, "$1m.")
    .replace(/\b([ap])\.m\./gi, "$1m");
  if (text.split(/[.!?;\n]+|,?\s+\b(?:but|then)\b|,?\s+and\s+(?=i\b|we\b)/i).some(hasTimedStatus)) return answer;
  return answer.trimEnd() + "\n\nIf 4 p.m. is a time you can meet, ask, “Would it work if I update you by 4 p.m., even if I’m still checking who can call?”";
}
