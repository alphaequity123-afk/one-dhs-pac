import { describe, it, expect } from 'vitest';
import { costBenefit, costEffectiveness, needsPriority } from '@/lib/analysis-toolkit/calc';
import { emptyToolkit, importToolkit, resultLines, toolReport, fullReport } from '@/lib/analysis-toolkit/workspace';
import { ACTION_PLAN, TOOLS } from '@/lib/analysis-toolkit/tools';
import { FIELD_GUIDES } from '@/lib/analysis-toolkit/field-guides';

describe('decision support without invented assumptions', () => {
  it('does not discount a missing year as though it happened now', () => {
    const row = { item: 'Setup', kind: 'Cost', year: '', low: '10', mid: '20', high: '30' };
    expect(costBenefit([row], '3').every(r => r.missing === 1 && r.pvCosts === 0)).toBe(true);
    expect(() => costBenefit([{ ...row, kind: '' }], '3')).toThrow(/Cost or Benefit/);
    const ws = emptyToolkit(); ws.rows['cba.rows'] = [row];
    expect(() => resultLines(TOOLS.find(t => t.id === 'cba')!, ws)).toThrow(/discount rate/);
    ws.fields['cba.rate'] = '3';
    expect(resultLines(TOOLS.find(t => t.id === 'cba')!, ws)[1]).toMatch(/incomplete subtotal/);
  });
  it('distinguishes ties, savings without lost outcomes, and reduced outcomes', () => {
    const results = costEffectiveness([
      { option: 'Current', cost: '100', outcomes: '10' },
      { option: 'Tie', cost: '100', outcomes: '10' },
      { option: 'Saving', cost: '50', outcomes: '10' },
      { option: 'Tradeoff', cost: '50', outcomes: '5' },
      { option: 'No outcome', cost: '200', outcomes: '0' }
    ]);
    expect(results[1].dominated).toBe(false);
    expect(results[1].incremental).toMatch(/Same cost and same/);
    expect(results[2].incremental).toBe('Saves $50 with the same number of outcomes');
    expect(results[3].incremental).toMatch(/5 fewer outcomes/);
    expect(results[4].perOutcome).toBe('No outcomes recorded');
    expect(results[4].dominated).toBe(true);
  });
  it('does not turn an exceeded target into an unmet need', () => {
    const r = needsPriority([
      { need: 'Coverage', current: '110', desired: '100', severity: '5' },
      { need: 'Waiting days', current: '20', desired: '10', direction: 'Lower', severity: '5' },
      { need: 'Zero target', current: '5', desired: '0', direction: 'Lower', severity: '5' }
    ]);
    expect(r.find(x => x.need === 'Coverage')!.priority).toBe(0);
    expect(r.find(x => x.need === 'Waiting days')!.priority).toBe(100);
    expect(r.find(x => x.need === 'Zero target')!.priority).toBeNull();
  });
});

describe('practical guidance and action plans', () => {
  it('provides a source and practical steps for each of the 21 tools', () => {
    for (const tool of TOOLS) {
      const guide = FIELD_GUIDES[tool.id];
      expect(guide.example.length).toBeGreaterThan(20);
      expect(guide.steps).toHaveLength(3);
      expect(guide.caution).toBeTruthy();
      expect(new URL(guide.source.url).protocol).toBe('https:');
    }
  });
  it('round-trips each action plan and includes it in both downloads', () => {
    const ws = emptyToolkit();
    for (const tool of TOOLS) ws.rows[`${tool.id}.${ACTION_PLAN.key}`] = [{ action: `Review ${tool.id}`, owner: 'Program lead', timing: 'Next planning meeting', followup: 'Record a decision and evidence' }];
    const restored = importToolkit(JSON.stringify(ws));
    expect(restored).toEqual(ws);
    for (const tool of TOOLS) {
      const report = toolReport(tool, restored);
      expect(report).toContain(`Review ${tool.id}`);
      expect(report).toContain('Program lead');
      expect(report).toContain('Next planning meeting');
      expect(report).toContain('Record a decision and evidence');
      expect(fullReport(restored)).toContain(`Review ${tool.id}`);
    }
  });
});
