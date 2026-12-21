import { concernsTribalMatters } from "./canonical-sources";

/**
 * Tribal Nations are sovereign governments. For Tribal relations and consultation this program defers, as its
 * Tribal Nations guidance and Communities page do, to the Office of Indian Affairs and the Department of Human
 * Services offices that handle Tribal relations and consultation.
 */
export const TRIBAL_DEFERENCE_SENTENCE = "For Tribal relations and consultation, this program defers to the Office of Indian Affairs and the Department of Human Services offices that handle Tribal relations and consultation.";

export const TRIBAL_DEFERENCE_GUIDANCE = "This question concerns Tribal Nations. Lead with the program's Tribal Nations guidance when it is among the passages. Each Tribal Nation is a sovereign government with its own consultation process: do not describe a Nation-specific process, name a contact, or treat a community meeting or a community brief as government-to-government consultation unless a passage states it. Say plainly that the Office of Indian Affairs and the Department of Human Services offices that handle Tribal relations and consultation are the ones to contact before planning consultation or engagement.";

export function tribalDeferenceApplies(question: string): boolean {
  return concernsTribalMatters(question);
}

/** The answer keeps the deferral even when the writer leaves it out. An answer that already defers is unchanged. */
export function keepTribalDeference(answer: string): string {
  if (!answer.trim() || /\bOffice of Indian Affairs\b|\b(?:offices?|area|person|people|staff|liaisons?)\b[^.\n]{0,80}\bTribal (?:relations|liaison)\b|\bTribal (?:relations|liaison) (?:offices?|staff|area|lead)\b/i.test(answer)) return answer;
  return `${answer.trimEnd()}\n\n${TRIBAL_DEFERENCE_SENTENCE}`;
}
