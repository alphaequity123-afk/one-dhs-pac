import { describe, expect, it } from "vitest";
import type postgres from "postgres";
import { reindexResource } from "../lib/kb/reindex";

function database() {
  const writes: string[] = [];
  let currentHash = "old";
  const query = async (parts: TemplateStringsArray, ...values: unknown[]) => {
    const text = parts.join("?");
    if (text.includes("select r.title")) return [{ title: "Updated guide", summary: "", body: "Use the current contact route to resolve the access question.", parent_title: null }];
    if (text.includes("select ordinal")) return [{ ordinal: 0, content_hash: "old", has_embedding: true }];
    writes.push(text);
    if (text.includes("insert into passages")) currentHash = String(values[4]);
    if (text.includes("update passages set embedding")) return values[3] === currentHash ? [{ id: 1 }] : [];
    return [];
  };
  const db = Object.assign(query, { begin: async (run: (tx: typeof query) => Promise<unknown>) => run(query) });
  return { db: db as unknown as postgres.Sql, writes, replace: () => { currentHash = "newer edit"; } };
}

describe("owner edit indexing", () => {
  it("reports degraded semantic search when no embedding provider is configured", async () => {
    const fixture = database();
    expect(await reindexResource(fixture.db, "id")).toEqual({ passages: 1, embedded: 0, embeddingPending: true });
    expect(fixture.writes.some(q => q.includes("insert into passages"))).toBe(true);
  });
  it("replaces stale text before an embedding outage and reports the pending work", async () => {
    const fixture = database();
    const result = await reindexResource(fixture.db, "id", async () => {
      expect(fixture.writes.some(q => q.includes("insert into passages"))).toBe(true);
      throw new Error("provider unavailable");
    }, { allowEmbeddingRetry: true });
    expect(result).toEqual({ passages: 1, embedded: 0, embeddingPending: true });
  });
  it("keeps deployment indexing failures visible", async () => {
    const fixture = database();
    await expect(reindexResource(fixture.db, "id", async () => { throw new Error("provider unavailable"); })).rejects.toThrow("provider unavailable");
    expect(fixture.writes.some(q => q.includes("insert into passages"))).toBe(true);
  });
  it("does not attach a delayed embedding to a newer edit", async () => {
    const fixture = database();
    const result = await reindexResource(fixture.db, "id", async () => {
      fixture.replace();
      return [Array(1536).fill(0.1)];
    });
    expect(result.embedded).toBe(0);
  });
  it("rejects incomplete vectors without writing them", async () => {
    const fixture = database();
    await expect(reindexResource(fixture.db, "id", async () => [[1]])).rejects.toThrow("Invalid passage embedding response");
    expect(fixture.writes.some(q => q.includes("update passages set embedding"))).toBe(false);
  });
});
