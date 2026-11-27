import { describe, it, expect, vi } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import type postgres from "postgres";
import { staffVisible } from "../lib/kb/staff-visibility";

describe("staff discovery keeps DSD program knowledge in the background", () => {
  it("excludes classified program resources and their lessons while preserving general inclusion learning", async () => {
    vi.stubEnv("PAC_UNIT", "dsd");
    const db = new PGlite();
    try {
      await db.exec(`create table resources(id int, parent_id int, collection_id text, block_id text, title text, slug text default 'fixture');
        insert into resources(id,parent_id,collection_id,block_id,title) values
        (1,null,'disability-services-policies','policy','Waiver policy'),
        (2,1,null,null,'A lesson with a general title'),
        (3,null,'courses','disability-inclusion','Accessible meetings'),
        (4,null,'courses','disability-services','Foundations of services'),
        (5,null,'courses','leadership','How DSD is organized'),
        (6,null,'equity-policy-and-framework','policy','Equity principles'),
        (7,null,'manual-practice-companion',null,'Waiver, AC and ECS case management'),
        (8,7,null,null,'HCBS practice lesson'),
        (9,null,'manual-practice-companion',null,'The Water We Swim In');`);
      const fragment = staffVisible({ unsafe: (s: string) => s } as unknown as postgres.Sql);
      const result = await db.query<{ id: number }>(`select r.id from resources r where ${fragment} order by id`);
      expect(result.rows.map(r => r.id)).toEqual([3,6,7,8]);
      const references = staffVisible({ unsafe: (s: string) => s } as unknown as postgres.Sql, "r", true);
      expect((await db.query<{id:number}>(`select r.id from resources r where ${references} order by id`)).rows.map(r=>r.id)).toEqual([1,2,3,4,5,6,7,8]);
      // All source rows remain present for Ask. This policy performs no mutation.
      expect((await db.query<{ n: number }>('select count(*)::int n from resources')).rows[0].n).toBe(9);
    } finally { await db.close(); vi.unstubAllEnvs(); }
  });
  it("leaves the DHS catalog as it is, except that The Water We Swim In is removed", () => {
    vi.stubEnv("PAC_UNIT", "dhs");
    const db = { unsafe: (s: string) => s } as unknown as postgres.Sql;
    try {
      const fragment = String(staffVisible(db));
      expect(fragment).toContain("Water We Swim In");
      expect(fragment).not.toContain("disability-services-policies");
    } finally { vi.unstubAllEnvs(); }
  });
});
