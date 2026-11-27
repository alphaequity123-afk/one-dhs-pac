import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { ManifestSchema, TaxonomySchema, validateManifests } from '../lib/kb/manifest';

const read = (path: string) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));
const manifests = readdirSync(new URL('../data/blocks/', import.meta.url))
  .filter(file => file.endsWith('.json') && !file.startsWith('_'))
  .map(file => ManifestSchema.parse(read(`data/blocks/${file}`)));
const briefBlock = manifests.find(block => block.id === 'ref-community-briefs')!;

describe('community brief learning connections', () => {
  it('keeps every brief connected to real classified resources without introducing orphans', () => {
    expect(briefBlock.items).toHaveLength(42);
    expect(validateManifests(manifests, TaxonomySchema.parse(read('data/blocks/_taxonomy.json'))).size).toBe(0);
    const targets = new Map(manifests.flatMap(block => block.items).map(item => [item.id, item]));
    for (const brief of briefBlock.items) {
      expect(brief.links.length, brief.id).toBeGreaterThan(0);
      expect(new Set(brief.links.map(link => `${link.to}:${link.kind}`)).size).toBe(brief.links.length);
      for (const link of brief.links) {
        expect(targets.get(link.to)?.kind, `${brief.id} → ${link.to}`).toBe('course');
        expect(link.note, brief.id).not.toBe('Reference material for this topic.');
      }
    }
  });

  it('does not send unrelated communities to Somali-specific guidance', () => {
    const somaliTarget = 'dc-s33-working-respectfully-with-somali-communities';
    expect(briefBlock.items.filter(item => item.links.some(link => link.to === somaliTarget)).map(item => item.id))
      .toEqual(['community-somali']);
    expect(briefBlock.items.find(item => item.id === 'community-hmong')?.links.some(link => link.to === 'dc-s34-working-respectfully-with-hmong-communities')).toBe(true);
    expect(briefBlock.items.find(item => item.id === 'community-deaf-deafblind-hard-of-hearing')?.links.some(link => link.to === 'dc-s18-deaf-deafblind-and-hard-of-hearing-communities')).toBe(true);
  });

  it('keeps general brief-use guidance separate from a claim of community-specific coverage', () => {
    for (const id of ['community-alaska-native', 'community-native-american', 'community-tribal-nations', 'community-amharic', 'community-arabic-speaking', 'community-french']) {
      const item = briefBlock.items.find(brief => brief.id === id)!;
      expect(item.links.every(link => link.kind === 'related'), id).toBe(true);
      expect(item.links.some(link => link.to === 'gc-using-community-briefs'), id).toBe(true);
    }
  });
});
