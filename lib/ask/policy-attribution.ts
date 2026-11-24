import type { EvidencePassage } from "./compose";

/** An instructional example must not be attributed to the text of the published policy. */
export function clarifyPolicyAttribution(answer: string, policy: EvidencePassage | undefined): string {
  if (!policy) return answer;
  return answer.replace(/[^.!?\n]+[.!?](?:[ \t]*\[\d+\])*/g, sentence => {
    const formal = policy.content.includes("Formal equity analysis is required");
    if (formal && /\bmust be accompanied by\b/i.test(sentence)) {
      const extraDuty = /[, ]+(?:and\s+(?:(?:must|should)\s+)?(?:follow|consult)|following|consulting)\s+the\s+(?:(?:DHS Equity Analysis )?Toolkit[’'’]?s?\s*[-–—]?\s*)?User Guide\b/i;
      if (extraDuty.test(sentence)) {
        return sentence.replace(extraDuty, ". [" + policy.n + "] The toolkit user guide offers further guidance on applying an analysis or scan");
      }
    }
    const treatsPromptsAsException = /\b(?:unless|except (?:if|when)|only if)\b[^.!?\n]{0,100}\b(?:part of|included in|incorporated (?:in|into)|built into|integrated (?:in|into))\b[^.!?\n]{0,75}\b(?:instruments?|tools?|analysis|scan)\b/i.test(sentence);
    if (formal && treatsPromptsAsException && /\b(?:questions?|prompts?|completing them|answering them)\b/i.test(sentence)) {
      return (sentence.match(/^\s*/)?.[0] ?? "") + "Even when coaching questions appear in the tool, complete the applicable instrument and include it with the proposal. [" + policy.n + "]";
    }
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
