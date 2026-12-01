/** Length follows the task and the person's explicit request, never their job family. */

export function responseShape(question: string) {

  const detailed = /\b(?:detailed|in[- ]depth|comprehensive|thorough|step.by.step|full (?:plan|analysis)|more detail)\b/i.test(question);

  const brief = /\b(?:brief(?:ly)?|short answer|one sentence|two sentences|in a sentence|quick answer|concise)\b/i.test(question);

  return {

    detailed: detailed && !brief,

    guidance: brief

      ? "The person explicitly requests brevity. Answer in one to three sentences unless they specify otherwise; retain essential qualifications."

      : detailed

        ? "The person requests depth. Give an organized, substantive explanation with the requested steps, reasoning or comparison. Do not apply the usual length target; avoid repetition and retain source support."

        : "Match length to the question, the way a thoughtful colleague answers in conversation (owner, 2026-12-01): most answers are about 500 to 1,000 characters; a simple fact can be a sentence or two; go longer, up to about 1,800 characters, only when the question truly needs the reasoning. Lead with the answer itself, then the essentials. Do not pad, repeat the question, or force a learning exercise; the person can ask a follow-up for more."

  };

}



/** Carry referential follow-ups; explicit topic changes and standalone questions search on their own. */

export function retrievalQuestion(question: string, previous = "") {

  if (!previous || /^(?:new (?:topic|question)|unrelated|switching (?:topics|gears)|separately)\b/i.test(question.trim())) return question;

  const continuation = /\b(?:that|those|it|same|earlier|above|instead|more detail)\b|^(?:and |what about |how about |why\??$|can you expand)/i.test(question);

  return continuation ? `${previous} ${question}` : question;

}

