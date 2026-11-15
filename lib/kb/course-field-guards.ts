export type CourseFieldChange = { path: Array<string | number>; before: string; after: string };
export type ReferenceRepair = CourseFieldChange & { review: { status: string; evidence: string } };

/** Source links need a separately accepted, exact repair. Media and assessment flags remain immutable. */
export function assertCourseFieldChange(change: CourseFieldChange, repairs: ReferenceRepair[] = []): void {
  const blocked = ["introTranscript", "introAudio", "transcript", "captions", "src", "correct", "recommended"];
  if (change.path.some(key => blocked.includes(String(key)))) throw new Error("Protected course field");
  if (!change.path.includes("href")) return;
  const [root, index, key] = change.path;
  if (change.path.length !== 3 || root !== "sources" || typeof index !== "number" || index < 0 || !Number.isInteger(index) || key !== "href") {
    throw new Error("Only declared source-reference links may be repaired");
  }
  const approved = repairs.find(repair => JSON.stringify(repair.path) === JSON.stringify(change.path)
    && repair.before === change.before && repair.after === change.after
    && repair.review.status === "accepted" && repair.review.evidence.trim().length > 0);
  if (!approved) throw new Error("Source link repair lacks exact independent acceptance");
  const url = new URL(change.after);
  if (url.protocol !== "https:" || url.username || url.password || !url.hostname.includes(".")
    || /^[\d.]+$/.test(url.hostname) || url.hostname.endsWith(".local") || url.hostname.endsWith(".localhost")) {
    throw new Error("Source link must be a public HTTPS reference");
  }
}
