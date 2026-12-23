/**
 * The self-check's own words, shared by the page that runs its first part (renderer/self-check.ts) and the main
 * process that checks the disk and writes the report (main/self-check.ts).
 */

/** One step of the self-check: what was checked, whether it passed, and why, in plain words. */
export type Step = { step: string; result: "pass" | "fail"; reason: string };

/** What the page's part gives back: its steps, the course it wrote, and where it published the three files. */
export type PageResult = {
  steps: Step[];
  course?: { id: string; title: string };
  published?: { folder: string; files: { kind: "web" | "scorm" | "course"; name: string; bytes: number }[] };
};

/** The name the page's part has on the page, for the main process to call. */
export const RUN = "courseBuilderSelfCheck";
/** The page the self-check opens. */
export const PAGE = "self-check.html";
