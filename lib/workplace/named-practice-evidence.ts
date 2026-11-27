import type postgres from "postgres";
import project from "./project-practice.json";
import pilot from "./practice-pilot.json";
const normalize = (value: string) => ` ${value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;
const names = [...project.tools.map(tool => ({ title: tool.title, slug: `workplace-project-${tool.id}` })), ...pilot.pilots.map(tool => ({ title: tool.title, slug: `workplace-explore-${tool.id}` }))];
/** Fast named lookup reads current canonical content and publication state; it does not use an authored snapshot. */
export async function namedPracticeEvidence(db: postgres.Sql, question: string) {
  const text = normalize(question);
  const slugs = names.filter(item => text.includes(normalize(item.title))).map(item => item.slug);
  if (!slugs.length) return null;
  const rows = await db<Array<{id:string;slug:string;title:string;kind:string;tier:string|null;body:string;source_url:string|null}>>`
    select r.id,r.slug,r.title,r.kind,r.tier,r.body,r.source_url from resources r
    left join resources parent on parent.id=r.parent_id
    where r.slug=any(${slugs}::text[]) and r.status='published'
      and (r.parent_id is null or parent.status='published') order by r.slug`;
  return rows.map((row,index) => ({ passageId: -(5300+index), resourceId: row.id, slug: row.slug, title: row.title,
    kind:row.kind,tier:row.tier,collection:"One DSD Workplace",parentTitle:null,sourceUrl:row.source_url,
    heading:"Current published practice resource",content:row.body,score:1,keywordRank:1,semanticRank:null }));
}
