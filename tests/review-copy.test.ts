import { readFileSync } from "node:fs";
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { proxy } from "@/proxy";

const post = (path: string) => proxy(new NextRequest(`https://copy.example${path}`, { method: "POST" }));

describe("a review copy saves nothing", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("does not pass submissions on to the original application", async () => {
    vi.stubEnv("REVIEW_COPY", "1");
    expect((await post("/api/intake")).status).toBe(403);
    expect((await post("/api/owner/anything")).status).toBe(403);
    expect((await post("/api/ask/transcribe")).status).toBe(200);
  });

  it("changes nothing on an ordinary deployment", async () => {
    vi.stubEnv("REVIEW_COPY", "");
    expect((await post("/api/intake")).status).toBe(200);
  });

  it("opens every database connection read-only", () => {
    expect(readFileSync("lib/db.ts", "utf8")).toMatch(/reviewCopy\(\) \? \{ connection: \{ \.\.\.extra\.connection, default_transaction_read_only: true/);
  });
});
