/** Preserve page-level evidence while presenting one source document in top-level browsing. */
export function groupDocumentParts<T extends {slug:string;parent_slug:string|null;position:number;kind:string;collection_id:string}>(resources:T[]):T[]{
 const bySlug=new Map(resources.map(r=>[r.slug,r]));
 return resources.map(r=>{const match=r.slug.match(/^(.*)-pdf-page-(\d+)$/);if(r.parent_slug||!match)return r;
 const parent=bySlug.get(match[1]);
 return parent&&!parent.parent_slug&&parent.kind===r.kind&&parent.collection_id===r.collection_id?{...r,parent_slug:parent.slug,position:Number(match[2])}:r;});
}
