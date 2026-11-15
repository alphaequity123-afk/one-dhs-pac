"""Map accepted section bodies onto existing export chunks without changing resource identity.
Every whole-section before/after token sequence is checked; no fuzzy text matching or new content.
"""
import argparse,copy,difflib,gzip,hashlib,json,re
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('--manifest',required=True);a=p.parse_args()
root=Path(__file__).resolve().parents[2];manifest=json.loads(Path(a.manifest).read_text(encoding='utf8'))
assert manifest['status'] in ['root_review_accepted','independent_review_accepted'],manifest['status']
raw=[json.loads(l) for l in gzip.decompress((root/'data/kb/source/one-dsd-export.jsonl.gz').read_bytes()).decode().splitlines() if l]
active={json.loads(l)['legacy_id'] for l in (root/'data/kb/resources.jsonl').read_text(encoding='utf8').splitlines() if l}
bundle=json.loads((root/'data/editorial/source-field-revisions.json').read_text(encoding='utf8'));entries={e['legacyId']:e for e in bundle['entries']};report=[]
def norm(s):
 s=re.sub(r'\[([^\]]+)\]\([^)]*\)',r'\1',s)
 s=re.sub(r'(?m)^>\s*','',s).replace('*','')
 return s.split()
def sha(s):return hashlib.sha256(s.encode()).hexdigest()
for rec in manifest['records']:
 if not rec.get('changes'):continue
 assert len(rec['changes'])==1
 change=rec['changes'][0];community=Path(rec['file']).stem
 if rec['file']=='lib/content/water-we-swim-in.json':
  if change['path']==['essay','limits']:
   # The canonical export has no essay-limits reading. Do not attach it to a
   # neighboring essay chunk or a similarly titled recorded transcript.
   assert not any(d['id'].startswith('water-essay-limits') for d in raw)
   report.append({'manifest':Path(a.manifest).name,'recordId':rec['id'],'sourceFile':rec['file'],'sourcePath':change['path'],'status':'excluded_canonical_essay_limits_not_exported','matches':[],'proof':'Canonical export contains essay section chunks, but no essay.limits reading. Source-only correction retained in its originating application.'})
   continue
  assert change['path'][:2]==['essay','sections'] and change['path'][-1]=='body'
  prefix=f"water-essay-{rec['source']['id']}-";expectedHref='/learn/water-we-swim-in/essay'
 else:
  assert rec['file'].startswith('lib/content/community-360/') and change['path'][-1]=='body'
  prefix=f"profile-{community}-{rec['source']['id']}-";expectedHref=f'/minnesota-communities/{community}'
 docs=sorted([d for d in raw if d['id'].startswith(prefix) and d['id'] in active],key=lambda d:int(d['id'][len(prefix):]))
 assert docs and all(d['href']==expectedHref for d in docs)
 assert all(d['id'] not in entries for d in docs),'Existing source edits need an explicit rebased review, not overwrite.'
 old=norm(change['before']);new=norm(change['after']);actual=' '.join(d['text'] for d in docs).split()
 assert old==actual,('Original body does not equal exact export chunks',rec['id'])
 spans=[];start=0
 for doc in docs:
  tokens=list(re.finditer(r'\S+',doc['text']));spans.append((doc,tokens,start,start+len(tokens)));start+=len(tokens)
 edits={d['id']:[] for d in docs}
 for tag,i1,i2,j1,j2 in difflib.SequenceMatcher(None,old,new,autojunk=False).get_opcodes():
  if tag=='equal':continue
  payload=' '.join(new[j1:j2]);inserted=False
  if i1==i2:
   idx=next((n for n,(_,_,s,e) in enumerate(spans) if s<=i1<e),len(spans)-1)
   doc,tokens,s,e=spans[idx];pos=tokens[i1-s].start() if i1<e else len(doc['text'])
   edits[doc['id']].append((pos,pos,(payload+' ') if i1<e else (' '+payload)));continue
  for doc,tokens,s,e in spans:
   lo=max(i1,s);hi=min(i2,e)
   if lo>=hi:continue
   left=tokens[lo-s].start();right=tokens[hi-s-1].end()
   edits[doc['id']].append((left,right,payload if not inserted else ''));inserted=True
 revised=[];changed=[]
 for doc,tokens,s,e in spans:
  text=doc['text']
  for lo,hi,value in sorted(edits[doc['id']],reverse=True):text=text[:lo]+value+text[hi:]
  assert text.strip(),'Do not publish an empty legacy chunk.'
  revised.append(text)
  if text==doc['text']:continue
  entry={'legacyId':doc['id'],'href':doc['href'],'sourceSha256':sha(json.dumps([doc['title'],doc['summary'],doc['text']],ensure_ascii=False,separators=(',',':'))),'changes':[{'field':'text','before':doc['text'],'after':text,'sourceFile':rec['file'],'sourcePath':change['path'],'sourceRecordId':rec['id'],'sourceManifest':Path(a.manifest).name,'reason':change['reason']}]}
  entries[doc['id']]=entry;changed.append(entry)
 assert ' '.join(revised).split()==new,('Reconstructed body differs from accepted revision',rec['id'])
 oldUrls=set(re.findall(r'\]\((https?[^)]+)\)',change['before']))
 for label,url in re.findall(r'\[([^\]]+)\]\((https?[^)]+)\)',change['after']):
  if url in oldUrls:continue
  hits=[entry for entry in changed if label in entry['changes'][0]['after']]
  assert len(hits)==1,('New citation must have one exact context',label)
  hits[0].setdefault('sourceAdditions',[]).append({'label':label,'href':url,'note':'Primary-source support for the scoped population or legal eligibility clarification.','review':{'status':'accepted','evidence':'Root accepted the full repaired paragraph after checking primary sources; community-twenty-sections-batch.json verifiedSources records the exact evidence.'}})
 report.append({'manifest':Path(a.manifest).name,'recordId':rec['id'],'sourceFile':rec['file'],'sourcePath':change['path'],'originalBodySha256':sha(change['before']),'acceptedBodySha256':sha(change['after']),'status':'mapped_exact_section_reconstruction','matches':[e['legacyId'] for e in changed],'unchangedChunks':[d['id'] for d in docs if d['id'] not in {e['legacyId'] for e in changed}],'proof':'Concatenated original export chunk tokens equal full canonical before; concatenated revised tokens equal full independently accepted after. Source links added separately where newly cited.'})
bundle['entries']=list(entries.values())
(root/'output/section-source-field-revisions.json').write_text(json.dumps(bundle,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
(root/'output/section-source-mapping-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
print(json.dumps({'canonicalBodyFields':sum(r['status']=='mapped_exact_section_reconstruction' for r in report), 'sourceOnlyBodyFields':sum(not r['matches'] for r in report),'newReadingChunks':sum(len(r['matches']) for r in report),'totalPartialRecords':len(entries),'newCitationAdditions':sum(len(e.get('sourceAdditions',[])) for e in entries.values())-2}))

