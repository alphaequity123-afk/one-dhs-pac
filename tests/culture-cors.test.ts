import { beforeEach, describe, expect, it, vi } from "vitest";
import { DHS_CLOUD_ORIGINS, DHS_GENERATION_ORIGIN, DSD_CLOUD_ORIGINS, DSD_GENERATION_ORIGIN, generationEndpoint, isCloudOrigin } from "../lib/culture-navigation/cors";
vi.mock("server-only",()=>({}));
vi.mock("@/lib/db",()=>({databaseConfigured:()=>false}));
vi.mock("@/lib/ask/openai",()=>({MODELS:{answer:()=>"none"},aiConfigured:()=>false,respond:vi.fn()}));
vi.mock("@/lib/culture-navigation/sources",()=>({generationSources:vi.fn()}));
import { OPTIONS, POST } from "../app/api/culture-navigator/generate/route";
const UNITS = [
 { unit: "dhs", other: "dsd", origin: DHS_CLOUD_ORIGINS[0], sibling: DSD_CLOUD_ORIGINS[0], backend: DHS_GENERATION_ORIGIN },
 { unit: "dsd", other: "dhs", origin: DSD_CLOUD_ORIGINS[0], sibling: DHS_CLOUD_ORIGINS[0], backend: DSD_GENERATION_ORIGIN },
] as const;
function preflight(from:string,method="POST",headers="content-type") {return new Request("https://railway.example/api/culture-navigator/generate",{method:"OPTIONS",headers:{origin:from,"access-control-request-method":method,"access-control-request-headers":headers}})}
describe.each(UNITS)("narrow Cloud browser access ($unit)",({unit,other,origin,sibling,backend})=>{
 beforeEach(()=>{vi.stubEnv("PAC_UNIT",unit)});
 it("allows an exact listed Cloud origin and only the expected preflight",()=>{const r=OPTIONS(preflight(origin));expect(r.status).toBe(204);expect(r.headers.get("access-control-allow-origin")).toBe(origin);expect(r.headers.get("access-control-allow-credentials")).toBeNull();expect(r.headers.get("access-control-allow-methods")).toBe("POST");});
 it("denies sibling, attacker, lookalike, unexpected method and extra headers",()=>{for(const req of [preflight(sibling),preflight("https://evil.test"),preflight(origin+".evil.test"),preflight(origin,"DELETE"),preflight(origin,"content-type,authorization")])expect(OPTIONS(req).status).toBe(403);});
 it("preserves CORS response on a handled unavailable fallback",async()=>{const r=await POST(new Request("https://railway.example/api/culture-navigator/generate",{method:"POST",headers:{origin,"content-type":"application/json"},body:"{}"}));expect(r.status).toBe(503);expect(r.headers.get("access-control-allow-origin")).toBe(origin);expect(r.headers.get("cache-control")).toContain("no-store");});
 it("does not grant CORS to an unlisted POST",async()=>{const r=await POST(new Request("https://railway.example/api/culture-navigator/generate",{method:"POST",headers:{origin:"https://evil.test",host:"railway.example","content-type":"application/json"},body:"{}"}));expect(r.status).toBe(403);expect(r.headers.get("access-control-allow-origin")).toBeNull()});
 it("uses the known Railway backend only from the application's own Cloud origins",()=>{expect(generationEndpoint(origin,unit)).toBe(`${backend}/api/culture-navigator/generate`);expect(generationEndpoint("https://evil.test",unit)).toBe("/api/culture-navigator/generate");expect(generationEndpoint(origin,other)).toBe("/api/culture-navigator/generate");expect(isCloudOrigin(origin,other)).toBe(false)});
});
