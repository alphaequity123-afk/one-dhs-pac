import { describe, it, expect } from 'vitest';
import { benchmark, kpiStatus, equityRates, quantileBreaks } from '@/lib/analysis-toolkit/calc';
import { emptyToolkit, toolReport, fullReport, readCountyCsv, resultLines } from '@/lib/analysis-toolkit/workspace';
import { TOOLS } from '@/lib/analysis-toolkit/tools';
const tool = (id: string) => TOOLS.find(t => t.id === id)!;
describe('safe and interpretable toolkit results', () => {
  it('omits raw equity counts from both shareable summaries while preserving the private workspace', () => {
    const ws = emptyToolkit();
    ws.rows['equitydash.rows'] = [{group:'Small group',numerator:'3',denominator:'40'}, {group:'Visible group',numerator:'50',denominator:'100'}];
    expect(equityRates(ws.rows['equitydash.rows'], '', 6)[0].hidden).toBe(true);
    for (const report of [toolReport(tool('equitydash'), ws), fullReport(ws)]) {
      expect(report).toContain('Hidden: fewer than 6');
      expect(report).not.toContain('| Small group | 3 | 40 |');
      expect(report).not.toContain('| Visible group | 50 | 100 |');
      expect(report).toContain('50.0%');
      expect(report).toContain('not a privacy or release approval');
    }
    expect(ws.rows['equitydash.rows'][0].numerator).toBe('3');
  });
  it('never exports raw equity counts after a validation error or incomplete entry', () => {
    const ws = emptyToolkit();
    ws.rows['equitydash.rows'] = [{group:'Invalid',numerator:'10',denominator:'2'}, {group:'Incomplete',numerator:'3',denominator:''}];
    const report = toolReport(tool('equitydash'),ws);
    expect(report).toContain('cannot exceed');
    expect(report).not.toContain('| Invalid | 10 | 2 |');
    expect(report).not.toContain('| Incomplete | 3 |');
  });
  it('describes progress without claiming a schedule judgment', () => {
    expect(kpiStatus('0','100','80').status).toBe('Progress toward target');
    expect(kpiStatus('0','100','100').status).toBe('Target met');
    expect(kpiStatus('20','10','9').status).toBe('Target met');
    expect(kpiStatus('20','10','21').status).toBe('Moving away from target');
    expect(kpiStatus('0','100','0').status).toBe('No change');
    expect(kpiStatus('10','10','11').status).toBe('Baseline equals target');
  });
  it('uses Formative consistently for the untouched evaluation planner', () => {
    const ws=emptyToolkit();
    expect(resultLines(tool('evalfw'),ws)[0]).toMatch(/design ready/);
    expect(toolReport(tool('evalfw'),ws)).toContain('## Type of evaluation\nFormative');
  });
  it('rejects duplicate counties instead of silently replacing a value', () => {
    expect(() => readCountyCsv('county,value\nHennepin,12\nHennepin County,99')).toThrow(/more than once/);
    expect(() => readCountyCsv('county,value\nHennepin,\nHennepin,99')).toThrow(/more than once/);
  });
  it('gives tied values the same rank and describes lower-is-better failures accurately', () => {
    expect(benchmark([{unit:'A',value:'10'},{unit:'B',value:'10'},{unit:'C',value:'20'}],'15',false).map(x=>x.rank)).toEqual([1,1,3]);
    const ws=emptyToolkit();ws.fields['bench.direction']='Lower';ws.fields['bench.benchmark']='15';ws.rows['bench.rows']=[{unit:'Wait',value:'20'}];
    expect(resultLines(tool('bench'),ws)[0]).toContain('does not meet the benchmark');
    expect(resultLines(tool('bench'),ws)[0]).not.toContain('below the benchmark');
  });
  it('does not create repeated map class breaks for equal or sparse values', () => {
    expect(quantileBreaks([7,7,7])).toEqual([7]);
    expect(quantileBreaks([2,9])).toEqual([2,9]);
  });
});
