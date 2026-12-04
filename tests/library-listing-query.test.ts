import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const source = readFileSync('lib/kb/resources.ts', 'utf8').replace(/\r\n/g, '\n');

it('Library and Manage listings leave out the resource body they never display', () => {
  const list = /const LIST_SELECT = [\s\S]*?`;/.exec(source)?.[0] ?? '';
  const browse = /export async function browse[\s\S]*?\n}\n/.exec(source)?.[0] ?? '';
  expect(list).toContain('r.summary');
  expect(list).not.toContain('r.body');
  expect(browse).toContain('LIST_SELECT(db)');
  expect(browse).not.toContain('${SELECT(db)}');
});

it('a single resource page still reads its full body', () => {
  const full = /const SELECT = [\s\S]*?`;/.exec(source)?.[0] ?? '';
  expect(full).toContain('r.body');
  expect(/export async function getPublishedResource[\s\S]*?\n}\n/.exec(source)?.[0]).toContain('${SELECT(db)}');
});
