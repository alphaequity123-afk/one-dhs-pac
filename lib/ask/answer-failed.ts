/**
 * When the model cannot finish writing an answer, Ask quotes the most relevant library passages instead. This notice
 * goes above them so the quotation is never mistaken for a written answer (owner, 2026-12-04).
 */
export function answerFailedNotice(error: unknown): string {
  const tooLong = error instanceof Error && /context|window|too long|maximum.*tokens/i.test(error.message);
  return "**The AI model could not finish writing an answer this time" + (tooLong ? " because the question and its sources were too long for it" : "")
    + ". Below are the most relevant library passages, quoted directly rather than summarized. Try asking again, or ask a shorter, more focused question.**\n\n";
}
