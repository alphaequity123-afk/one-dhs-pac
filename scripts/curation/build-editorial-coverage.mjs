import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { gzipSync, gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
const root=new URL('../../',import.meta.url);
const rows=readFileSync(new URL('data/kb/resources.jsonl',root),'utf8').split('\n').filter(Boolean).map(l=>JSON.parse(l));
const reviewed=JSON.parse(readFileSync(new URL('data/editorial/resource-revisions.json',root),'utf8')).revisions;
const accepted=new Map(reviewed.map(r=>[r.slug,r]));
const retained=JSON.parse(readFileSync(new URL('data/editorial/retained-resource-reviews.json',root),'utf8')).entries;
const retainedBySlug=new Map(retained.map(r=>[r.slug,r]));
const trainingReviewPath=new URL('data/editorial/training-resource-reviews.json',root);
const trainingReviews=existsSync(trainingReviewPath)?JSON.parse(readFileSync(trainingReviewPath,'utf8')).entries:[];
const trainingBySlug=new Map(trainingReviews.map(r=>[r.slug,r]));
for(const receipt of trainingReviews){
 const row=rows.find(r=>r.slug===receipt.slug);
 if(!row || !row.legacy_id.startsWith('training:') || accepted.has(row.slug) || retainedBySlug.has(row.slug)
   || createHash('sha256').update(JSON.stringify([row.title,row.summary,row.body])).digest('hex')!==receipt.readingSha256
   || createHash('sha256').update(readFileSync(new URL(receipt.review.receipt,root))).digest('hex')!==receipt.review.receiptSha256)
   throw new Error(`Written training review is stale or overlaps another acceptance: ${receipt.slug}`);
}
for(const receipt of retained){
 const row=rows.find(r=>r.slug===receipt.slug);
 if(!row || accepted.has(row.slug) || createHash('sha256').update(JSON.stringify([row.title,row.summary,row.body])).digest('hex')!==receipt.readingSha256) throw new Error(`Retained editorial review is stale or overlaps a revision: ${receipt.slug}`);
  if(receipt.review.status !== 'accepted_retained' || (receipt.review.receipt && createHash('sha256').update(readFileSync(new URL(receipt.review.receipt,root))).digest('hex') !== receipt.review.receiptSha256)) throw new Error(`Retained editorial acceptance receipt changed: ${receipt.slug}`);
}
const partial=JSON.parse(readFileSync(new URL('data/editorial/source-field-revisions.json',root),'utf8')).entries;
const partialById=new Map(partial.map(r=>[r.legacyId,r]));
const partialCourses=JSON.parse(readFileSync(new URL('data/editorial/partial-course-resource-revisions.json',root),'utf8')).revisions;
const partialCoursesBySlug=new Map(partialCourses.map(r=>[r.slug,r]));
const policyPath=new URL('data/editorial/policy-resource-revisions.json',root);
const policyReviews=existsSync(policyPath)?JSON.parse(readFileSync(policyPath,'utf8')).revisions:[];
const policyBySlug=new Map(policyReviews.map(r=>[r.slug,r]));
const selected=JSON.parse(gunzipSync(readFileSync(new URL('data/kb/source/course-parent-reading.json.gz',root))).toString('utf8'));
const structured=new Set(selected.entries.map(e=>e.legacyId));
const lessons=JSON.parse(gunzipSync(readFileSync(new URL('data/kb/source/course-lesson-reading.json.gz',root))).toString('utf8'));
for(const entry of lessons.entries)structured.add(entry.legacyId);
const protectedIds=new Set(JSON.parse(readFileSync(new URL('data/editorial/protected-recorded-resources.json',root),'utf8')).entries.map(e=>e.legacyId));
const publicationPath=new URL('data/editorial/live-publication-verification.json.gz',root);
const publication=existsSync(publicationPath)?JSON.parse(gunzipSync(readFileSync(publicationPath)).toString('utf8')):null;
const published=new Map((publication?.entries??[]).map(e=>[e.slug,e.readingSha256]));
const entries=rows.map(r=>({slug:r.slug,legacyId:r.legacy_id,route:`/r/${r.slug}`,kind:r.kind,title:r.title,
  status:accepted.has(r.slug)||trainingBySlug.has(r.slug)?'reviewed_revision_ready':retainedBySlug.has(r.slug)?'reviewed_retained_as_appropriate':'editorial_review_pending',
  reviewedWrittenTraining:trainingBySlug.has(r.slug),
  retainedEditorialReview:retainedBySlug.has(r.slug),
  acceptedTextReplacements:partialById.get(r.legacy_id)?.changes.length??0,
  acceptedCanonicalFieldCount:new Set((partialById.get(r.legacy_id)?.changes??[]).map(c=>JSON.stringify([c.sourceFile,c.sourcePath]))).size,
  partialFieldReview:partialById.has(r.legacy_id),
  partialCourseInstructionReview:partialCoursesBySlug.has(r.slug),
  partialPolicyGuidanceReview:policyBySlug.has(r.slug),
  acceptedCourseInstructionFields:partialCoursesBySlug.get(r.slug)?.acceptedCanonicalFieldCount??0,
  recordedTextProtected:protectedIds.has(r.legacy_id)||r.slug.startsWith('assertive-communication'),
  structurePrepared:structured.has(r.legacy_id),
  sourceSha256:accepted.get(r.slug)?.beforeSha256??null,
  preparedBodySha256:createHash('sha256').update(r.body).digest('hex'),
  publishedVerified:published.get(r.slug)===createHash('sha256').update(JSON.stringify([r.title,r.summary,r.body])).digest('hex')}));
const report={schemaVersion:1,generatedAt:new Date().toISOString(),inventory:entries.length,reviewed:reviewed.length+retained.length,reviewedCoursePages:reviewed.length,retainedEditorialResources:retained.length,partiallyRevisedResources:partial.length,acceptedCanonicalSourceFields:new Set(partial.flatMap(r=>r.changes.map(c=>JSON.stringify([c.sourceFile,c.sourcePath])))).size,publishedVerified:0,remaining:entries.length-reviewed.length-retained.length,
  partiallyRevisedCourseParents:partialCourses.length,acceptedCourseInstructionFields:partialCourses.reduce((n,r)=>n+r.acceptedCanonicalFieldCount,0),
  note:'Preparation and editorial acceptance are distinct from live publication. Source quotations and recorded transcripts require fidelity checks rather than silent rewriting.',entries};
report.reviewed+=trainingReviews.length;
report.reviewedTrainingVersions=trainingReviews.length;
report.remaining-=trainingReviews.length;
report.publishedVerified=entries.filter(e=>e.publishedVerified).length;
report.partiallyReviewedPolicyResources=policyReviews.length;
report.publicationVerification=publication?{at:publication.verifiedAt,deployment:publication.deployment,origin:publication.origin}:null;
writeFileSync(new URL('data/editorial/coverage.json.gz',root),gzipSync(Buffer.from(JSON.stringify(report)),{level:9}));
console.log(JSON.stringify({inventory:report.inventory,reviewed:report.reviewed,remaining:report.remaining,structuredParents:selected.entries.length}));
