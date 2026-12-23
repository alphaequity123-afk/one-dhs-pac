import {normalizeReviewedSurveyRoleBodies} from '../../lib/kb/workplace-survey-role-editorial.ts';
import {normalizeReviewedFollowupBodies} from '../../lib/kb/workplace-followup-editorial.ts';
import { applyWorkplaceEditorial } from "../../lib/kb/workplace-editorial.ts";
import { applyWorkplaceLessonAudit } from '../../lib/kb/workplace-lesson-audit.ts';
import { manualCompanionResources } from '../../lib/kb/manual-companion-resources.ts';
import { waterReflectionResource } from '../../lib/workplace/water-reflection.ts';
import { groupDocumentParts } from "../../lib/kb/document-parts.ts";
import { applyNoiseConsolidations } from "../../lib/kb/noise-consolidation.ts";
/**
 * Build the import set for the new knowledge base from the One DSD export, the classification and the program owner's decisions.
 *
 *   node scripts/kb/build-import.ts [--decisions data/kb/decisions.json] [--out data/kb/resources.jsonl]
 *
 * Nothing here touches a database. The output is one JSON line per resource, parents before children.
 * Until decisions are recorded, the approved strategy applies:
 *   - courses follow the course plan: keep, fold into a backbone course (imported unpublished and linked), or move to Reference
 *   - community research keeps organizations and themed sections under their community brief; profiles of individuals are left out
 *   - site pages and duplicates are left out
 *   - courses written after the export (data/kb/source/added-courses) are added as a course with one lesson per part
 */
import { fileURLToPath, pathToFileURL } from "node:url";
import { createReadStream, readFileSync, writeFileSync, existsSync } from "node:fs";
import { createGunzip } from "node:zlib";
import { createInterface } from "node:readline";
import { slugify, normalizeWhitespace, stripInternalIds } from "../../lib/kb/text.ts";
import { gunzipSync } from "node:zlib";
import { ADDED_COURSES, partTranscript, type AddedCourse } from "../../lib/kb/added-courses.ts";
import { readableImportBody, withoutTrailingSearchKeywords } from "../../lib/kb/import-text.ts";
import { repairMojibake } from "../../lib/kb/mojibake.ts";
import { withoutOwnerName } from "../../lib/owner-name.ts";
import { neutralWorkingGroupName } from "../../lib/kb/working-group-wording.ts";
import { withoutReviewDates } from "../../lib/kb/review-dates.ts";
import { createHash } from "node:crypto";
import { applyEditorialRevisions, type EditorialRevision } from "../../lib/kb/editorial.ts";
import { applySourceRevisions, type SourceRevision } from "../../lib/kb/source-editorial.ts";
import { assertRecordedResourceFidelity } from "../../lib/kb/recorded-fidelity.ts";
import { syncCourseSourceAttribution } from "../../lib/kb/source-attribution.ts";
import { applyLinkRepairs } from "../../lib/kb/link-repairs.ts";
import { responsibleWording } from "../../lib/kb/responsible-wording.ts";
import { withoutRetiredLabels } from "../../lib/kb/retired-labels.ts";
import { withoutSystemNotices } from "../../lib/kb/system-notices.ts";
import { TRAININGS } from "../../lib/trainings/catalog.generated.ts";
import { developmentResources } from "../../lib/kb/development-resources.ts";
import { trainingResources } from "../../lib/kb/training-resources.ts";
import { leadershipResources } from "../../lib/kb/leadership-resources.ts";
import { addedPolicyResources, type OutreachPolicy } from "../../lib/kb/added-policies.ts";
import { withAddedPackCourses, type AddedPackPlacement, type AddedPackSnapshot } from "../../lib/kb/added-pack-courses.ts";

type ExportDoc = { id: string; type: string; href: string; title: string; summary: string; text: string; tags?: string[]; publicResearchSources?: Array<{ url?: string; name?: string; title?: string }>; origin: string };
type Classified = { id: string; type: string; href: string; tier: string | null; outcome: string | null; audience: string; collection: string; group: string; duplicate: boolean; course: string | null; course_recommendation: string | null; course_target: string | null; course_title: string | null };
export type ImportResource = {
  slug: string; legacy_id: string; legacy_href: string; kind: string; title: string; summary: string; body: string; collection_id: string; collection_title: string;
  parent_slug: string | null; position: number; tier: string | null; outcome_area_id: string | null; audience: string[]; source_url: string | null; source_name: string | null;
  status: "published" | "unpublished" | "archived"; links: Array<{ to_slug: string; kind: string }>;
};
type Decisions = { groups?: Record<string, "Keep" | "Eliminate">; items?: Record<string, "Keep" | "Eliminate">; courses?: Record<string, "Keep" | "Fold" | "Eliminate" | "Move to Reference">; tiers?: Record<string, string> };

