import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { ManifestSchema, TaxonomySchema, validateManifests } from '../lib/kb/manifest';
import { workforceProblems } from '../lib/workforce/validate';
import { JOB_FAMILIES } from '../lib/workforce/matrix';
const read = (path: string) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));
describe('leadership resource graph coverage', () => {
  it('classifies and connects every current leadership course', () => {
    const courses = read('lib/leadership/deep/courses.json') as Array<{ id: string; roles: string[] }>;
    const manifests = readdirSync(new URL('../data/blocks/', import.meta.url))
      .filter(f => f.endsWith('.json') && !f.startsWith('_')).map(f => ManifestSchema.parse(read(`data/blocks/${f}`)));
    const items = manifests.flatMap(m => m.items);
    const tags = read('data/workforce/tags.json').items;
    const areas = read('data/workforce/areas.json').items;
    expect(validateManifests(manifests, TaxonomySchema.parse(read('data/blocks/_taxonomy.json'))).size).toBe(0);
    expect(workforceProblems(courses.map(c => c.id), tags, areas)).toEqual([]);
    for (const course of courses) {
      const found = items.filter(i => i.id === course.id);
      expect(found, course.id).toHaveLength(1);
      expect(found[0].links.length, course.id).toBeGreaterThan(0);
      expect(tags[course.id].written_for.map((id: string) => JOB_FAMILIES.find(f => f.id === id)?.title).map((title:string|undefined)=>title==="DSD Management Team"?"Managers and directors":title==="DSD Leadership Team"?"Executive leadership":title).sort()).toEqual([...course.roles].sort());
    }
  });
});
