import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const calls = vi.hoisted(() => ({ ask: vi.fn(), configured: vi.fn(() => true) }));
vi.mock("@/lib/ask/ask", () => ({ ask: calls.ask }));
vi.mock("@/lib/db", () => ({ databaseConfigured: calls.configured }));
import { POST } from "@/app/api/ask/route";
describe("Ask attachments", () => {
 it("passes extracted file material to the answer service", async () => {
  calls.ask.mockResolvedValue({ answer: "Summary", citations: [], related: [], outcome: "answered", timings: {} });
  const attachment = { title: "notice.txt", text: "The fictional notice says renew by June.", note: "Example" };
  const response = await POST(new Request("https://example.test/api/ask", { method: "POST", headers: {"content-type":"application/json"}, body: JSON.stringify({question:"Review this", attachment}) }));
  expect(response.status).toBe(200); expect(calls.ask.mock.calls.at(-1)?.[3].attachment).toEqual(attachment);
 });
 it("rejects oversized material rather than truncating it", async () => {
  const response = await POST(new Request("https://example.test/api/ask", { method: "POST", headers: {"content-type":"application/json"}, body: JSON.stringify({question:"Review this", attachment:{title:"long.txt",text:"x".repeat(4_800_001)}}) }));
  expect(response.status).toBe(400);
  expect((await response.json()).error).toMatch(/attachment.*shorter file/i);
 });
 it("explains the question limit separately from an attachment problem", async () => {
  const response = await POST(new Request("https://example.test/api/ask", { method: "POST", body: JSON.stringify({question:"?"}) }));
  expect(response.status).toBe(400);
  expect((await response.json()).error).toContain("2 and 2,000 characters");
 });
 it("bounds the request even when a client does not send a content length", async () => {
  const response = await POST(new Request("https://example.test/api/ask", { method: "POST", headers: {"content-type":"application/json"}, body: JSON.stringify({question:"Review this", attachment:{title:"long.txt",text:"x".repeat(24_000_001)}}) }));
  expect(response.status).toBe(400);
 });
});
