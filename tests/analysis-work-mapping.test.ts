import { describe, expect, it } from 'vitest';
import { TOOLS } from '@/lib/analysis-toolkit/tools';
import { FIELD_GUIDES } from '@/lib/analysis-toolkit/field-guides';
import { readFileSync } from 'node:fs';

describe('analysis tools in the flow of work', () => {
  it('gives each tool an illustrative example, usable steps, caution and source', () => {
    for (const tool of TOOLS) {
      const guide = FIELD_GUIDES[tool.id];
      expect(guide, tool.id).toBeDefined();
      expect(guide.example).toBeTruthy();
      expect(guide.steps).toHaveLength(3);
      expect(guide.steps.every(Boolean)).toBe(true);
      expect(guide.caution).toBeTruthy();
      expect(guide.source.url).toMatch(/^https:\/\//);
    }
  });
  it('connects every tool to at least one real work context', () => {
    const links = readFileSync('components/analysis-work-links.tsx', 'utf8');
    for (const tool of TOOLS) expect(links).toContain(`['${tool.id}',`);
    expect(links).toContain('/practice/analysis-toolkit?tool=');
  });
});
