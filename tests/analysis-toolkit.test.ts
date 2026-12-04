import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { benchmark, costBenefit, costEffectiveness, curve, equityRates, kpiStatus, needsPriority, num, quadrant, quantileBreaks, classOf, reaimShare, stakeholders } from '@/lib/analysis-toolkit/calc';
import { TOOLS, STAGES } from '@/lib/analysis-toolkit/tools';
import { emptyToolkit, importToolkit, readCountyCsv, countyTemplate, toolReport, fullReport, resultLines } from '@/lib/analysis-toolkit/workspace';
import counties from '@/data/analysis-toolkit/mn-counties.json';

describe('analysis toolkit calculations', () => {
  it('keeps blanks unknown and rejects invalid numbers with a readable message', () => {
    expect(num('', 'x')).toBeNull(); expect(num('1,200', 'x')).toBe(1200);
    expect(() => num('-1', 'the cost')).toThrow(/the cost/); expect(() => num('2.5', 'a count', { integer: true })).toThrow(/whole/);
  });
  it('ranks needs by gap share and severity', () => {
    const r = needsPriority([{ need: 'A', current: '50', desired: '100', severity: '5', unit: '%' }, { need: 'B', current: '90', desired: '100', severity: '5' }, { need: 'C', current: '', desired: '100' }]);
    expect(r[0].need).toBe('A'); expect(r[0].priority).toBe(50); expect(r[1].priority).toBe(10); expect(r[2].priority).toBeNull();
  });
  it('discounts costs and benefits to present value', () => {
    const r = costBenefit([{ item: 'Start-up', kind: 'Cost', year: '0', low: '100', mid: '100', high: '100' }, { item: 'Savings', kind: 'Benefit', year: '1', low: '', mid: '110', high: '121' }], '10');
    const mid = r.find(x => x.scenario === 'mid')!; expect(mid.pvBenefits).toBeCloseTo(100, 6); expect(mid.npv).toBeCloseTo(0, 6); expect(mid.bcr).toBeCloseTo(1, 6);
    expect(r.find(x => x.scenario === 'low')!.missing).toBe(1);
    expect(() => costBenefit([], '')).toThrow(/discount rate/);
  });
  it('computes cost per outcome and incremental cost against the first option', () => {
    const r = costEffectiveness([{ option: 'Current', cost: '1000', outcomes: '10' }, { option: 'New', cost: '3000', outcomes: '30' }, { option: 'Worse', cost: '2000', outcomes: '5' }]);
    expect(r[0].perOutcome).toBe('$100 per outcome'); expect(r[1].incremental).toBe('$100 for each added outcome'); expect(r[2].dominated).toBe(true);
  });
  it('places stakeholders and flags affected groups with little influence', () => {
    expect(quadrant(5, 5)).toBe('Partner closely'); expect(quadrant(5, 1)).toBe('Keep satisfied'); expect(quadrant(1, 5)).toBe('Keep informed and involved');
    const s = stakeholders([{ name: 'Families', influence: '1', interest: '5', affected: 'Yes' }]); expect(s[0].flag).toMatch(/voice/);
  });
  it('benchmarks with direction, rank and difference', () => {
    const r = benchmark([{ unit: 'A', value: '10' }, { unit: 'B', value: '20' }], '15', false);
    expect(r[0].rank).toBe(1); expect(r[0].meets).toBe(true); expect(r[1].difference).toBe(5);
  });
  it('hides small counts and complements and compares to a reference group', () => {
    const r = equityRates([{ group: 'Ref', numerator: '50', denominator: '100' }, { group: 'B', numerator: '25', denominator: '100' }, { group: 'Small', numerator: '3', denominator: '40' }], 'Ref', 6);
    expect(r[1].ratio).toBe('0.50'); expect(r[2].hidden).toBe(true); expect(r[0].ratio).toBe('Reference group');
    expect(() => equityRates([{ group: 'X', numerator: '11', denominator: '10' }], 'X', 6)).toThrow(/cannot exceed/);
  });
  it('classifies performance progress', () => {
    expect(kpiStatus('0', '100', '80').status).toBe('Progress toward target'); expect(kpiStatus('0', '100', '30').status).toBe('Progress toward target'); expect(kpiStatus('0', '100', '10').status).toBe('Progress toward target');
    expect(kpiStatus('20', '10', '12').status).toBe('Progress toward target'); expect(kpiStatus('', '1', '1').status).toBe('Add values');
  });
  it('describes RBA curves and RE-AIM shares', () => {
    expect(curve('10', '15', '12', true)).toMatch(/turning/); expect(curve('10', '8', '', true)).toMatch(/away/);
    expect(reaimShare('25', '100', 'Reach')).toBe('25.0%'); expect(() => reaimShare('101', '100', 'Reach')).toThrow();
  });
  it('builds five map classes', () => {
    const b = quantileBreaks([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]); expect(b).toEqual([2, 4, 6, 8, 10]); expect(classOf(5, b)).toBe(2);
  });
});

describe('analysis toolkit content and workspace', () => {
  it('covers every requested tool and stage', () => {
    expect(TOOLS.length).toBe(21); expect(new Set(TOOLS.map(t => t.id)).size).toBe(21);
    for (const t of TOOLS) { expect(t.stage).toBeLessThan(STAGES.length); expect(t.purpose && t.when && t.basis).toBeTruthy(); }
  });
  it('has all 87 Minnesota counties and reads county values by name', () => {
    expect(counties.counties.length).toBe(87);
    const r = readCountyCsv('county,value\nHennepin County,12\nSt. Louis,8\nNowhere,3');
    expect(r.values.find(v => v.name === 'Hennepin')!.value).toBe(12); expect(r.values.find(v => v.name === 'St. Louis')!.value).toBe(8); expect(r.unknown).toEqual(['Nowhere']);
    expect(countyTemplate().split('\r\n').length).toBe(89);
  });
  it('round-trips and rejects unsafe workspace files', () => {
    const w = emptyToolkit(); w.fields['swot.s'] = 'Strong partners'; w.rows['kpi.rows'] = [{ kpi: 'Days', baseline: '20', target: '10', current: '15' }];
    expect(importToolkit(JSON.stringify(w))).toEqual(w);
    for (const t of ['{}', '{', '{"version":1,"fields":{"__proto__":"x"},"rows":{}}']) expect(() => importToolkit(t)).toThrow();
  });
  it('produces summaries without inventing results', () => {
    const w = emptyToolkit(); expect(fullReport(w)).toMatch(/No tools/);
    w.fields['swot.s'] = 'A\nB'; const swot = TOOLS.find(t => t.id === 'swot')!; expect(toolReport(swot, w)).toContain('- A');
    const cba = TOOLS.find(t => t.id === 'cba')!; expect(resultLines(cba, w)).toEqual([]);
  });
  it('does not send work anywhere, store it in the browser or render raw HTML', () => {
    const c = readFileSync('components/analysis-toolkit.tsx', 'utf8');
    expect(c).not.toMatch(/dangerouslySetInnerHTML|fetch\(|localStorage|sessionStorage|XMLHttpRequest/);
  });
});