const args = new Map<string, string>();
for (let i = 2; i < process.argv.length; i += 2) args.set(process.argv[i].replace(/^--/, ""), process.argv[i + 1]);
const root = fileURLToPath(new URL("../../", import.meta.url));
const exportPath = args.get("export") ?? `${root}data/kb/source/one-dsd-export.jsonl.gz`;
const classificationPath = args.get("classification") ?? `${root}data/kb/classification.json.gz`;
const decisionsPath = args.get("decisions") ?? `${root}data/kb/decisions.json`;
const outPath = args.get("out") ?? `${root}data/kb/resources.jsonl`;

async function readExport(): Promise<ExportDoc[]> {
  const rows: ExportDoc[] = [];
  const stream = exportPath.endsWith(".gz") ? createReadStream(exportPath).pipe(createGunzip()) : createReadStream(exportPath);
  for await (const line of createInterface({ input: stream, crlfDelay: Infinity })) if (line.trim()) rows.push(JSON.parse(line));
  return rows;
}

/** The legacy export includes presentation metadata; this reading view selects the original instructional fields. */
function applyStructuredReading(docs: ExportDoc[], file: string): ExportDoc[] {
  const path = `${root}data/kb/source/${file}`;
  if (!existsSync(path)) return docs;
  const snapshot = JSON.parse(gunzipSync(readFileSync(path)).toString("utf8")) as { entries: Array<{ legacyId: string; href: string; sourceSha256: string; body: string }> };
  const byId = new Map(snapshot.entries.map(entry => [entry.legacyId, entry]));
  return docs.map(doc => {
    const entry = byId.get(doc.id);
    if (!entry) return doc;
    const hash = createHash("sha256").update(doc.text ?? "").digest("hex");
    if (entry.href !== doc.href || hash !== entry.sourceSha256) throw new Error(`Source changed for ${doc.href}; rebuild its structured reading view before importing.`);
    return { ...doc, text: entry.body };
  });
}

const COLLECTION_IDS: Record<string, string> = {};
function collectionId(title: string) { return (COLLECTION_IDS[title] ??= slugify(title)); }

