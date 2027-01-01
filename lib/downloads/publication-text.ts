import type {ResourceDocument,DocumentBlock} from "./model";

// Convert publishing marks before a renderer creates its own headings and lists.
// Leave destinations and ordinary punctuation (including filenames) intact.
function clean(s:string){
 return s.replace(/^\s*```[^\n]*$/gm,"").replace(/^\s{0,3}#{1,6}[ \t]+/gm,"")
 .replace(/!?\[([^\]\n]+)\]\((https?:\/\/[^)\s]+)\)/g,"$1 ($2)")
 .replace(/(\*\*|__|~~)([^\n]+?)\1/g,"$2")
 .replace(/(^|\s)[*_]([^*_\n]+)[*_](?=[\s.,:;!?)]|$)/g,"$1$2")
 .replace(/`([^`\n]+)`/g,"$1").replace(/^\s*>[ \t]+/gm,"").replace(/^[ \t]*[-*+]\s+/gm,"• ");
}
function rewrite(value:unknown,key=""):unknown{
 if(typeof value==="string")return key==="href"||key==="link"||key==="kind"||/^https?:\/\/\S+$/.test(value)?value:clean(value);
 if(Array.isArray(value))return value.map(v=>rewrite(v));
 if(value&&typeof value==="object")return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,rewrite(v,k)]));
 return value;
}
export function publicationText(source:ResourceDocument):ResourceDocument {
 const sections=source.sections.map(section=>({...section,blocks:section.blocks.flatMap((block):DocumentBlock[]=>{
   if(block.kind!=="paragraph"||block.runs.length!==1||block.runs[0].href)return [block];
   const run=block.runs[0];
   if(!/^\s{0,3}#{1,6}[ \t]+/m.test(run.text))return [block];
   return run.text.split(/\r?\n/).filter(Boolean).map((line):DocumentBlock=>{
    const m=/^\s{0,3}(#{1,6})[ \t]+(.+)/.exec(line);
    return m?{kind:"heading",level:m[1].length<3?2:3,text:m[2]}:{kind:"paragraph",runs:[{...run,text:line}]};
   });
 })}));
 return rewrite({...source,sections}) as ResourceDocument;
}

