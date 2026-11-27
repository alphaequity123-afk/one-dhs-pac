import type postgres from 'postgres';
/** A named resource request must not lose its source to semantically similar courses. */
export async function namedReflectionEvidence(db:postgres.Sql,question:string) {
  if(!/\bwater\s+we\s+swim\s+in\b/i.test(question))return [];
  const rows=await db<Array<{passage_id:string;resource_id:string;slug:string;title:string;kind:string;tier:string|null;heading:string;content:string}>>`
    select p.id as passage_id,r.id as resource_id,r.slug,r.title,r.kind,r.tier,p.heading,p.content
    from resources r join passages p on p.resource_id=r.id
    where r.slug='workplace-water-reflection' and r.status='published' order by p.ordinal limit 12`;
  return rows.map(r=>({passageId:Number(r.passage_id),resourceId:r.resource_id,slug:r.slug,title:r.title,kind:r.kind,tier:r.tier,collection:'one-dsd-workplace',parentTitle:null,sourceUrl:null,heading:r.heading,content:r.content,score:1,keywordRank:1,semanticRank:null}));
}
