import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { test } from "node:test";

const code = stripTypeScriptTypes(readFileSync("proxy.ts","utf8").replace(/^import .*$/gm,"").replaceAll("export ",""));
const transport = {
  rewrite:(url,init)=>({url:url.href,headers:init.request.headers}),
  next:()=>({skip:true}), json:Response.json
};
function route(origin,unit="dsd",path="/api/ask/read-aloud") {
  const env = {DHS_DSD_ZONE_ORIGIN:origin, ZONE_AUTH:"google"};
  const proxy = Function("NextResponse","forwardDestination","unitId","zoneIdentityToken","process",code+";return proxy")(transport,()=>null,()=>unit,async()=> "test-only",{env});
  return proxy({method:"POST",nextUrl:new URL("https://dsd.example"+path),headers:new Headers({host:"dsd.example",origin:"https://dsd.example"}),cookies:{get(){},has(){return false}}});
}

test("John read-aloud uses the runtime division origin and existing service identity",async()=>{
  const result=await route("https://backend.example");
  assert.equal(result.url,"https://backend.example/api/ask/read-aloud");
  assert.equal(result.headers.get("x-serverless-authorization"),"Bearer test-only");
  assert.equal(result.headers.get("origin"),"https://dsd.example");
});
test("rejects loops and invalid origins",async()=>{
  for(const bad of ["https://dsd.example","http://invalid.example","not-an-origin","https://backend.example/path","https://user@example.org"]){
    assert.equal((await route(bad)).status,503);
  }
});
test("preserves existing build-time fallback, other voices and DHS",async()=>{
  assert.equal((await route(undefined)).skip,true);
  assert.equal((await route("https://backend.example","dsd","/api/ask/speak")).skip,true);
  assert.equal((await route("https://backend.example","dhs")).skip,true);
});