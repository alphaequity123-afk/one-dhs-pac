import type { EvidencePassage } from "./compose";

/** An instructional example must not be attributed to the text of the published policy. */
export function clarifyPolicyAttribution(answer: string, policy: EvidencePassage | undefined): string {
  if (!policy) return answer;
  return answer.replace(/[^.!?\n]+[.!?](?:[ \t]*\[\d+\])*/g, sentence => {
    // Page 3 requires the instrument; the subsequent sentence offers the guide as a reference.
    if (/\bmust (?:be accompanied by|include)\b/i.test(sentence)) {
      const extraDuty = /[\s,–—]+(?:and (?:must )?(?:follow|use|consult)|following|using) (?:the )?(?:DHS )?(?:Equity Analysis )?Toolkit(?:\s*[-–—]\s*| )User Guide\b/i;
      if (extraDuty.test(sentence)) return sentence.replace(extraDuty, " [" + policy.n + "]. The user guide offers further guidance on applying an analysis or scan");
    }
    if (/\b(?:the |DHS Equity )policy (?:also )?(?:requires|mandates) (?:staff|you|employees) to (?:follow|consult|use) (?:the )?(?:DHS )?(?:Equity Analysis )?Toolkit(?:\s*[-–—]\s*| )User Guide\b/i.test(sentence)) {
      return (sentence.match(/^\s*/)?.[0] ?? "") + "The toolkit user guide offers further guidance on applying an analysis or scan [" + policy.n + "].";
    }
    // A divisional practice resource does not establish the scope of the agency policy.
    if (/\b(?:toolkit (?:from|developed (?:by|in)) (?:DSD|the Disability Services Division)|(?:DSD|Disability Services Division)(?:’s|'s)? (?:equity director )?toolkit)\b/i.test(sentence)) {
      const agencyScope = /,\s*which applies (?:agency[- ]?wide|across (?:all )?(?:DHS|the agency))(?: (?:where|when) relevant)?\b/i;
      const clarified = sentence
        .replace(/\b(?:agency[- ]?wide|department[- ]?wide|statewide)\s+(?=(?:DSD(?:['’]s)? )?(?:equity director )?toolkit\b)/gi, "")
        .replace(agencyScope, "");
      if (clarified !== sentence) return clarified;
    }
    // The policy covers assigned training. It does not address credit for this program’s voluntary cases.
    if (/\b(?:the |DHS Equity )policy\s+(?:(?:explicitly|specifically|also)\s+)*(?:separates|distinguishes)\b/i.test(sentence)
      && /\bvoluntary\b/i.test(sentence) && /\b(?:assigned|annual|required)\s+(?:toolkit )?training\b/i.test(sentence)) {
      return (sentence.match(/^\s*/)?.[0] ?? "") + "DHS assigns training through the agency learning platform and documents it annually in the staff training record [" + policy.n + "]. Completing a voluntary leadership case alone does not establish credit for that assignment.";
    }
    // Preserve accurate statements about implementation or planning in the same sentence.
    const resourceDuty = /\b(?:and|but)\s+(?:also\s+)?(?:must|is required to|has to)\s+confirm\s+(?:operational\s+)?ownership and resources\b/i;
    if (/\bmanagement promotes equity in (?:strategic )?planning\b/i.test(sentence) && resourceDuty.test(sentence)) {
      return sentence.replace(resourceDuty, "[" + policy.n + "]. For this change, ask the decision owner who can authorize staffing or funding and who will carry out the work")
        .replace(/(carry out the work)\.?[ \t]*(?:\[\d+\][ \t]*)+\.?$/, "$1.");
    }
    // Coaching questions inside a tool do not replace the instrument a qualifying proposal needs (from One DSD, 2026-11-24).
    const formal = policy.content.includes("Formal equity analysis is required");
    const treatsPromptsAsException = /\b(?:unless|except (?:if|when)|only if)\b[^.!?\n]{0,100}\b(?:part of|included in|incorporated (?:in|into)|built into|integrated (?:in|into))\b[^.!?\n]{0,75}\b(?:instruments?|tools?|analysis|scan)\b/i.test(sentence);
    if (formal && treatsPromptsAsException && /\b(?:questions?|prompts?|completing them|answering them)\b/i.test(sentence))
      return (sentence.match(/^\s*/)?.[0] ?? "") + "Even when coaching questions appear in the tool, complete the applicable instrument and include it with the proposal. [" + policy.n + "]";
    const claim = /\b(?:the |DHS Equity )policy\s+(?:(?:expressly|specifically|explicitly|also)\s+)*(?:says|states|recognizes|names|lists|identifies|prescribes)\b/i.test(sentence)
      || /\bpolicy\b[^.!?\n]{0,180}\band\s+(?:(?:specifically|expressly|explicitly)\s+)?(?:recognizes|names|lists|identifies|prescribes)\b/i.test(sentence);
    if (!claim) return sentence;
    const prefix = sentence.match(/^\s*/)?.[0] ?? "";
    const cite = " [" + policy.n + "].";
    if (/\b(?:coaching|learning[- ]activity|discussion prompts?)\b/i.test(sentence) && /\b(?:questions?|prompts?|instrument)\b/i.test(sentence)) {
      return prefix + "Page 3 identifies the instruments that must accompany a qualifying proposal" + cite + " Coaching questions can help prepare that work. Answering them alone does not complete the analysis.";
    }
    if (/\b(?:callback|invitations?|timing)\b/i.test(sentence) && /\b(?:choices?|implementation|after approval|after another decision)\b/i.test(sentence)) {
      return prefix + "The policy calls for community engagement during the formation of practices and procedures" + cite + " An invitation, meeting time or callback arrangement is a practical example when that choice remains open.";
    }
    if (/\b(?:after approval|after the decision|post[- ]approval)\b/i.test(sentence) && /\b(?:meeting|session)\b/i.test(sentence)) {
      return prefix + "The policy calls for community engagement during the formation of practices and procedures" + cite + " A meeting after approval cannot show that attendees shaped the earlier decision.";
    }
    return sentence;
  });
}
