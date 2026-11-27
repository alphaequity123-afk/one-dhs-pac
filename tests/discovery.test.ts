import { describe, expect, it } from 'vitest';
import taxonomy from '../data/blocks/_taxonomy.json';
import { topics, glossary, SUBJECTS, discoveryMatches, discoverySearchText } from '../lib/discovery/catalog';

describe('connected topic and glossary discovery', () => {
  it('covers the existing taxonomy exactly without creating competing topic IDs', () => {
    expect(topics.map(t => t.id).sort()).toEqual(taxonomy.topics.map(t => t.id).sort());
    for (const topic of topics) {
      expect(SUBJECTS[topic.outcome]).toBeTruthy();
      expect(topic.introduction.length).toBeGreaterThan(30);
      expect(topic.sources.length).toBeGreaterThan(0);
      for (const term of topic.terms) {
        expect(topic.sources.some(s => s.slug === term.source_slug)).toBe(true);
        expect(term.definition.length).toBeGreaterThan(20);
      }
    }
  });
  it('provides unique stable term anchors and local source destinations', () => {
    expect(glossary.length).toBeGreaterThan(70);
    expect(new Set(glossary.map(t => t.id)).size).toBe(glossary.length);
    for (const term of glossary) {
      expect(term.source).toBeTruthy();
      expect(term.source.href).toMatch(/^\/(?:r|learn)\//);
    }
  });
  it('supports partial discovery without changing the meaning of unrelated Ask questions', () => {
    expect(discoveryMatches('intersection', ['Intersectionality'])).toBe(true);
    expect(discoveryMatches('unrelated', ['Intersectionality'])).toBe(false);
    expect(discoverySearchText('How does a spreadsheet pivot table work?')).toBe('How does a spreadsheet pivot table work?');
  });
});
