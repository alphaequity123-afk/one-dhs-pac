/**
 * Waiting for a new practice situation. The request can be stopped by the person, and it ends by itself
 * after a time limit, so the page never waits without end. Messages are the page's own words; a browser's
 * raw error text ("Failed to fetch") is never shown.
 */

/** The server allows five minutes; the page waits a few seconds longer, then stops by itself. */
export const CREATE_TIME_LIMIT_MS = 305_000;

export type CreateEnd = "stopped" | "timeout";

export const CREATE_MESSAGES = {
  stopped: "Stopped. No new situation was created. The situations already listed are ready to use.",
  timeout: "This took longer than five minutes, so the request was stopped. Please try again, or use one of the situations already listed.",
  network: "The request did not reach the program. Check your connection and try again, or use one of the situations already listed.",
  failed: "A new situation could not be created. Please try again, or use one of the situations already listed.",
} as const;

/** A message the server wrote for the reader (marked by ServerMessage) is kept; anything else gets the page's own wording. */
export class ServerMessage extends Error {}

export function createFailureMessage(error: unknown, end: CreateEnd | null): string {
  if (end) return CREATE_MESSAGES[end];
  if (error instanceof ServerMessage && error.message) return error.message;
  if (error instanceof DOMException && (error.name === "AbortError" || error.name === "TimeoutError")) return CREATE_MESSAGES.timeout;
  if (error instanceof TypeError) return CREATE_MESSAGES.network;
  return CREATE_MESSAGES.failed;
}
