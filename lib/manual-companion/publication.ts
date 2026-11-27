import {manualBody,reviewedManualPages,manualSlug} from './content';
type Published={slug:string;title:string;summary:string;body:string;source_url:string|null};
export function companionPublication(rows:Published[]){return reviewedManualPages.flatMap(p=>{const r=rows.find(r=>r.slug===manualSlug(p));return r?[{id:p.id,title:r.title,summary:r.summary,changed:r.body!==manualBody(p)||r.title!==p.title||r.summary!==(p.plain??'')||r.source_url!==p.sourceUrl}]:[];});}
