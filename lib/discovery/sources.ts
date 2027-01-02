import 'server-only';
import {sql} from '../db';
import {undated} from '../source-dates';
import {consolidatedSlug} from '../kb/consolidated-slugs';
import {workplaceResource} from '../workplace/evidence';
import {resolveSourceRecords,type DiscoverySource,type ResolvedDiscoverySource,type SourceRecord} from './source-state';
export async function discoverySources(sources:DiscoverySource[]):Promise<Record<string,ResolvedDiscoverySource>> {
 if(!sources.length)return {};
 try {
  const slugs=[...new Set(sources.flatMap(s=>[s.slug,consolidatedSlug(s.slug)].filter((x):x is string=>Boolean(x))))];
  const rows=await sql()<SourceRecord[]>`select r.slug,r.title,r.status,r.parent_id,parent.status as parent_status from resources r left join resources parent on parent.id=r.parent_id where r.slug=any(${slugs}::text[])`;
  for(const slug of slugs){const local=workplaceResource(slug);if(local&&!rows.some(r=>r.slug===slug))rows.push({slug,title:local.title,status:'published',parent_id:null,parent_status:null});}
  return resolveSourceRecords(sources,rows.map(undated),consolidatedSlug);
 } catch {
  /* If the check cannot run, say nothing. A failed lookup used to print
     "Source availability could not be checked" against every entry, which
     on the glossary meant the same failure line 102 times, and the owner's
     standing directive is that neither application talks about when or
     whether sources were checked. An unverified source simply renders
     without a notice. */
  return Object.fromEntries(sources.map(source=>[source.slug,{slug:source.slug,title:source.title,state:'unverified'}]));}
}
