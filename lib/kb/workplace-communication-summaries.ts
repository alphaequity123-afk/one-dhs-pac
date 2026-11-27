import review from "../../data/editorial/workplace-communication-summary-revisions.json" with {type:"json"};
export function applyWorkplaceCommunicationSummaries<T extends {slug:string;summary:string}>(rows:T[]):T[]{
 const bySlug=new Map(rows.map(row=>[row.slug,row]));
 for(const edit of review.edits){
  const row=bySlug.get(edit.slug);
  if(!row)throw new Error(`Missing communication summary: ${edit.slug}`);
  if(row.summary!==edit.before&&row.summary!==edit.after)throw new Error(`Communication summary changed: ${edit.slug}`);
  bySlug.set(row.slug,{...row,summary:edit.after});
 }
 return rows.map(row=>bySlug.get(row.slug)!);
}
