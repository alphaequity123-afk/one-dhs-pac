"""Separate rewriting, fidelity checks and mapping work; classifications never certify content."""
import collections,gzip,hashlib,json
from pathlib import Path
root=Path(__file__).resolve().parents[2]
def load(name):
 p=root/name
 return json.loads(gzip.decompress(p.read_bytes()) if str(p).endswith('.gz') else p.read_text(encoding='utf8'))
rows=[json.loads(l) for l in (root/'data/kb/resources.jsonl').read_text(encoding='utf8').splitlines() if l]
coverage=load('data/editorial/coverage.json.gz');accepted={x['slug'] for x in coverage['entries'] if x['status']=='reviewed_revision_ready'}
retained={x['slug'] for x in coverage['entries'] if x['status']=='reviewed_retained_as_appropriate'}
sourceMap=load('data/editorial/shared-source-map.json.gz');mapped={x['legacyId']:x for x in sourceMap['resources']}
classification=load('data/kb/classification.json.gz')
added=load('data/kb/source/added-courses/assertive-communication.json');mediaSlugs={added['slug'],*[p['slug'] for p in added['parts']]}
protectedIds={b['legacyId'] for b in load('data/editorial/protected-recorded-resources.json')['entries']}
entries=[]
for r in rows:
 if r['slug'] in accepted:queue='accepted_authored_course_revision'
 elif r['slug'] in retained:queue='retained_after_complete_editorial_read'
 elif r['legacy_id'] in protectedIds:queue='recorded_transcript_fidelity_not_prose_rewrite'
 elif r['slug'] in mediaSlugs:queue='recording_bound_course_authored_framing_only'
 elif r['kind']=='dsd_policy':queue='authored_policy_explanation_and_scope_review'
 elif r['kind'] in ['community_section','community_brief','culture_profile','cultural_calendar','community_organization','county_agency','designated_provider','community_sources']:queue='community_context_and_directory_editorial_review'
 elif r['kind'] in ['course','lesson','curriculum','learning_module','learning_lesson','job_aid','leadership_pathway','leadership_learning']:queue='authored_learning_editorial_review'
 else:queue='authored_reference_or_tool_editorial_review'
 refs=mapped.get(r['legacy_id'],{}).get('sourceRefs',[])
 identity=any(x['match'] in ['exact_course_and_lesson_identity','exact_resource_identity'] for x in refs)
 entries.append({'slug':r['slug'],'legacyId':r['legacy_id'],'kind':r['kind'],'route':'/r/'+r['slug'],'queue':queue,'bodySha256':hashlib.sha256(r['body'].encode()).hexdigest(),'bodyAction':'Preserve spoken words exactly; check fidelity and synchronization, not stylistic rewrite.' if queue=='recorded_transcript_fidelity_not_prose_rewrite' else 'Review authored prose at canonical source; preserve official wording, quotations, source identities and recorded passages unless an explicit correction is reviewed.','metadataAction':'Review authored title/summary/access labels separately; a protected body does not exempt its framing.','sourceBoundary':'Mixed source references or policy summaries are not assumed to be verbatim official documents. Verify quotations at their source field; do not classify an entire policy page as protected.','sourceMapping':'exact_identity' if identity else 'candidate_requires_context' if refs else 'mapping_unresolved','editorialAcceptanceInferred':False,'editorialReviewAccepted':queue in ['accepted_authored_course_revision','retained_after_complete_editorial_read']})
counts=collections.Counter(e['queue'] for e in entries)
rebuilt=[{'legacyId':c['id'],'href':c['href'],'action':'Original site text was excluded because this destination was rebuilt; audit current application UI separately, not as an imported reading.','completionClaim':False} for c in classification if not c['tier'] and not c['duplicate']]
unmapped=[{'sourceId':s['sourceId'],'file':s['file'],'sourceSha256':s['sourceSha256'],'action':'Excluded individual profile under approved import scope' if s.get('scopeException')=='individual_profile_excluded' else 'Find a retained destination or document a source-only/rebuilt boundary before publishing source edits.','completionClaim':False} for s in sourceMap['nonregistrySources'] if not s['mappedLegacyIds']]
summary={'inventory':len(rows),'queueCounts':dict(counts),'acceptedAuthoredCoursePages':len(accepted),'retainedEditorialResources':len(retained),'totalEditoriallyReviewed':len(accepted)+len(retained),'recordedTranscriptBodiesNotAwaitingRewrite':counts['recorded_transcript_fidelity_not_prose_rewrite'],'authoredOrMixedPagesStillRequiringReview':len(rows)-len(accepted)-len(retained)-counts['recorded_transcript_fidelity_not_prose_rewrite'],'recordingBoundCoursePagesWithFramingReview':counts['recording_bound_course_authored_framing_only'],'rebuiltLegacyDestinationsOutsideImportedInventory':len(rebuilt),'canonicalSourceRecordsWithoutRetainedMapping':len(unmapped),'mappingCounts':dict(collections.Counter(e['sourceMapping'] for e in entries)),'limits':['A classification is a work boundary, not editorial acceptance or verification of current source facts.','Official quotations and synchronized speech are preserved at field level; mixed policy/context pages still require authored-framing review.','Transcript fidelity and title/summary review remain separate obligations; preserving speech does not certify synchronization.','Prepared and live revision counts are tracked in release receipts; this ledger is not a publication receipt.']}
assert sum(counts.values())==9453
bundle={'schemaVersion':1,'summary':summary,'entries':entries,'rebuiltLegacyDestinations':rebuilt,'canonicalSourceMappingQueue':unmapped}
(root/'data/editorial/review-work-queues.json.gz').write_bytes(gzip.compress(json.dumps(bundle,ensure_ascii=False,separators=(',',':')).encode(),compresslevel=9))
(root/'data/editorial/review-work-queues-summary.json').write_text(json.dumps(summary,indent=2)+'\n',encoding='utf8')
print(json.dumps(summary))
