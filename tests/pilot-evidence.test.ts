import { expect, it } from 'vitest';
import pilot from '../lib/workplace/practice-pilot.json';
import { pilotEvidence, pilotResource } from '../lib/workplace/pilot-evidence';

it('connects every named optional reflection to the same citable source and its books', () => {
  for (const item of pilot.pilots) {
    const [hit] = pilotEvidence(`Using ${item.title}, help me explore this situation.`);
    const resource = pilotResource(hit.slug)!;
    expect(resource.body).toBe(hit.content);
    expect(resource.body).toContain(item.scenario);
    expect(resource.body).toContain('voluntary and individual');
    expect(resource.body).toContain('Full books were not read');
    for (const book of item.books) expect(resource.body).toContain(`/r/${book.resource_slug}`);
  }
});
it('does not inject pilot material into unrelated questions or invent resources', () => {
  expect(pilotEvidence('How does a spreadsheet pivot table work?')).toEqual([]);
  expect(pilotResource('unrecognized')).toBeUndefined();
});
