export type DiscoverySource = {slug:string;title:string;href:string};
export type ResolvedDiscoverySource = {slug:string;title:string;href?:string;notice?:string;state:"available"|"replaced"|"unavailable"|"unverified"};
export type SourceRecord = {slug:string;title:string;status:string;parent_id:string|null;parent_status:string|null};
export function resolveSourceRecords(sources:DiscoverySource[],records:SourceRecord[],replacement:(slug:string)=>string|undefined):Record<string,ResolvedDiscoverySource> {
 const rows=new Map(records.map(row=>[row.slug,row]));
 const published=(row:SourceRecord|undefined)=>row?.status==='published' && (!row.parent_id || row.parent_status==='published');
 return Object.fromEntries(sources.map(source=>{
  const row=rows.get(source.slug);
  if(published(row))return [source.slug,{...source,title:row!.title,state:'available'}];
  const target=replacement(source.slug);const current=target?rows.get(target):undefined;
  if(published(current))return [source.slug,{slug:source.slug,title:current!.title,href:`/r/${current!.slug}`,state:'replaced',notice:`The earlier source, “${source.title}”, has been consolidated. This link opens the current resource.`}];
  return [source.slug,{slug:source.slug,title:source.title,state:'unavailable',notice:'This source is not currently published. The definition remains available for context; explore related resources for current guidance.'}];
 }));
}
