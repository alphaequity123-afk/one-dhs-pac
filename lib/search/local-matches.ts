import "server-only";
import fs from "node:fs";
import path from "node:path";
// Optional preview-only Model2Vec index. Never mix local vectors into hosted pgvector.
function openIndex(port:string){
 const dir=path.resolve(/* turbopackIgnore: true */ process.cwd(),"../db/preview-vectors");
 const read=(name:string)=>fs.readFileSync(/* turbopackIgnore: true */ path.join(dir,name));
 const ids:number[]=JSON.parse(read(port+".ids").toString());
 const matrix=read(port+".bin"),file=read("potion-model.safetensors");
 if(matrix.length!==ids.length*256||file.length!==30236760)throw Error("Incomplete preview search index");
 const vocab:Record<string,number>=JSON.parse(read("potion-tokenizer.json").toString()).model.vocab;
 const w=new Float32Array(file.buffer,file.byteOffset+8+file.readUInt32LE(),29528*256);
 const cache=new Map<string,number[]>();
 function encode(text:string){
 const out=new Float32Array(256);
 for(let word of text.normalize("NFD").toLowerCase().replace(/\p{M}/gu,"").match(/[\p{L}\p{N}]+|[^\s]/gu)||[]){
 let ids=cache.get(word);
 if(!ids){
 ids=[];let pos=0;
 if(word.length>100)continue;
 while(pos<word.length){
 let end=word.length;
 while(end>pos){const key=(pos?"##":"")+word.slice(pos,end);if(Object.hasOwn(vocab,key)){ids.push(vocab[key]);break} end--}
 if(end===pos){ids=[];break}
 pos=end;
 }
 if(cache.size<80000)cache.set(word,ids);
 }
 for(let id of ids)for(let j=0;j<256;j++)out[j]+=w[256*id+j];
 }
 const norm=Math.hypot(...out)||1;
 for(let j=0;j<256;j++)out[j]/=norm;
 return out;
}

 return (text:string)=>{
 const v=encode(text.slice(0,1200));
 const hits:{id:number;score:number}[]=[];
 for(let i=0;i<ids.length;i++){
 let dot=0;
 for(let j=0;j<256;j++)dot+=matrix.readInt8(i*256+j)*v[j];
 if(dot>127*.4)hits.push({id:ids[i],score:dot});
 }
 return hits.sort((a,b)=>b.score-a.score).slice(0,120).map(x=>x.id);
 };
}
let local:ReturnType<typeof openIndex>|undefined;
export function localMatches(text:string){
 if(process.env.NODE_ENV==="production")return [];
 const port=process.env.DATABASE_URL?.match(/@127\.0\.0\.1:(5547[123])\//)?.[1];
 if(!port)return [];
 try{local??=openIndex(port);return local(text)}catch{console.warn("Local preview index unavailable. Using keyword results.");return []}
}
