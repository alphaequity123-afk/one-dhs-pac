import review from "../../data/editorial/workplace-followup-editorial-revisions.json" with {type:"json"};
export const workplaceFollowupEditorialReview=review;
type Row={slug:string;body:string;kind?:string};
/** Normalize only an exact final reviewed body before replaying earlier guarded layers. */
export function normalizeReviewedFollowupBodies<T extends Row>(rows:T[]):T[]{
 const edits=new Map(review.edits.map(edit=>[edit.slug,edit]));
 return rows.map(row=>{const edit=edits.get(row.slug);return edit&&row.body===edit.after?{...row,body:edit.before}:row;});
}
/** Apply the final reviewed layer only after the preceding editorial helpers. */
export function applyWorkplaceFollowupEditorial<T extends Row>(rows:T[]):T[]{
 const bySlug=new Map(rows.map(row=>[row.slug,row]));
 for(const edit of review.edits){
  const row=bySlug.get(edit.slug);
  if(!row||row.kind!=="lesson")throw new Error(`Missing followup lesson: ${edit.slug}`);
  if(row.body!==edit.before&&row.body!==edit.after)throw new Error(`Followup lesson changed: ${edit.slug}`);
  bySlug.set(row.slug,{...row,body:edit.after});
 }
 return rows.map(row=>bySlug.get(row.slug)!);
}
