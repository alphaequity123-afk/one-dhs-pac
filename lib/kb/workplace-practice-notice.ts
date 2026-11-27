import {createHash} from "node:crypto";
import review from "../../data/editorial/workplace-practice-notice-revisions.json" with {type:"json"};
export const workplacePracticeNoticeReview=review;
const hash=(body:string)=>createHash("sha256").update(body).digest("hex");
/** Consolidate only reviewed repeated guidance; preserve every other paragraph verbatim. */
export function applyWorkplacePracticeNotice<T extends {slug:string;kind?:string;body:string}>(rows:T[]):T[]{
 const bySlug=new Map(rows.map(row=>[row.slug,row]));
 for(const edit of review.edits){
  const row=bySlug.get(edit.slug);
  if(!row||row.kind!=="lesson")throw new Error(`Missing practice-notice lesson: ${edit.slug}`);
  const current=hash(row.body);
  if(current===edit.afterSha256)continue;
  if(current!==edit.beforeSha256)throw new Error(`Practice-notice source changed: ${edit.slug}`);
  let inserted=false,removed=0;
  const paragraphs=row.body.split("\n\n").flatMap(paragraph=>{
   if(!review.paragraphs.includes(paragraph))return [paragraph];
   removed++;
   if(inserted)return [];
   inserted=true;return [review.notice];
  });
  let body=paragraphs.join("\n\n");
  for(const exception of review.bodyExceptions.filter(entry=>entry.slug===row.slug)){
   const parts=body.split("\n\n");
   if(parts.filter(part=>part===exception.before).length!==exception.occurrences)throw new Error(`Practice-notice exception changed: ${row.slug}`);
   body=parts.map(part=>part===exception.before?exception.after:part).join("\n\n");
  }
  if(removed!==edit.removedParagraphCount||hash(body)!==edit.afterSha256)throw new Error(`Practice-notice review mismatch: ${edit.slug}`);
  bySlug.set(row.slug,{...row,body});
 }
 return rows.map(row=>bySlug.get(row.slug)!);
}
