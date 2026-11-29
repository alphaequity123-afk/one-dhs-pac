import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { brief, clarity, classify, compareOptions, deck, funnel, review, sourceProtocol, REVIEW_CRITERIA } from '@/lib/hcbs-tools/engine';
import { HCBS_TOOLS, FINDER, ROLES, CONTEXT, SAMPLES } from '@/lib/hcbs-tools/content';
import { emptyHcbs, importHcbs } from '@/lib/hcbs-tools/workspace';
import { packetText, toolNote } from '@/components/hcbs-tools';

describe('HCBS tool content', () => {
  it('has six complete tools, each reachable from the finder, insights and watch list', () => {
    expect(HCBS_TOOLS.map(t => t.id)).toEqual(['options', 'continuity', 'burden', 'funnel', 'readiness', 'accountability']);
    for (const t of HCBS_TOOLS) {
      expect(t.fields.length).toBe(5); expect(t.ratings.length).toBe(4); expect(t.steps.length).toBeGreaterThan(3);
      for (const f of t.fields) expect(typeof t.sample[f.id]).toBe('string');
      for (const r of t.ratings) expect(r.options).toContain(t.sample.ratings[r.id]);
      for (const s of t.sources) expect(s.url).toMatch(/^https:\/\//);
    }
    const ids = new Set(HCBS_TOOLS.map(t => t.id));
    for (const item of [...FINDER.map(f => f.toolKey), ...CONTEXT.insights.map(i => i.tool), ...CONTEXT.watch.map(w => w.tool)]) expect(ids.has(item)).toBe(true);
    expect(ROLES.length).toBe(5);
    expect(SAMPLES.statute.text.length).toBeGreaterThan(100);
  });

  it('keeps the application wording free of references to automated writing systems or MNIT', () => {
    const text = ['data/hcbs-tools/hcbs-core.json', 'data/hcbs-tools/hcbs-context.json', 'components/hcbs-tools.tsx', 'lib/hcbs-tools/engine.ts', 'app/one-dsd/workplace/project-practice/policy-tools/page.tsx'].map(f => readFileSync(f, 'utf8')).join('\n');
    expect(text).not.toMatch(/\bAI\b|artificial intelligence|\bLLM\b|Copilot|MNIT|chatbot|machine learning|generative/i);
    expect(readFileSync('components/hcbs-tools.tsx', 'utf8')).not.toMatch(/fetch\(|localStorage|sessionStorage|dangerouslySetInnerHTML/);
  });
});

describe('clarity check', () => {
  it('counts passive phrases, flags term drift and certainty words, and estimates a grade', () => {
    const c = clarity('Authorizations will be adjusted when thresholds are exceeded. The rule and the guidance clearly apply to everyone under the statute and the regulation.', 'public');
    expect(c.words).toBeGreaterThan(15);
    expect(c.passive.length).toBeGreaterThanOrEqual(1);
    expect(c.flags.join(' ')).toMatch(/statute.*regulation/);
    expect(c.flags.join(' ')).toMatch(/guidance/);
    expect(c.flags.join(' ')).toMatch(/clearly|everyone/);
    expect(c.grade).toBeGreaterThan(5);
    expect(clarity('', 'public').grade).toBeNull();
  });
});

describe('brief and outline', () => {
  const input = { task: 'brief', audience: 'executive', constraints: 'Effective January 1, 2027', text: SAMPLES.statute.text, recommendation: '' };
  it('separates stated obligations from gaps and never writes the recommendation', () => {
    const c = classify(input.text);
    expect(c.evidence.length).toBeGreaterThan(0);
    const b = brief(input);
    expect(b).toContain('[Evidence: stated in the text]');
    expect(b).toContain('[For the analyst to complete');
    expect(brief({ ...input, recommendation: 'Option B, owned by the waiver policy lead.' })).toContain('Option B, owned by the waiver policy lead.');
    expect(deck(input).match(/^Slide \d/gm)).toHaveLength(6);
    expect(classify('Families will hear from DHS.').gaps.length).toBeGreaterThan(2);
  });
  it('builds a domain-limited search', () => {
    expect(sourceProtocol('customized living cap', 'federal')).toContain('site:medicaid.gov');
  });
});

describe('service pathway funnel', () => {
  const stages = ['Enrolled', 'Planned', 'Authorized'];
  it('computes shares, step rates and ratios, suppresses small counts and flags gaps', () => {
    const r = funnel([{ group: 'White', s0: '1000', s1: '600', s2: '500' }, { group: 'Black', s0: '400', s1: '160', s2: '100' }, { group: 'Small', s0: '30', s1: '9', s2: '5' }], stages, 'White');
    const black = r.groups.find(g => g.group === 'Black')!;
    expect(black.cells[1].share).toBeCloseTo(0.4);
    expect(black.cells[2].step).toBeCloseTo(100 / 160);
    expect(black.cells[2].ratio).toBeCloseTo(0.25 / 0.5);
    expect(black.flag).toBe(true);
    const small = r.groups.find(g => g.group === 'Small')!;
    expect(small.cells[1].suppressed).toBe(true); expect(small.cells[1].count).toBeNull();
    expect(r.groups[0].cells[2].ratio).toBe(1);
  });
  it('reports counts that grow from one stage to the next', () => {
    expect(funnel([{ group: 'A', s0: '100', s1: '120', s2: '' }], stages, 'A').problems.join(' ')).toMatch(/larger|missing/);
  });
});

describe('option comparison', () => {
  it('weights the lenses and reports when the leader depends on one weight', () => {
    const rows = [{ option: 'A', wellbeing: '2', equity: '2', feasibility: '5', fiscal: '5', burden: '2' }, { option: 'B', wellbeing: '5', equity: '5', feasibility: '2', fiscal: '2', burden: '5' }];
    const r = compareOptions(rows, {});
    expect(r.leader).toBe('B');
    expect(compareOptions(rows, { feasibility: '5', fiscal: '5' }).leader).toBe('A');
    const tight = compareOptions([{ option: 'A', wellbeing: '4', equity: '3', feasibility: '3', fiscal: '3', burden: '3' }, { option: 'B', wellbeing: '3', equity: '4', feasibility: '3', fiscal: '3', burden: '3' }], {});
    expect(tight.close).toBe(true); expect(tight.sensitive.length).toBeGreaterThan(0);
  });
});

describe('vendor review', () => {
  it('holds on any blocking criterion and needs every criterion rated', () => {
    const best = Object.fromEntries(REVIEW_CRITERIA.map(([id, , c]) => [id, c[0]]));
    expect(review(best).total).toBe(16); expect(review(best).decision).toMatch(/^Ready/);
    expect(review({ ...best, security: REVIEW_CRITERIA[0][2][2] }).decision).toMatch(/^Hold/);
    expect(review({}).decision).toMatch(/^Incomplete/);
  });
});

describe('workspace and packet', () => {
  it('round-trips a workspace and rejects altered or hostile files', () => {
    const ws = { ...emptyHcbs(), values: { 'options.question': 'Q', 'options.r.impact': 'Protects current stability' }, rows: { options: [{ option: 'A', wellbeing: '4' }] } };
    expect(importHcbs(JSON.stringify(ws))).toEqual(ws);
    expect(() => importHcbs('{"version":2}')).toThrow();
    expect(() => importHcbs('{"version":1,"values":{"__proto__":"x"},"rows":{}}')).toThrow();
    expect(() => importHcbs('not json')).toThrow();
    expect(toolNote(HCBS_TOOLS[0], ws)).toContain('Policy or program question to resolve');
    expect(packetText(ws)).toContain('working packet');
    expect(packetText(emptyHcbs())).toBe('');
  });
});
