import { notFound,redirect } from "next/navigation";
import { readFileSync } from "node:fs";
import { join } from "node:path";
let links:Record<string,string>|undefined;
export default async function Asset({params}:{params:Promise<{id:string}>}) {
 const {id}=await params;
 if(!/^staff-guide-media-[0-9a-f]{18}$/.test(id))notFound();
 const targets=links??=(JSON.parse(readFileSync(join(process.cwd(),"data/search/asset-links.json"),"utf8")) as Record<string,string>);
 const href=Object.hasOwn(targets,id)?targets[id]:undefined;
 if(!href||!/^\/(?!\/)/.test(href)||href.includes("\\"))notFound();
 redirect(href);
}
