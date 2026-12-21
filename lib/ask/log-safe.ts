/**
 * What may be written to the log about a failure on the Ask path. The PRD's privacy promise is that nothing about a
 * question or an answer is stored, and the server log is storage. A whole error object can carry the question or the
 * answer: a database error keeps the statement's parameters, and a model provider's error can echo its input. So only
 * the error's class and a short message are logged, with any text the caller names (the question, the answer)
 * taken out of the message as well.
 */
export type SafeError = { error_class: string; error_message: string };

const MESSAGE_LIMIT = 200;

export function safeError(error: unknown, ...redact: Array<string | null | undefined>): SafeError {
  const error_class = error instanceof Error ? error.constructor?.name || error.name || "Error" : typeof error;
  let message = error instanceof Error ? error.message : "";
  for (const text of redact) {
    const words = text?.trim();
    if (!words || words.length < 4) continue;
    message = message.split(words).join("[withheld]");
  }
  return { error_class, error_message: message.replace(/\s+/g, " ").slice(0, MESSAGE_LIMIT) };
}

/** One JSON log line for a failure: an event name, the stage it happened in, and the error's class and message only. */
export function logFailure(event: string, error: unknown, ...redact: Array<string | null | undefined>): void {
  console.error(JSON.stringify({ event, ...safeError(error, ...redact) }));
}