function courseSlugFromHref(href: string) { return href.match(/^\/courses\/([^/#?]+)/)?.[1] ?? null; }

export function buildImport(docs: ExportDoc[], classified: Classified[], decisions: Decisions): { resources: ImportResource[]; skipped: Record<string, number> } {
  const byId = new Map(classified.map(c => [c.id, c]));
  const skipped: Record<string, number> = {};
  const skip = (why: string) => { skipped[why] = (skipped[why] ?? 0) + 1; };
  const usedSlugs = new Set<string>();
  const uniqueSlug = (base: string) => { let s = base || "resource", n = 2; while (usedSlugs.has(s)) s = `${base}-${n++}`; usedSlugs.add(s); return s; };
  const seenIds = new Set<string>();
  const resources: ImportResource[] = [];
  const courseResource = new Map<string, ImportResource>();
  const briefByCommunity = new Map<string, ImportResource>();
  const pendingChildren: Array<{ doc: ExportDoc; c: Classified; parentKey: string; kind: "course" | "community" }> = [];
  const titleToCourse = new Map<string, string>();

  const decided = (c: Classified): "Keep" | "Eliminate" | undefined => decisions.items?.[c.id] ?? decisions.groups?.[`${c.collection}|${c.group}`];
  const tierFor = (c: Classified, key: string) => decisions.tiers?.[key] ?? c.tier;

  const make = (doc: ExportDoc, c: Classified, fields: Partial<ImportResource> & { slug: string; kind: string }): ImportResource => {
    const source = (doc.publicResearchSources ?? []).find(s => s.url);
    return {
      legacy_id: doc.id, legacy_href: doc.href, title: doc.title, summary: stripInternalIds(normalizeWhitespace(doc.summary ?? "")).slice(0, 1200), body: readableImportBody(doc.text ?? "", [doc.id]),
      collection_id: collectionId(c.collection), collection_title: c.collection, parent_slug: null, position: 0, tier: c.tier, outcome_area_id: c.outcome,
      audience: c.audience && c.audience !== "—" && c.audience !== "Reference" ? [c.audience] : [], source_url: source?.url ?? null, source_name: source?.name ?? source?.title ?? null,
      status: "published", links: [], ...fields,
    };
  };

  // Pass 1: courses (the course landing documents) and community briefs, so children can attach.
  for (const doc of docs) {
    const c = byId.get(doc.id);
    if (!c || seenIds.has(doc.id)) continue;
    const slug = courseSlugFromHref(doc.href);
    if (slug && doc.href === `/courses/${slug}` && doc.type === "program_destination") {
      seenIds.add(doc.id);
      const rec = decisions.courses?.[slug] ?? (c.course_recommendation?.startsWith("Fold") ? "Fold" : c.course_recommendation?.startsWith("Move") ? "Move to Reference" : "Keep");
      if (rec === "Eliminate" || decided(c) === "Eliminate") { skip("course eliminated"); continue; }
      const r = make(doc, c, { slug: uniqueSlug(slugify(slug)), kind: rec === "Move to Reference" ? "culture_profile" : "course", title: c.course_title ?? doc.title,
        tier: tierFor(c, slug), status: "published",
        collection_id: collectionId(rec === "Move to Reference" ? "Minnesota communities" : "Courses"), collection_title: rec === "Move to Reference" ? "Minnesota communities" : "Courses" });
      if (rec === "Fold" && c.course_target) (r as ImportResource & { fold_target_title?: string }).fold_target_title = c.course_target;
      courseResource.set(slug, r);
      titleToCourse.set(r.title, r.slug);
      resources.push(r);
    } else if (doc.type === "community_brief") {
      if (seenIds.has(doc.id)) { skip("duplicate"); continue; }
      seenIds.add(doc.id);
      const community = doc.href.split("/").pop()!;
      if (briefByCommunity.has(community)) { skip("duplicate"); continue; }
      const r = make(doc, c, { slug: uniqueSlug(`community-${slugify(community)}`), kind: "community_brief", tier: "reference" });
      briefByCommunity.set(community, r);
      resources.push(r);
    }
  }

  // Pass 2: everything else.
  for (const doc of docs) {
    const c = byId.get(doc.id);
    if (!c) { skip("not classified"); continue; }
    if (seenIds.has(doc.id)) { if (doc.type !== "community_brief" && !(courseSlugFromHref(doc.href) && doc.href === `/courses/${courseSlugFromHref(doc.href)}`)) skip("duplicate"); continue; }
    seenIds.add(doc.id);
    if (c.duplicate) { skip("duplicate"); continue; }
    if (decided(c) === "Eliminate") { skip("eliminated by decision"); continue; }
    if (!c.tier) { skip("site page (rebuilt as a screen)"); continue; }
    const courseSlug = courseSlugFromHref(doc.href);
    if (courseSlug) {
      if (!courseResource.has(courseSlug)) { skip("course eliminated"); continue; }
      pendingChildren.push({ doc, c, parentKey: courseSlug, kind: "course" });
      continue;
    }
    if (doc.type === "community_research") {
      if (/-person-\d+$/.test(doc.id) && decided(c) !== "Keep") { skip("profile of an individual"); continue; }
      const community = doc.href.split("/").pop()!.split("?")[0];
      if (!briefByCommunity.has(community)) { skip("community brief missing"); continue; }
      pendingChildren.push({ doc, c, parentKey: community, kind: "community" });
      continue;
    }
    resources.push(make(doc, c, { slug: uniqueSlug(slugify(doc.title)), kind: doc.type }));
  }

  // Children in their original order. A child takes its parent's status, tier and outcome.
  const positions = new Map<string, number>();
  const organizationBySlug = new Map<string, ImportResource>();
  for (const { doc, c, parentKey, kind } of pendingChildren) {
    const parent = kind === "course" ? courseResource.get(parentKey)! : briefByCommunity.get(parentKey)!;
    const position = (positions.get(parent.slug) ?? 0) + 1;
    positions.set(parent.slug, position);
    const title = doc.title.startsWith(`${parent.title}: `) ? doc.title.slice(parent.title.length + 2) : doc.title.replace(/^[^:]+:\s*/, "") || doc.title;
    const childKind = doc.type === "public_media_transcript" ? "transcript" : kind === "course" ? "lesson" : doc.id.includes("-organization-") || doc.id.includes("-institution-") ? "community_organization" : "community_section";
    // The same organization (PACER Center, for example) was listed once per community. It becomes one resource that links to each community it serves.
    if (childKind === "community_organization") {
      const key = slugify(title, 60);
      const existing = organizationBySlug.get(key);
      if (existing) {
        if (!existing.links.some(l => l.to_slug === parent.slug)) existing.links.push({ to_slug: parent.slug, kind: "serves_community" });
        if (!existing.body.includes(normalizeWhitespace(doc.text ?? "").slice(0, 200))) existing.body += "\n\n" + stripInternalIds(normalizeWhitespace(doc.text ?? ""), [doc.id]);
        skip("organization merged across communities");
        continue;
      }
      const org = make(doc, c, { slug: uniqueSlug(`organization-${key}`), kind: childKind, title, tier: "reference", outcome_area_id: "partnership",
        collection_id: collectionId("Community organizations"), collection_title: "Community organizations", links: [{ to_slug: parent.slug, kind: "serves_community" }] });
      organizationBySlug.set(key, org);
      resources.push(org);
      continue;
    }
    resources.push(make(doc, c, { slug: uniqueSlug(`${parent.slug}--${slugify(title, 50)}`), kind: childKind, title, parent_slug: parent.slug, position,
      tier: parent.tier, outcome_area_id: parent.outcome_area_id, status: parent.status, collection_id: parent.collection_id, collection_title: parent.collection_title }));
  }

  // Courses written after the export. A course decided "Eliminate" stays out; a slug already in use is an error, not a rename.
  for (const course of ADDED_COURSES) {
    if (decisions.courses?.[course.slug] === "Eliminate") { skip("course eliminated"); continue; }
    for (const r of addedCourseResources(course)) {
      if (usedSlugs.has(r.slug)) throw new Error(`Added course slug "${r.slug}" is already used by the export.`);
      usedSlugs.add(r.slug);
      resources.push(r);
    }
  }

  // A folded course links to the backbone course that absorbs it, so owners can see what to merge.
  for (const r of resources as Array<ImportResource & { fold_target_title?: string }>) {
    if (r.fold_target_title) {
      const target = titleToCourse.get(r.fold_target_title);
      if (target) r.links.push({ to_slug: target, kind: "overlaps" });
      delete r.fold_target_title;
    }
  }
  for (const resource of trainingResources(TRAININGS)) {
    if (usedSlugs.has(resource.slug)) throw new Error(`Duplicate training slug: ${resource.slug}`);
    usedSlugs.add(resource.slug);
    resources.push(resource);
  }
  for (const resource of [...leadershipResources(), ...developmentResources(), ...manualCompanionResources()]) {
    if (usedSlugs.has(resource.slug)) throw new Error(`Duplicate leadership course slug: ${resource.slug}`);
    usedSlugs.add(resource.slug);
    resources.push(resource);
  }
  return { resources, skipped };
}

/** An added course and its parts, in import form. The course text is its summary, key points and sources; each part's text is its transcript. */
export function addedCourseResources(course: AddedCourse): ImportResource[] {
  const base = { collection_id: collectionId("Courses"), collection_title: "Courses", tier: course.level, outcome_area_id: course.outcome_area_id, audience: course.audience,
    source_url: null, source_name: null, status: "published" as const };
  const paragraphs = (lines: string[]) => lines.join("\n\n");
  const courseBody = paragraphs([course.summary, ...course.parts.map(p => paragraphs([`Part ${p.number}. ${p.title}`, p.summary, ...p.key_points])), "Sources", ...course.sources]);
  return [
    { ...base, slug: course.slug, legacy_id: `added:${course.slug}`, legacy_href: `/courses/${course.slug}`, kind: "course", title: course.title, summary: course.summary,
      body: courseBody, parent_slug: null, position: 0, links: [] },
    ...course.parts.map(p => ({ ...base, slug: p.slug, legacy_id: `added:${p.slug}`, legacy_href: `/courses/${course.slug}#part-${p.number}`, kind: "lesson",
      title: `Part ${p.number}. ${p.title}`, summary: p.summary, body: partTranscript(p), parent_slug: course.slug, position: p.number, links: [] })),
  ];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const sourceRevisionsPath = `${root}data/editorial/source-field-revisions.json`;
  const sourceRevisions: SourceRevision[] = existsSync(sourceRevisionsPath) ? JSON.parse(readFileSync(sourceRevisionsPath, "utf8")).entries : [];
  const parents = applyStructuredReading(applySourceRevisions(await readExport(), sourceRevisions), "course-parent-reading.json.gz");
  const docs = applyStructuredReading(applyStructuredReading(parents, "course-lesson-reading.json.gz"), "book-reading.json.gz");
  const classified: Classified[] = JSON.parse(gunzipSync(readFileSync(classificationPath)).toString("utf8"));
  const decisions: Decisions = existsSync(decisionsPath) ? JSON.parse(readFileSync(decisionsPath, "utf8")) : {};
  const built = buildImport(docs, classified, decisions);
  // Policy summaries the Community Outreach pages list that were written after the export (one-codebase step 4).
  const outreachPolicies: OutreachPolicy[] = JSON.parse(readFileSync(`${root}data/community-outreach/policies.json`, "utf8")).policies;
  built.resources.push(...addedPolicyResources(outreachPolicies, built.resources));
  // Courses the original application published after the export, or rebuilt since (one-codebase step 4).
  const addedPackPath = `${root}data/kb/source/added-pack-courses.json.gz`;
  if (existsSync(addedPackPath)) {
    const addedPack = JSON.parse(gunzipSync(readFileSync(addedPackPath)).toString("utf8")) as AddedPackSnapshot;
    const placement = JSON.parse(readFileSync(`${root}data/kb/source/added-pack-placement.json`, "utf8")) as AddedPackPlacement;
    built.resources.splice(0, built.resources.length, ...(withAddedPackCourses(built.resources, addedPack, placement) as ImportResource[]));
  }
  const editorialPath = `${root}data/editorial/resource-revisions.json`;
  const revisions: EditorialRevision[] = existsSync(editorialPath) ? JSON.parse(readFileSync(editorialPath, "utf8")).revisions : [];
  const partialPath = `${root}data/editorial/partial-course-resource-revisions.json`;
  const partialRevisions: EditorialRevision[] = existsSync(partialPath) ? JSON.parse(readFileSync(partialPath, "utf8")).revisions : [];
  const policyPath = `${root}data/editorial/policy-resource-revisions.json`;
  const policyRevisions: EditorialRevision[] = existsSync(policyPath) ? JSON.parse(readFileSync(policyPath, "utf8")).revisions : [];
  const revised = process.argv.includes("--without-editorial") ? built.resources : applyEditorialRevisions(built.resources, [...revisions, ...partialRevisions, ...policyRevisions]);
  const reviewedCourses = JSON.parse(readFileSync(`${root}data/editorial/course-field-revisions.json`, "utf8")).courses;
  const attributed = process.argv.includes("--without-editorial") ? revised : syncCourseSourceAttribution(revised, reviewedCourses).resources;
  const linkRepairs = JSON.parse(readFileSync(`${root}data/editorial/link-repairs.json`, "utf8")).repairs;
  const repaired = process.argv.includes("--without-editorial") ? attributed : applyLinkRepairs(attributed, linkRepairs).resources;
  const recordedBindings = JSON.parse(readFileSync(`${root}data/editorial/protected-recorded-resources.json`, "utf8")).entries;
  // Owner rule: whoever holds a responsibility is "the person or area responsible", never an office.
  // Recorded material keeps its exact words, so it still matches its audio.
  const spoken = new Set<string>(recordedBindings.map((binding: { legacyId: string }) => binding.legacyId));
  // A few export records were saved with wrongly decoded punctuation (three stray characters for an apostrophe).
  // Readers get the intended characters; the recorded-material bindings below are kept for the corrected text.
  const decoded = repaired.map(resource => ({ ...resource, title: repairMojibake(resource.title), summary: repairMojibake(resource.summary), body: repairMojibake(resource.body) }));
  const resources = process.argv.includes("--without-editorial") ? decoded : decoded.map(resource => spoken.has(resource.legacy_id) || resource.legacy_id.startsWith("added:") || resource.legacy_id.startsWith("training:") || resource.legacy_id.startsWith("leadership:") ? resource
    : { ...resource, title: responsibleWording(resource.title), summary: withoutSystemNotices(responsibleWording(resource.summary)), body: withoutSystemNotices(responsibleWording(resource.body)) })
    // Owner rule: no MMB leader-competency labels in visible text; recorded material keeps its exact words.
    .map(resource => spoken.has(resource.legacy_id) ? resource
      : { ...resource, title: withoutRetiredLabels(resource.title), summary: withoutRetiredLabels(resource.summary), body: withoutRetiredLabels(resource.body) });
  assertRecordedResourceFidelity(resources, recordedBindings);
  const skipped = built.skipped;
  const consolidationPolicy=JSON.parse(readFileSync(`${root}data/editorial/noise-consolidations.json`,"utf8"));
  const beforeWorkplaceReview=applyNoiseConsolidations(groupDocumentParts(resources),consolidationPolicy.groups);
  // The reviewed Workplace changes are checked against the text they were written for. Tests need that
  // text as it stood before the changes, so it is kept beside the finished file (also not committed).
  if(!args.get("out"))writeFileSync(`${root}data/kb/resources.before-workplace-review.jsonl`,beforeWorkplaceReview.map(r=>JSON.stringify(r)).join("\n")+"\n");
  const reviewed=applyWorkplaceLessonAudit(applyWorkplaceEditorial(normalizeReviewedFollowupBodies(normalizeReviewedSurveyRoleBodies(beforeWorkplaceReview))));
  // Last step, after every reviewed change has been checked against the text it was written for: the export
  // ended staff-written records with their search keywords. Those never reach a reader.
  const keywordTags = new Map(docs.filter(doc => doc.origin === "staff" && doc.tags?.length).map(doc => [doc.id, doc.tags!]));
  const keywordless = reviewed.map(resource => keywordTags.has(resource.legacy_id) ? { ...resource, body: withoutTrailingSearchKeywords(resource.body, keywordTags.get(resource.legacy_id)) } : resource);
  keywordless.push(waterReflectionResource());
  // Owner rule (2026-12-20): the program owner's name and the retired "digital" + "twin" term reach no reader and
  // not Ask, in any field. Applied last, to every resource, recorded ones included; a protected recorded text
  // that this ever changes must have its binding in data/editorial/protected-recorded-resources.json updated.
  const ownerless = keywordless.map(resource => ({ ...resource, title: withoutOwnerName(resource.title), summary: withoutOwnerName(resource.summary), body: withoutOwnerName(resource.body),
    source_name: resource.source_name && withoutOwnerName(resource.source_name, { midSentence: true }) }));
  const unnamed = ownerless.filter((resource, i) => JSON.stringify(resource) !== JSON.stringify(keywordless[i])).length;
  // Owner rule (2026-12-21): the statutory case management working group is never named by its formal name or
  // acronym; slugs and web addresses keep their spelling so links still work.
  const neutral = ownerless.map(resource => ({ ...resource, title: neutralWorkingGroupName(resource.title), summary: neutralWorkingGroupName(resource.summary), body: neutralWorkingGroupName(resource.body) }));
  const neutralGroup = neutral.filter((resource, i) => JSON.stringify(resource) !== JSON.stringify(ownerless[i])).length;
  // Owner rule (2026-12-23): no resource says when it, or a source it uses, was last reviewed or checked. A recorded
  // text that this ever changes would need a new recording and its binding updated, so that stops the build.
  const finalized = neutral.map(resource => ({ ...resource, title: withoutReviewDates(resource.title), summary: withoutReviewDates(resource.summary, { cut: resource.kind.startsWith("community_") }), body: withoutReviewDates(resource.body) }));
  const undated = finalized.filter((resource, i) => JSON.stringify(resource) !== JSON.stringify(neutral[i]));
  const recorded = undated.find(resource => spoken.has(resource.legacy_id));
  if (recorded) throw new Error(`A recorded text carries a review date: ${recorded.slug}. It needs an approved recording revision.`);
  writeFileSync(outPath, finalized.map(r => JSON.stringify(r)).join("\n") + "\n");
  const count = (pred: (r: ImportResource) => boolean) => finalized.filter(pred).length;
  console.log(JSON.stringify({
    resources: finalized.length, published: count(r => r.status === "published"), archived:count(r=>r.status==='archived'), unpublished_folds: count(r => r.status === "unpublished"),
    courses: count(r => r.kind === "course"), lessons: count(r => r.kind === "lesson"), culture_profiles: count(r => r.kind === "culture_profile"),
    community_briefs: count(r => r.kind === "community_brief"), community_children: count(r => r.kind.startsWith("community_") && r.kind !== "community_brief"),
    owner_name_removed: unnamed, working_group_name_neutral: neutralGroup, review_dates_removed: undated.length, skipped, decisions: existsSync(decisionsPath) ? decisionsPath : "none yet (approved strategy applied)",
  }, null, 2));
}
