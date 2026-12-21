import { namesBriefDocument } from "./canonical-sources";
/** Length follows the task and the person's explicit request, never their job family. */
export function responseShape(question: string) {
  const detailed = /\b(?:detailed|in[- ]depth|comprehensive|thorough|step.by.step|full (?:plan|analysis)|more detail)\b/i.test(question);
  // "The Hmong community brief" names a document. It is not a request for a short answer.
  const brief = (namesBriefDocument(question)
    ? /\b(?:briefly|brief (?:answer|summary|overview|explanation|description|reply|response)|short answer|one sentence|two sentences|in a sentence|quick answer|concise)\b/i
    : /\b(?:brief(?:ly)?|short answer|one sentence|two sentences|in a sentence|quick answer|concise)\b/i).test(question);
  return {
    detailed: detailed && !brief,
    guidance: brief
      ? "The person explicitly requests brevity. Answer in one to three sentences unless they specify otherwise; retain essential qualifications."
      : detailed
        ? "The person requests depth. Give an organized, substantive explanation with the requested steps, reasoning or comparison. Do not apply the usual 220-word target; avoid repetition and retain source support."
        : "Match length to the task: a direct fact or resource lookup usually needs one short paragraph; practical advice usually needs 120–220 words. Expand only for necessary reasoning or qualifications. Do not pad a simple answer or force a learning exercise."
  };
}

/** Carry referential follow-ups; explicit topic changes and standalone questions search on their own. */
export function retrievalQuestion(question: string, previous = "") {
  if (!previous || /^(?:new (?:topic|question)|unrelated|switching (?:topics|gears)|separately)\b/i.test(question.trim())) return question;
  const continuation = /\b(?:that|those|it|same|earlier|above|instead|more detail)\b|^(?:and |what about |how about |why\??$|can you expand)/i.test(question);
  return continuation ? `${previous} ${question}` : question;
}
