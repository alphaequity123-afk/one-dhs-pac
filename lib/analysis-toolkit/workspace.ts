import { z } from 'zod';
import { ACTION_PLAN, TOOLS, REAIM, EVAL_GUIDE, type Tool } from './tools';
import { benchmark, costBenefit, costEffectiveness, curve, equityRates, kpiStatus, money, needsPriority, num, pct, reaimShare, stakeholders, type Row } from './calc';
import counties from '@/data/analysis-toolkit/mn-counties.json';
import { FIELD_GUIDES } from './field-guides';

const BAD = ['__proto__', 'constructor', 'prototype'];
const key = z.string().max(160).refine(s => !BAD.includes(s), 'Unsupported field name');
const cell = z.record(key, z.string().max(20000)).refine(o => Object.keys(o).length <= 30, 'Too many columns');
export const toolkitSchema = z.object({
  version: z.literal(1),
  fields: z.record(key, z.string().max(100000)).refine(o => Object.keys(o).length <= 2000, 'Too many fields'),
  rows: z.record(key, z.array(cell).max(200)).refine(o => Object.keys(o).length <= 200, 'Too many tables')
}).strict();
export type ToolkitWorkspace = z.infer<typeof toolkitSchema>;
export const emptyToolkit = (): ToolkitWorkspace => ({ version: 1, fields: {}, rows: {} });

export function importToolkit(input: string): ToolkitWorkspace {
  if (input.length > 3_000_000) throw new Error('Use a workspace file smaller than 3 MB.');
  let value: unknown;
  try { value = JSON.parse(input); } catch { throw new Error('This file is not readable JSON. Your current work is unchanged.'); }
  const stack: Array<[unknown, number]> = [[value, 0]];
  while (stack.length) { const [node, depth] = stack.pop()!; if (depth > 12) throw new Error('The workspace structure is too deeply nested.'); if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) { if (BAD.includes(k)) throw new Error('The file contains an unsupported field name.'); stack.push([v, depth + 1]); } }
  const r = toolkitSchema.safeParse(value);
  if (!r.success) throw new Error('This file is not an analysis toolkit workspace. Your current work is unchanged.');
  return r.data;
}

export type Get = (k: string, fallback?: string) => string;
export const reader = (ws: ToolkitWorkspace, tool: string): { get: Get; rows: (k: string) => Row[] } => ({
  get: (k, fallback = '') => ws.fields[`${tool}.${k}`] ?? fallback,
  rows: k => ws.rows[`${tool}.${k}`] ?? []
});

export type CountyValue = { fips: string; name: string; value: number | null };
/** Read "county,value" lines. Accepts names with or without "County". Unknown names are reported, not guessed. */
export function readCountyCsv(text: string): { values: CountyValue[]; unknown: string[] } {
  const byName = new Map(counties.counties.map(c => [c.name.toLowerCase(), c]));
  const found = new Map<string, number>(); const seen = new Set<string>(); const unknown: string[] = [];
  text.split(/\r?\n/).map(l => l.trim()).filter(Boolean).forEach((line, i) => {
    const m = line.match(/^"?([^",]+)"?\s*,\s*(.*)$/); if (!m) { unknown.push(line.slice(0, 40)); return; }
    const name = m[1].trim().replace(/\s+county$/i, '').toLowerCase();
    if (i === 0 && /^county$/i.test(m[1].trim())) return;
    const c = byName.get(name) ?? byName.get(name.replace(/^st\.? /, 'st. '));
    if (!c) { unknown.push(m[1].trim()); return; }
    if (seen.has(c.fips)) throw new Error(`${c.name} County appears more than once. Keep one row per county; no values were replaced.`);
    seen.add(c.fips);
    const v = num(m[2], `the value for ${c.name}`, { min: -1e12 });
    if (v !== null) found.set(c.fips, v);
  });
  return { values: counties.counties.map(c => ({ fips: c.fips, name: c.name, value: found.get(c.fips) ?? null })), unknown };
}
export const countyTemplate = () => 'county,value\r\n' + counties.counties.map(c => `${c.name},`).join('\r\n') + '\r\n';

