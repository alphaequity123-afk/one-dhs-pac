export type CourseFieldChange = { path: Array<string | number>; before: string; after: string };
export type ReferenceRepair = CourseFieldChange & { review: { status: string; evidence: string } };
export type AssetRepair = ReferenceRepair & { courseId: string; kind: "illustrative-image" };

/** Source links need a separately accepted, exact repair. Media and assessment flags remain immutable. */
export function assertCourseFieldChange(change: CourseFieldChange, repairs: ReferenceRepair[] = [], assetRepairs: AssetRepair[] = [], courseId?: string): void {
  if (change.path.includes("src")) {
    // One reviewed static diagram replacement, not permission to modify media.
    const knownPath = ["course", "lessons", 2, "blocks", 0, "src"];
    const allowed = courseId === "somali-minnesota-brief"
      && JSON.stringify(change.path) === JSON.stringify(knownPath)
      && change.before === "/images/course-sm/iceberg.png"
      && change.after === "/images/course-sm/observation-inquiry-service.svg"
      && assetRepairs.some(repair => repair.courseId === courseId && repair.kind === "illustrative-image"
        && JSON.stringify(repair.path) === JSON.stringify(change.path)
        && repair.before === change.before && repair.after === change.after
        && repair.review.status === "accepted" && repair.review.evidence.trim().length > 0);
    if (!allowed) throw new Error("Protected course field: illustrative replacement lacks exact acceptance");
    return;
  }
  const blocked = ["introTranscript", "introAudio", "transcript", "captions", "src", "correct", "recommended", "category", "categories"];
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
