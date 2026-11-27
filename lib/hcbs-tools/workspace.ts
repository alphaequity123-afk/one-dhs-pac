import { z } from 'zod';

/** Everything typed into the HCBS tools, kept in the open tab and saved only when the person downloads it. */
const text = z.string().max(20000);
const row = z.record(z.string().max(40), z.string().max(2000));
export const hcbsSchema = z.object({
  version: z.literal(1),
  values: z.record(z.string().max(80), text).refine(v => Object.keys(v).length <= 600, 'Too many entries.'),
  rows: z.record(z.string().max(40), z.array(row).max(60)).refine(v => Object.keys(v).length <= 20, 'Too many tables.'),
});
export type HcbsWorkspace = z.infer<typeof hcbsSchema>;
export const emptyHcbs = (): HcbsWorkspace => ({ version: 1, values: {}, rows: {} });

const BLOCKED = new Set(['__proto__', 'prototype', 'constructor']);
function safe(value: unknown, depth = 0): boolean {
  if (depth > 6) return false;
  if (Array.isArray(value)) return value.every(v => safe(v, depth + 1));
  if (value && typeof value === 'object') return Object.entries(value).every(([k, v]) => !BLOCKED.has(k) && safe(v, depth + 1));
  return true;
}

export function importHcbs(json: string): HcbsWorkspace {
  if (json.length > 2_000_000) throw new Error('That file is too large to be an HCBS tools workspace.');
  let data: unknown;
  try { data = JSON.parse(json); } catch { throw new Error('That file is not a saved HCBS tools workspace.'); }
  if (!safe(data)) throw new Error('That file is not a saved HCBS tools workspace.');
  const parsed = hcbsSchema.safeParse(data);
  if (!parsed.success) throw new Error('That file is not a saved HCBS tools workspace, or it was changed after it was saved.');
  return parsed.data;
}
