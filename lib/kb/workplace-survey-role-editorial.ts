import review from "../../data/editorial/workplace-survey-role-revisions.json" with {type:"json"};
export const workplaceSurveyRoleReview=review;
type Row={slug:string;body:string;kind?:string};
export function normalizeReviewedSurveyRoleBodies<T extends Row>(rows:T[]):T[]{
 return rows.map(row=>{const edit=review.edits.find(e=>e.slug===row.slug);return edit&&row.body===edit.after?{...row,body:edit.before}:row;});
}
export function applyWorkplaceSurveyRoleEditorial<T extends Row>(rows:T[]):T[]{
 const bySlug=new Map(rows.map(row=>[row.slug,row]));
 for(const edit of review.edits){
  const row=bySlug.get(edit.slug);
  if(!row||row.kind!=="lesson")throw new Error(`Missing survey-role lesson: ${edit.slug}`);
  if(row.body!==edit.before&&row.body!==edit.after)throw new Error(`Survey-role source changed: ${edit.slug}`);
  bySlug.set(row.slug,{...row,body:edit.after});
 }
 return rows.map(row=>bySlug.get(row.slug)!);
}
