import type {NextRequest} from 'next/server';
import {manualDocument} from '@/lib/manual-companion/document';
import {manualPages,manualSlug,manualBody} from '@/lib/manual-companion/content';
import {databaseConfigured} from '@/lib/db';
import {getPublishedResource} from '@/lib/kb/resources';
import {resourceDocument} from '@/lib/downloads/resource';
import {publicOrigin} from '@/lib/downloads/origin';
import {downloadFileName,downloadFormatDetails,isAnyDownloadFormat,isDownloadFormat,type AnyDownloadFormat,type DownloadFormat,type ResourceDocument} from '@/lib/downloads/model';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const exporters:Record<DownloadFormat,()=>Promise<(d:ResourceDocument)=>Promise<Buffer>>>={
 docx:()=>import('@/lib/downloads/exporters/docx').then(m=>m.renderDocx),xlsx:()=>import('@/lib/downloads/exporters/xlsx').then(m=>m.renderXlsx),
 pptx:()=>import('@/lib/downloads/exporters/pptx').then(m=>m.renderPptx),pdf:()=>import('@/lib/downloads/exporters/pdf').then(m=>m.renderPdf)};
function attachment(file:Buffer,format:AnyDownloadFormat,title:string,fallback=false){const body=new ArrayBuffer(file.byteLength);new Uint8Array(body).set(file);return new Response(body,{headers:{'content-type':downloadFormatDetails(format).contentType,'content-disposition':`attachment; filename="${downloadFileName(title,format)}"`,'cache-control':'private, no-store','x-content-type-options':'nosniff',...(fallback?{'x-download-fallback':'html'}:{})}});}
export async function GET(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 const format=request.nextUrl.searchParams.get('format')??'';if(!isAnyDownloadFormat(format))return Response.json({error:'Choose an available download format.'},{status:400});
 const {id}=await params;const page=manualPages.find(p=>p.id===id&&p.status==='reviewed');if(!page)return Response.json({error:'This job aid is not available.'},{status:404});
 if(!databaseConfigured())return Response.json({error:'Downloads are temporarily unavailable.'},{status:503});
 let resource;try{resource=await getPublishedResource(manualSlug(page));}catch{return Response.json({error:'Downloads are temporarily unavailable.'},{status:503});}
 if(!resource)return Response.json({error:'This job aid is not available.'},{status:404});
 const unchanged=resource.body===manualBody(page)&&resource.title===page.title&&resource.summary===(page.plain??'')&&resource.source_url===page.sourceUrl;
 // Links printed in a file must work from the file: the site's public address, and a complete address for the Practice Companion.
 const origin=publicOrigin(request);
 const linked={...resource,body:resource.body.replace(/(Open the Practice Companion: )(\/practice\/manual-companion[^\s)]*)/g,(_line:string,label:string,path:string)=>label+new URL(path,origin).toString())};
 const doc=unchanged?manualDocument(id)!:resourceDocument(linked,[],null,new URL(`/r/${resource.slug}`,origin).toString());
 const {renderText,renderHtml}=await import('@/lib/downloads/exporters/text');
 if(!isDownloadFormat(format))return attachment(format==='txt'?renderText(doc):renderHtml(doc),format,doc.title);
 try{return attachment(await(await exporters[format]())(doc),format,doc.title);}catch{return attachment(renderHtml(doc),'html',doc.title,true);}
}
