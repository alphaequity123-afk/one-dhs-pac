import { beforeEach, describe, expect, it, vi } from "vitest";
import { DSD_CLOUD_ORIGINS, DSD_GENERATION_ORIGIN, generationEndpoint, isCloudOrigin } from "../lib/culture-navigation/cors";
vi.mock("server-only",()=>({}));
vi.mock("@/lib/db",()=>({databaseConfigured:()=>false}));
vi.mock("@/lib/ask/openai",()=>({MODELS:{answer:()=>"none"},aiConfigured:()=>false,respond:vi.fn()}));
vi.mock("@/lib/culture-navigation/sources",()=>({generationSources:vi.fn()}));
import { OPTIONS, POST } from "../app/api/culture-navigator/generate/route";
const origin=DSD_CLOUD_ORIGINS[0];
function preflight(from:string,method="POST",headers="content-type") {return new Request("https://railway.example/api/culture-navigator/generate",{method:"OPTIONS",headers:{origin:from,"access-control-request-method":method,"access-control-request-headers":headers}})}
beforeEach(()=>{vi.stubEnv("PAC_UNIT","dsd")});
describe("narrow Cloud browser access",()=>{
 it("allows an exact listed Cloud origin and only the expected preflight",()=>{const r=OPTIONS(preflight(origin));expect(r.status).toBe(204);expect(r.headers.get("access-control-allow-origin")).toBe(origin);expect(r.headers.get("access-control-allow-credentials")).toBeNull();expect(r.headers.get("access-control-allow-methods")).toBe("POST");});
 it("denies sibling, attacker, lookalike, unexpected method and extra headers",()=>{for(const req of [preflight("https://dhs.peopleaccessculture.com"),preflight("https://evil.test"),preflight(origin+".evil.test"),preflight(origin,"DELETE"),preflight(origin,"content-type,authorization")])expect(OPTIONS(req).status).toBe(403);});
 it("preserves CORS response on a handled unavailable fallback",async()=>{const r=await POST(new Request("https://railway.example/api/culture-navigator/generate",{method:"POST",headers:{origin,"content-type":"application/json"},body:"{}"}));expect(r.status).toBe(503);expect(r.headers.get("access-control-allow-origin")).toBe(origin);expect(r.headers.get("cache-control")).toContain("no-store");});
 it("does not grant CORS to an unlisted POST",async()=>{const r=await POST(new Request("https://railway.example/api/culture-navigator/generate",{method:"POST",headers:{origin:"https://evil.test",host:"railway.example","content-type":"application/json"},body:"{}"}));expect(r.status).toBe(403);expect(r.headers.get("access-control-allow-origin")).toBeNull()});
 it("uses the known Railway backend only from exact DSD Cloud origins",()=>{expect(generationEndpoint(origin,"dsd")).toBe(`${DSD_GENERATION_ORIGIN}/api/culture-navigator/generate`);expect(generationEndpoint("https://evil.test","dsd")).toBe("/api/culture-navigator/generate");expect(generationEndpoint(origin,"dhs")).toBe("/api/culture-navigator/generate");expect(isCloudOrigin(origin,"dhs")).toBe(false)});
});