/** Plain-text results for a tool, used on screen and in downloads. Throws readable errors for invalid entries. */
export function resultLines(tool: Tool, ws: ToolkitWorkspace): string[] {
  const { get, rows } = reader(ws, tool.id); const L: string[] = [];
  switch (tool.calc) {
    case 'needs': needsPriority(rows('rows')).forEach((n, i) => L.push(`${i + 1}. ${n.need}: gap ${n.gap}${n.priority === null ? '' : `; priority ${n.priority} of 100`}${n.note ? ` (${n.note})` : ''}`)); break;
    case 'pestle': { const hh = rows('rows').filter(r => r.item && r.likelihood === 'High' && r.impact === 'High'); L.push(hh.length ? 'High likelihood and high impact: ' + hh.map(r => `${r.factor || 'Factor'}: ${r.item}`).join('; ') : 'No factor is rated high on both likelihood and impact yet.'); break; }
    case 'stake': stakeholders(rows('rows')).forEach(s => L.push(`${s.n}. ${s.name}: ${s.quadrant ?? 'add influence and interest'}${s.flag ? '. ' + s.flag : ''}`)); break;
    case 'equity': { const t = num(get('threshold', '6'), 'the small-count threshold', { min: 2, max: 100, integer: true }) ?? 6; equityRates(rows('rows'), get('reference').trim(), t).forEach(r => L.push(`${r.group}: ${r.display}; ratio to reference: ${r.ratio}`)); break; }
    case 'bench': benchmark(rows('rows'), get('benchmark'), get('direction', 'Higher') === 'Higher').forEach(b => L.push(`${b.unit}${b.period ? ' (' + b.period + ')' : ''}: ${b.value ?? 'no value'}${b.rank ? `; rank ${b.rank}` : ''}${b.meets === null ? '' : b.meets ? '; meets the benchmark' : '; does not meet the benchmark'}${b.difference === null ? '' : `; difference ${+b.difference.toFixed(2)}`}`)); break;
    case 'map': { const { values, unknown } = readCountyCsv(get('csv')); const v = values.filter(x => x.value !== null); L.push(`${v.length} of 87 counties have a value.`); if (v.length) { const s = [...v].sort((a, b) => b.value! - a.value!); L.push(`Highest: ${s.slice(0, 3).map(x => `${x.name} (${x.value})`).join(', ')}.`, `Lowest: ${s.slice(-3).reverse().map(x => `${x.name} (${x.value})`).join(', ')}.`); } if (unknown.length) L.push(`Not matched to a county: ${unknown.slice(0, 10).join(', ')}.`); rows('tribal').filter(r => r.nation).forEach(r => { const value = num(r.value, `the value for ${r.nation}`, { min: -1e12 }); L.push(`${r.nation}: ${value ?? 'no value'}`); }); break; }
    case 'cba': {
      if (!rows('rows').some(r => r.item?.trim())) break;
      costBenefit(rows('rows'), get('rate')).forEach(r => L.push(`${({ low: 'Low', mid: 'Middle', high: 'High' } as const)[r.scenario]} estimate${r.missing ? ' (incomplete subtotal)' : ''}: costs ${money(r.pvCosts)}, benefits ${money(r.pvBenefits)}, net present value ${money(r.npv)}${r.bcr === null ? ', benefit-cost ratio unavailable without positive costs' : `, benefit-cost ratio ${r.bcr.toFixed(2)}`}${r.missing ? `; ${r.missing} row(s) missing an estimate or year` : ''}.`));
      L.push('Next: check missing entries, test uncertain costs and benefits independently, and review unpriced effects and who benefits before recommending an option. Dollar results are rounded.'); break;
    }
    case 'cea': costEffectiveness(rows('rows')).forEach(o => L.push(`${o.option}: ${o.perOutcome}; ${o.incremental}.`)); break;
    case 'reaim': REAIM.forEach(([d]) => { const s = reaimShare(get(`${d}.count`), get(`${d}.total`), d); const target = num(get(`${d}.target`), `the ${d} target`, { max: 100 }); L.push(`${d}: ${s}${target === null ? '' : ` (target ${target}%)`}${get(`${d}.measure`) ? ` — ${get(`${d}.measure`)}` : ''}${get(`${d}.missing`) ? `. Who is missing: ${get(`${d}.missing`)}` : ''}`); }); break;
    case 'rba': L.push(curve(get('baseline'), get('current'), get('forecast'), get('direction', 'Higher') === 'Higher')); break;
    case 'kpi': rows('rows').filter(r => r.kpi).forEach(r => { const k = kpiStatus(r.baseline, r.target, r.current); L.push(`${r.kpi}: ${k.status}${k.progress === null ? '' : ` (${pct(k.progress, 0)} of the way to target)`}`); }); break;
    case 'evalfw': { const g = EVAL_GUIDE[get('type', 'Formative')]; if (g) L.push(`Core question: ${g[0]}`, `Typical methods: ${g[1]}`); break; }
  }
  return L;
}

