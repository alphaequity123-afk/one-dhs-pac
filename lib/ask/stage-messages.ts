/** What the Ask box says while a person waits, in plain words. One line per stage the server reports. */
const MESSAGES: Record<string, string> = {
  library: "Searching the program library…",
  sources: "Checking current sources…",
  writing: "Writing the answer…",
};

/** Null for a stage this page does not know, so a newer server never breaks an older page. */
export function stageMessage(stage: unknown): string | null {
  return typeof stage === "string" && Object.hasOwn(MESSAGES, stage) ? MESSAGES[stage] : null;
}
