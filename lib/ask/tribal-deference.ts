import { concernsTribalMatters } from "./canonical-sources";

export const TRIBAL_DEFERENCE_SENTENCE = "For guidance about Tribal Nations, contact the Office of Indian Policy or the ADSA Tribal Collective.";

export const TRIBAL_DEFERENCE_GUIDANCE = "Each Tribal Nation is a sovereign government with its own consultation process. Refer questions to the Office of Indian Policy or the ADSA Tribal Collective. Do not infer a Nation-specific process, name an individual contact or treat a community meeting as government-to-government consultation.";

export function tribalDeferenceApplies(question: string): boolean {
  return concernsTribalMatters(question);
}

/** The answer keeps the deferral even when the writer leaves it out. An answer that already defers is unchanged. */
export function keepTribalDeference(answer: string): string {
  if (!answer.trim() || /\b(?:Office of Indian Policy|ADSA Tribal Collective)\b/i.test(answer)) return answer;
  return `${answer.trimEnd()}\n\n${TRIBAL_DEFERENCE_SENTENCE}`;
}