export function toolReport(tool: Tool, ws: ToolkitWorkspace): string {
  const { get, rows } = reader(ws, tool.id);
  const L = [`# ${tool.name}`, '', tool.purpose, '', `Method: ${tool.basis}`, '', 'Working notes for discussion, not an official decision or requirement.', ''];
  const guide = FIELD_GUIDES[tool.id];
  if (guide) L.push("Illustrative example", guide.example, "", "Apply it in your work", ...guide.steps.map((step,i) => (i+1)+". "+step), "", "What to look for", guide.check, "", `Reference: ${guide.source.title} — ${guide.source.url}`, guide.caution, '');
  for (const p of [...tool.parts, ACTION_PLAN]) {
    if (p.type === 'text' || p.type === 'select') { const v = get(p.key, p.type === 'select' ? p.options[0] : ''); if (v) L.push(`## ${p.label}`, v, ''); }
    if (p.type === 'list') { const v = get(p.key).split(/\r?\n/).map(s => s.trim()).filter(Boolean); if (v.length) L.push(`## ${p.label}`, ...v.map(s => '- ' + s), ''); }
    if (p.type === 'rows' && tool.calc === 'equity' && p.key === 'rows') { L.push('## Groups', 'Raw group counts are excluded from this summary. Outcome rates appear in Results using the selected display threshold.', ''); continue; }
    if (p.type === 'rows') { const r = rows(p.key).filter(x => Object.values(x).some(Boolean)); if (r.length) { L.push(`## ${p.label}`, '| ' + p.columns.map(c => c.label).join(' | ') + ' |', '| ' + p.columns.map(() => '---').join(' | ') + ' |', ...r.map(x => '| ' + p.columns.map(c => (x[c.key] || '').replaceAll('|', '/')).join(' | ') + ' |'), ''); } }
    if (p.type === 'checklist') { L.push(`## ${p.label}`, ...p.items.map(([it], i) => `- [${get(`${p.key}.${i}`) === 'yes' ? 'x' : ' '}] ${it}${get(`${p.key}.${i}.note`) ? ` — ${get(`${p.key}.${i}.note`)}` : ''}`), ''); }
    if (p.type === 'ratings') { L.push(`## ${p.label}`, ...p.items.map(([it], i) => `- ${it}: ${get(`${p.key}.${i}`) || 'not rated'}${get(`${p.key}.${i}.note`) ? ` — ${get(`${p.key}.${i}.note`)}` : ''}`), ''); }
  }
  if (tool.calc === 'equity') L.push(`Display threshold: ${get('threshold', '6') || '6'}. This display setting is not a privacy or release approval. Group names, notes, totals and other data may still identify people; review before sharing. The JSON workspace contains the original counts.`, '');
  if (tool.calc === 'kpi') L.push('Progress describes movement from baseline to target. It does not show whether work is on schedule or whether a change is caused by the program.', '');
  try { const r = resultLines(tool, ws); if (r.length) L.push('## Results', ...r, ''); } catch (e) { L.push('## Results', e instanceof Error ? e.message : 'Check the entries.', ''); }
  return L.join('\n');
}

export function fullReport(ws: ToolkitWorkspace): string {
  const used = TOOLS.filter(t => Object.keys(ws.fields).some(k => k.startsWith(t.id + '.') && ws.fields[k]) || Object.keys(ws.rows).some(k => k.startsWith(t.id + '.') && ws.rows[k].length));
  if (!used.length) return 'No tools have been used in this workspace yet.';
  return ['# Analysis toolkit notes', '', `Tools used: ${used.map(t => t.name).join(', ')}`, '', ...used.map(t => toolReport(t, ws))].join('\n');
}
