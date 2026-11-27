import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import http from "node:http";
import https from "node:https";
import { createHash } from "node:crypto";

export function publicAddress(ip: string): boolean {
  if (isIP(ip) === 4) {
    const [a,b,c] = ip.split(".").map(Number);
    return !(a === 0 || a === 10 || a === 127 || a >= 224 || a === 169 && b === 254 || a === 172 && b >= 16 && b <= 31 || a === 192 && (b === 168 || b === 0 || b === 2) || a === 100 && b >= 64 && b <= 127 || a === 198 && (b === 18 || b === 19 || b === 51 && c === 100) || a === 203 && b === 0 && c === 113);
  }
  const lower = ip.toLowerCase();
  return isIP(ip) === 6 && /^[23]/.test(lower) && !/^(?:2001:(?:0:|db8:|10:|20:)|2002:)/.test(lower);
}
export function sourceUrl(raw: string): URL {
  if(raw.length>4000)throw new Error('Source URL is too long.');
  const u = new URL(raw);
  if (!["https:","http:"].includes(u.protocol) || u.username || u.password || u.port || u.hostname === "localhost" || u.hostname.endsWith(".local") || u.hostname.endsWith(".internal")) throw new Error("Only public web sources can be checked.");
  u.hash = ""; return u;
}
export type SourceCheck = { classification: "available" | "missing" | "blocked" | "transient" | "unverified"; status: number | null; finalUrl: string; fingerprint?: string; title?: string; sampledBytes?: number; truncated?: boolean; note?: string; etag?:string; lastModified?:string };
const LIMIT = 512 * 1024;

/** DNS is checked and pinned for each redirect. Never send cookies, authorization or internal requests. */
export async function checkPublicSource(raw: string): Promise<SourceCheck> {
  let url: URL;
  try { url = sourceUrl(raw); } catch { return { classification:"unverified",status:null,finalUrl:raw,note:"Not a supported public source URL." }; }
  const deadline = Date.now() + 12000;
  try {
    for (let hop=0;hop<4;hop++) {
      if (Date.now() >= deadline) throw new Error("Time limit reached");
      const host = url.hostname.replace(/^\[|\]$/g, "");
      const addresses = await Promise.race([lookup(host,{all:true}), new Promise<never>((_,reject) => { const timer=setTimeout(()=>reject(new Error("DNS timeout")),2000);timer.unref(); })]);
      if (!addresses.length || addresses.some(x=>!publicAddress(x.address))) throw new Error("Source resolves to an unsupported network address");
      const pinned=addresses[0];
      const result = await new Promise<{status:number;headers:http.IncomingHttpHeaders;body:Buffer;truncated:boolean}>((resolve,reject) => {
        const request = (url.protocol === "https:" ? https : http).get(url, {
          headers:{"user-agent":"OneDSD-OneDHS-SourceReview/1.0","accept":"text/html,application/pdf,text/plain,*/*","accept-encoding":"identity"},
          // Preserve hostname/TLS verification while preventing DNS rebinding between validation and connection.
          lookup: ((_hostname: string, options: {all?:boolean}, callback: (...args: unknown[])=>void) => options?.all ? callback(null,[pinned]) : callback(null,pinned.address,pinned.family)) as never,
        }, response => {
          const chunks:Buffer[]=[];let size=0;let done=false;
          const finish=(truncated:boolean)=>{if(done)return;done=true;clearTimeout(timer);resolve({status:response.statusCode??0,headers:response.headers,body:Buffer.concat(chunks),truncated});};
          response.on("data",(chunk:Buffer)=>{const remaining=LIMIT-size;chunks.push(chunk.subarray(0,remaining));size+=Math.min(chunk.length,remaining);if(size>=LIMIT){finish(true);response.destroy();}});
          response.on("end",()=>finish(false));response.on("error",reject);
        });
        const timer=setTimeout(()=>request.destroy(new Error("Source request timeout")),Math.max(1,deadline-Date.now()));timer.unref();
        request.on("error",error=>{clearTimeout(timer);reject(error);});
      });
      if ([301,302,303,307,308].includes(result.status) && result.headers.location) {
        const next=sourceUrl(new URL(result.headers.location,url).href);
        if(url.protocol === "https:" && next.protocol !== "https:") throw new Error("Publisher redirects to an insecure address");
        url=next;continue;
      }
      const base={status:result.status,finalUrl:url.href,sampledBytes:result.body.length,truncated:result.truncated};
      if ([404,410].includes(result.status)) return {...base,classification:"missing"};
      if ([401,403,429].includes(result.status)) return {...base,classification:"blocked",note:"Access or rate restriction; not evidence of an obsolete source."};
      if (result.status < 200 || result.status >= 300) return {...base,classification:"transient"};
      if(result.headers['content-encoding'] && result.headers['content-encoding']!=='identity')return {...base,classification:'unverified',note:'The publisher returned an encoded response that needs a separate browser review.'};
      const text=result.body.toString("utf8");const title=text.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/\s+/g," ").slice(0,240);
      if (title && /404|not found|access denied|just a moment|blocked/i.test(title)) return {...base,title,classification:"unverified",note:"Successful HTTP response contains an error or challenge page."};
      const main=text.match(/<(?:main|article)\b[^>]*>([\s\S]*?)<\/(?:main|article)>/i)?.[1] ?? text;
      const visible=main.replace(/<(script|style|nav|header|footer)\b[^>]*>[\s\S]*?<\/\1>/gi,"").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim();
      const pdf=result.body.subarray(0,5).toString() === "%PDF-";
      const html=(result.headers["content-type"]??"").includes("html");
      if((result.headers['content-type']??'').includes('pdf')&&!pdf)return {...base,title,classification:'unverified',note:'The response claims to be a PDF but does not have a PDF signature.'};
      if(html && visible.length<300) return {...base,title,classification:"unverified",note:"Too little readable content to verify; may require browser rendering."};
      const fingerprint=createHash("sha256").update(pdf?result.body:visible).update(result.truncated?String(result.headers.etag??'')+String(result.headers['last-modified']??''):'').digest("hex");
      return {...base,title,classification:"available",fingerprint,etag:result.headers.etag,lastModified:result.headers['last-modified'],note:result.truncated?"Fingerprint covers a bounded sample and publisher version headers; it cannot establish that the whole document is unchanged.":undefined};
    }
    throw new Error("Too many redirects");
  } catch(error) { return {classification:"unverified",status:null,finalUrl:url.href,note:error instanceof Error?error.message:"Source could not be checked"}; }
}
