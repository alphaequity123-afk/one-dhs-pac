/** Length follows the task and the person's explicit request, never their job family. */

export function responseShape(question: string, guidedAdvice = false) {

  const detailed = /\b(?:detailed|in[- ]depth|comprehensive|thorough|step.by.step|full (?:plan|analysis)|more detail)\b/i.test(question);

  const brief = /\b(?:brief(?:ly)?|short answer|one sentence|two sentences|in a sentence|quick answer|concise)\b/i.test(question);

  return {

    detailed: detailed && !brief,

    guidance: brief

      ? "The person explicitly requests brevity. Answer in one to three sentences unless they specify otherwise; retain essential qualifications."

      : detailed

        ? "The person requests depth. Give an organized, substantive explanation with the requested steps, reasoning or comparison. Do not apply the usual 220-word target; avoid repetition and retain source support."

        : guidedAdvice
          ? "For everyday advice, aim for 60–90 words in two short paragraphs. Give the next step and the reason first. Add one usable example or question if helpful. Leave other options for the two or three clickable follow-ups. Avoid a long checklist. Keep essential qualifications and citations. If the person asks for a draft, comparison or other work product, give the complete result."
          : "Match length to the task: a direct fact or resource lookup usually needs one short paragraph; practical advice usually needs 120–220 words. Expand only for necessary reasoning or qualifications. Do not pad a simple answer or force a learning exercise."

  };

}



/** Carry referential follow-ups; explicit topic changes and standalone questions search on their own. */

export function retrievalQuestion(question: string, previous = "") {

  if (!previous || /^(?:new (?:topic|question)|unrelated|switching (?:topics|gears)|separately)\b/i.test(question.trim())) return question;

  // A correction supplies the new retrieval topic. The full exchange still goes to the writer.
  if (/^(?:actually|correction|i meant|the issue is|the real (?:issue|problem) is)\b/i.test(question.trim()) && question.trim().split(/\s+/).length >= 6) return question;
  const continuation = /\b(?:that|those|it|same|earlier|above|instead|more detail)\b|^(?:and |what about |how about |why\??$|can you expand)/i.test(question);

  return continuation ? `${previous} ${question}` : question;

}

