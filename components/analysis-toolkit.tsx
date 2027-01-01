'use client';
import { useEffect, useId, useRef, useState, type RefObject } from 'react';
import Link from 'next/link';
import counties from '@/data/analysis-toolkit/mn-counties.json';
import { ACTION_PLAN, STAGES, TOOLS, REAIM, EVAL_GUIDE, TRIBAL_NATIONS, type Part, type Tool } from '@/lib/analysis-toolkit/tools';
import { emptyToolkit, importToolkit, reader, readCountyCsv, countyTemplate, resultLines, toolReport, fullReport, type ToolkitWorkspace } from '@/lib/analysis-toolkit/workspace';
import { classOf, equityRates, num, quantileBreaks, stakeholders, kpiStatus, pct, type Row } from '@/lib/analysis-toolkit/calc';
import styles from './analysis-toolkit.module.css';
import { FIELD_GUIDES } from '@/lib/analysis-toolkit/field-guides';
import { WaiverServiceExample } from './waiver-service-example';
import { equityToolkitHref } from '@/lib/unit-redirects';

const SHADES = ['#e3ecf4', '#b6cde1', '#7aa3c7', '#3a6f9f', '#003865'];
function download(name: string, text: string, type: string) { const u = URL.createObjectURL(new Blob([text], { type })); const a = document.createElement('a'); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000); }
function attempt<T>(fn: () => T): [T | null, string] { try { return [fn(), '']; } catch (e) { return [null, e instanceof Error ? e.message : 'Check these entries.']; } }

export function AnalysisToolkit({ initialStage, initialTool, organization = 'One DHS' }: { initialStage?: string; initialTool?: string; organization?: 'One DHS' | 'One DSD' }) {
  const startTool = TOOLS.find(t => t.id === initialTool);
  const stageFromQuery = Number(initialStage);
  const [stage, setStage] = useState<number>(startTool ? startTool.stage : Number.isInteger(stageFromQuery) && stageFromQuery >= 0 && stageFromQuery < STAGES.length ? stageFromQuery : 0);
  const [toolId, setToolId] = useState<string>(startTool?.id ?? '');
  const [ws, setWs] = useState<ToolkitWorkspace>(emptyToolkit);
  const [status, setStatus] = useState(''), [error, setError] = useState('');
  const heading = useRef<HTMLHeadingElement>(null), moved = useRef(false), fileId = useId();
  // A saved workspace waits here until the person agrees to replace entries already in this tab.
  const [pending, setPending] = useState<ToolkitWorkspace | null>(null);
  const confirmRef = useRef<HTMLParagraphElement>(null), fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => { if (pending) confirmRef.current?.focus(); }, [pending]);
  const hasEntries = Object.values(ws.fields).some(Boolean) || Object.values(ws.rows).some(r => r.length);
  const settle = (next: ToolkitWorkspace | null) => { if (next) { setWs(next); say('Saved workspace opened.'); } else say('Your current entries were kept. The saved workspace was not opened.'); setPending(null); fileRef.current?.focus(); };
  useEffect(() => { if (moved.current) { heading.current?.focus(); moved.current = false; } }, [toolId, stage]);
  useEffect(() => { if (!Object.keys(ws.fields).length && !Object.keys(ws.rows).length) return; const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); }; window.addEventListener('beforeunload', warn); return () => window.removeEventListener('beforeunload', warn); }, [ws]);
  const tool = TOOLS.find(t => t.id === toolId);
  const open = (id: string) => { moved.current = true; setToolId(id); setError(''); setStatus(''); };
  const pickStage = (i: number) => { moved.current = true; setStage(i); setToolId(''); };
  const setField = (k: string, v: string) => setWs(w => ({ ...w, fields: { ...w.fields, [k]: v } }));
  const setRows = (k: string, r: Row[]) => setWs(w => ({ ...w, rows: { ...w.rows, [k]: r } }));
  const say = (s: string) => { setError(''); setStatus(s); };

  return <div className={styles.kit}>
    <header>
      <p className={styles.note}>{organization} · Practice Companion</p>
      <h1 ref={!tool ? heading : undefined} tabIndex={-1}>21 methods for policy and program analysis</h1>
      <p>Twenty-one policy, program and data tools, arranged by the stage of the work where they help most. Each one keeps your notes together and produces a summary you can download and share. Use aggregate information only, never a person’s records.</p>
      <p><Link href="/practice/manual-companion?section=policy">Return to policy planning in the Practice Companion</Link> · <Link href={equityToolkitHref()}>Equity Analysis Toolkit</Link></p>
    </header>
    {!tool && <WaiverServiceExample onChoose={open} />}
    <nav aria-label="Stages of the work" className={styles.nav}>{STAGES.map((s, i) => <button key={s} aria-pressed={stage === i && !tool} onClick={() => pickStage(i)}>{s}</button>)}</nav>
    <div aria-live="polite" className={styles.status}>{status}{error && <span className={styles.error}>{error}</span>}</div>

    {!tool && <section aria-labelledby="stage-h">
      <h2 id="stage-h">{STAGES[stage]}</h2>
      <div className={styles.grid}>{TOOLS.filter(t => t.stage === stage).map(t => <article className={styles.card} key={t.id}>
        <p className={styles.tag}>{t.family} tool</p><h3>{t.name}</h3><p>{t.purpose}</p><p className={styles.note}><strong>Use it:</strong> {t.when}</p>
        <button onClick={() => open(t.id)} aria-label={`Open ${t.name}`}>Open</button></article>)}</div>
    </section>}

    {tool && <ToolView tool={tool} ws={ws} setField={setField} setRows={setRows} headingRef={heading} back={() => pickStage(tool.stage)} say={say} fail={message => { setStatus(''); setError(message); }} />}

    <section className={styles.panel} aria-labelledby="ws-h">
      <h2 id="ws-h">Your workspace</h2>
      <p className={styles.note}>Entries stay in this open tab until you download them. This toolkit does not upload or save your entries automatically. The JSON workspace contains all original entries, including counts hidden in results; keep it in approved storage. Markdown summaries omit raw equity group counts but still need review before sharing.</p>
      <div className={styles.actions}>
        <button onClick={() => { download('analysis-toolkit-workspace.json', JSON.stringify(ws, null, 2), 'application/json'); say('Workspace downloaded.'); }}>Download private workspace (JSON)</button>
        <label className={styles.filebtn} htmlFor={fileId}>Open a saved workspace</label>
        <input id={fileId} ref={fileRef} className={styles.sr} type="file" accept="application/json,.json" onChange={async e => { const f = e.target.files?.[0]; if (!f) return; try { const next = importToolkit(await f.text()); setStatus(''); setError(''); if (hasEntries) setPending(next); else { setWs(next); say('Saved workspace opened.'); } } catch (err) { setStatus(''); setError(err instanceof Error ? err.message : 'That file could not be opened.'); } e.target.value = ''; }} />
        <button onClick={() => { download('analysis-toolkit-notes.md', fullReport(ws), 'text/markdown'); say('Notes for every tool you used were downloaded.'); }}>Download all notes (Markdown)</button>
      </div>
      {pending && <div className={styles.callout} role="group" aria-label="Open the saved workspace">
        <p ref={confirmRef} tabIndex={-1}>The file is ready to open. It will replace the entries in this open tab. Download your current workspace first if you want to keep them.</p>
        <div className={styles.actions}><button onClick={() => settle(pending)}>Replace with this workspace</button><button onClick={() => settle(null)}>Keep current work</button></div>
      </div>}
    </section>
  </div>;
}

function ToolView({ tool, ws, setField, setRows, headingRef, back, say, fail }: { tool: Tool; ws: ToolkitWorkspace; setField: (k: string, v: string) => void; setRows: (k: string, r: Row[]) => void; headingRef: RefObject<HTMLHeadingElement | null>; back: () => void; say: (s: string) => void; fail: (s: string) => void }) {
  const { get, rows } = reader(ws, tool.id);
  const k = (key: string) => `${tool.id}.${key}`;
  const [lines, err] = attempt(() => resultLines(tool, ws));
  const report = () => toolReport(tool, ws);
  const guide = FIELD_GUIDES[tool.id];
  return <section className={styles.tool} aria-labelledby="tool-h">
    <button className={styles.back} onClick={back}>Back to {STAGES[tool.stage]}</button>
    <p className={styles.tag}>{STAGES[tool.stage]} · {tool.family} tool</p>
    <h2 id="tool-h" ref={headingRef} tabIndex={-1}>{tool.name}</h2>
    <p>{tool.purpose}</p>
    {guide && <div className={styles.callout}>
      <h3>Example</h3><p>{guide.example}</p>
      <h3>Apply it in your work</h3>
      <ol>{guide.steps.map(step => <li key={step}>{step}</li>)}</ol>
      <p><strong>What to look for</strong> · {guide.check}</p>
      <p className={styles.note}>{guide.caution}</p>
      <p><a href={guide.source.url}>{guide.source.title}</a></p>
    </div>}
    <details><summary>When to use it and how it works</summary><p><strong>Use it:</strong> {tool.when}</p><p><strong>Method:</strong> {tool.basis}</p>{tool.id === 'equityia' && <p><Link href={equityToolkitHref()}>Open the Equity Analysis Toolkit</Link></p>}</details>

    {tool.calc === 'equity' && <p className={styles.note}>Start with the same outcome and time period for every group. Enter people reaching the outcome and the total in each group. Review differences with the people affected; a ratio is not proof of a cause. The display threshold is not an approved disclosure rule.</p>}
    {tool.calc === 'kpi' && <p className={styles.note}>Enter the starting value, target and latest value. Add the reporting period, target due date and next review. The result describes movement only; discuss whether the pace is sufficient with the measure owner.</p>}
    {tool.calc === 'map' && <p className={styles.note}>Choose a measure that can be compared across counties. A count shows volume; a rate needs a suitable denominator. Check missing data and small populations before interpreting the colors. This map does not apply suppression or authorize release of sensitive data.</p>}
    {tool.calc === 'reaim' && <ReaimInputs get={get} set={(key, v) => setField(k(key), v)} />}
    {tool.parts.map(p => <PartView key={p.key} part={p} toolId={tool.id} get={get} set={(key, v) => setField(k(key), v)} rows={rows(p.key)} setRows={r => setRows(k(p.key), r)} />)}
    {tool.calc === 'map' && <div className={styles.actions}><button onClick={() => { download('mn-county-template.csv', countyTemplate(), 'text/csv'); say('County template downloaded.'); }}>Download county template (CSV)</button><button onClick={() => { if (!rows('tribal').length) setRows(k('tribal'), TRIBAL_NATIONS.map(n => ({ nation: n, value: '' }))); }}>List the 11 Tribal Nations</button></div>}
    {tool.calc === 'evalfw' && <EvalGuide type={get('type', 'Formative')} />}

    <div className={styles.panel}>
      <h3>Results</h3>
      {err ? <p className={styles.error} role="alert">{err}</p> : lines && lines.length ? <ul>{lines.map((l, i) => <li key={i}>{l}</li>)}</ul> : !['logic'].includes(tool.calc ?? '') && tool.calc ? <p className={styles.note}>Results appear here as you add information.</p> : <p className={styles.note}>Your entries are gathered in the summary below.</p>}
      {tool.calc === 'stake' && !err && <StakeGrid rows={rows('rows')} />}
      {tool.calc === 'equity' && !err && <EquityChart rows={rows('rows')} reference={get('reference').trim()} threshold={get('threshold', '6')} measure={get('measure')} />}
      {tool.calc === 'map' && !err && <CountyMap csv={get('csv')} measure={get('measure')} lowDark={get('direction', 'Higher values') === 'Lower values'} />}
      {tool.calc === 'logic' && <LogicTable get={get} />}
      {tool.calc === 'kpi' && !err && <KpiTable rows={rows('rows')} />}
    </div>

    <PartView part={ACTION_PLAN} toolId={tool.id} get={get} set={(key, v) => setField(k(key), v)} rows={rows(ACTION_PLAN.key)} setRows={r => setRows(k(ACTION_PLAN.key), r)} />
    <details className={styles.panel}><summary>Review and download your action plan and summary</summary><div className={styles.output} tabIndex={0} role="region" aria-label={`${tool.name} summary`}>{report()}</div>
      <div className={styles.actions}>
        <button onClick={() => { download(`${tool.id}-notes.md`, report(), 'text/markdown'); say('Summary downloaded.'); }}>Download summary (Markdown)</button>
        <button onClick={async () => { try { await navigator.clipboard.writeText(report()); say('Summary copied.'); } catch { fail('Copy was unavailable. Download the summary instead.'); } }}>Copy summary</button>
      </div><p className={styles.note}>Review before sharing. These are working notes, not an official decision.</p></details>
  </section>;
}

function PartView({ part, toolId, get, set, rows, setRows }: { part: Part; toolId: string; get: (k: string, f?: string) => string; set: (k: string, v: string) => void; rows: Row[]; setRows: (r: Row[]) => void }) {
  const id = useId();
  // Removing a row removes the button that had focus. Focus moves to the row that took its place, or to "Add a row".
  const box = useRef<HTMLFieldSetElement>(null), afterRemove = useRef<number | null>(null);
  useEffect(() => {
    if (afterRemove.current === null) return;
    const buttons = box.current?.querySelectorAll<HTMLButtonElement>('button[data-remove]') ?? [];
    const next = buttons[Math.min(afterRemove.current, buttons.length - 1)] ?? box.current?.querySelector<HTMLButtonElement>('button[data-add]');
    afterRemove.current = null; next?.focus();
  }, [rows.length]);
  if (part.type === 'text') return <div className={styles.field}><label htmlFor={id}>{part.label}</label>{part.hint && <span className={styles.note} id={id + 'h'}>{part.hint}</span>}
    {part.multiline ? <textarea id={id} aria-describedby={part.hint ? id + 'h' : undefined} maxLength={toolId === 'map' ? 100000 : 20000} value={get(part.key)} onChange={e => set(part.key, e.target.value)} /> : <input id={id} aria-describedby={part.hint ? id + 'h' : undefined} inputMode={part.numeric ? 'decimal' : undefined} maxLength={2000} value={get(part.key, part.key === 'threshold' ? '6' : '')} onChange={e => set(part.key, e.target.value)} />}</div>;
  if (part.type === 'select') return <div className={styles.field}><label htmlFor={id}>{part.label}</label><select id={id} value={get(part.key, part.options[0])} onChange={e => set(part.key, e.target.value)}>{part.options.map(o => <option key={o}>{o}</option>)}</select></div>;
  if (part.type === 'list') return <div className={styles.field}><label htmlFor={id}>{part.label}</label><span className={styles.note} id={id + 'h'}>{part.hint ?? 'One item per line.'}</span><textarea id={id} aria-describedby={id + 'h'} maxLength={20000} value={get(part.key)} onChange={e => set(part.key, e.target.value)} /></div>;
  if (part.type === 'checklist') return <fieldset className={styles.fieldset}><legend>{part.label}</legend>{part.items.map(([label, detail], i) => <div key={i} className={styles.checkrow}>
    <label className={styles.check}><input type="checkbox" checked={get(`${part.key}.${i}`) === 'yes'} onChange={e => set(`${part.key}.${i}`, e.target.checked ? 'yes' : '')} /><span><strong>{label}</strong>{detail && <><br /><span className={styles.note}>{detail}</span></>}</span></label>
    <div className={styles.field}><label htmlFor={`${id}-${i}`}>How you will do this</label><input id={`${id}-${i}`} maxLength={2000} value={get(`${part.key}.${i}.note`)} onChange={e => set(`${part.key}.${i}.note`, e.target.value)} /></div></div>)}</fieldset>;
  if (part.type === 'ratings') return <fieldset className={styles.fieldset}><legend>{part.label}</legend>{part.items.map(([label, detail], i) => <div key={i} className={styles.ratingrow}>
    <div><strong>{label}</strong>{detail && <p className={styles.note}>{detail}</p>}</div>
    <div className={styles.field}><label htmlFor={`${id}-r${i}`}>Rating</label><select id={`${id}-r${i}`} value={get(`${part.key}.${i}`)} onChange={e => set(`${part.key}.${i}`, e.target.value)}><option value="">Not rated</option>{part.options.map(o => <option key={o}>{o}</option>)}</select></div>
    <div className={styles.field}><label htmlFor={`${id}-n${i}`}>Notes</label><input id={`${id}-n${i}`} maxLength={2000} value={get(`${part.key}.${i}.note`)} onChange={e => set(`${part.key}.${i}.note`, e.target.value)} /></div></div>)}</fieldset>;
  // rows
  const remove = (i: number) => { afterRemove.current = i; setRows(rows.filter((_, j) => j !== i)); };
  const add = () => setRows([...rows, Object.fromEntries(part.columns.map(c => [c.key, c.type === 'select' && c.options ? (c.key === 'severity' || c.key === 'influence' || c.key === 'interest' ? '' : c.options[0]) : '']))]);
  return <fieldset className={styles.fieldset} ref={box}><legend>{part.label}</legend>{part.hint && <p className={styles.note}>{part.hint}</p>}
    {rows.length ? <div className={styles.scroll} tabIndex={0} role="region" aria-label={part.label}><table><thead><tr><th scope="col">#</th>{part.columns.map(c => <th scope="col" key={c.key}>{c.label}</th>)}<th scope="col"><span className={styles.sr}>Remove</span></th></tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}><th scope="row">{i + 1}</th>{part.columns.map(c => <td key={c.key}>{c.type === 'select'
        ? <select aria-label={`${c.label}, row ${i + 1}`} value={r[c.key] ?? ''} onChange={e => setRows(rows.map((x, j) => j === i ? { ...x, [c.key]: e.target.value } : x))}>{(['severity', 'influence', 'interest'].includes(c.key)) && <option value="">—</option>}{c.options!.map(o => <option key={o}>{o}</option>)}</select>
        : <input aria-label={`${c.label}, row ${i + 1}`} inputMode={c.type === 'number' ? 'decimal' : undefined} maxLength={2000} value={r[c.key] ?? ''} onChange={e => setRows(rows.map((x, j) => j === i ? { ...x, [c.key]: e.target.value } : x))} />}</td>)}
        <td><button data-remove onClick={() => remove(i)} aria-label={`Remove row ${i + 1}`}>Remove</button></td></tr>)}</tbody></table></div> : <p className={styles.note}>No rows yet.</p>}
    <button data-add onClick={add} disabled={rows.length >= 200}>Add a row</button></fieldset>;
}

function ReaimInputs({ get, set }: { get: (k: string, f?: string) => string; set: (k: string, v: string) => void }) {
  const id = useId();
  return <fieldset className={styles.fieldset}><legend>Five dimensions</legend>{REAIM.map(([d, def, q], i) => <div key={d} className={styles.reaim}>
    <h3>{d}</h3><p className={styles.note}>{def}.</p>
    <div className={styles.grid}>{([['measure', 'How you will measure it', ''], ['count', 'Count', 'decimal'], ['total', 'Out of', 'decimal'], ['target', 'Target (%)', 'decimal']] as const).map(([f, label, mode]) => <div className={styles.field} key={f}><label htmlFor={`${id}-${i}-${f}`}>{label}</label><input id={`${id}-${i}-${f}`} inputMode={mode || undefined} maxLength={2000} value={get(`${d}.${f}`)} onChange={e => set(`${d}.${f}`, e.target.value)} /></div>)}</div>
    <div className={styles.field}><label htmlFor={`${id}-${i}-m`}>{q}</label><input id={`${id}-${i}-m`} maxLength={2000} value={get(`${d}.missing`)} onChange={e => set(`${d}.missing`, e.target.value)} /></div></div>)}</fieldset>;
}

function EvalGuide({ type }: { type: string }) { const g = EVAL_GUIDE[type]; return g ? <div className={styles.callout}><p><strong>{type} evaluation asks:</strong> {g[0]}</p><p><strong>Usually uses:</strong> {g[1]}</p></div> : null; }

function StakeGrid({ rows }: { rows: Row[] }) {
  const s = stakeholders(rows).filter(x => x.influence !== null && x.interest !== null);
  if (!s.length) return null;
  const P = 40, W = 360, X = (v: number) => P + ((v - 1) / 4) * (W - 2 * P), Y = (v: number) => W - P - ((v - 1) / 4) * (W - 2 * P);
  return <figure className={styles.figure}><svg viewBox={`0 0 ${W} ${W}`} role="img" aria-labelledby="stk-t"><title id="stk-t">Stakeholders placed by influence and interest. The list above gives each placement in words.</title>
    <line x1={W / 2} y1={P / 2} x2={W / 2} y2={W - P} stroke="#73858f" strokeDasharray="4 4" /><line x1={P} y1={W / 2} x2={W - P / 2} y2={W / 2} stroke="#73858f" strokeDasharray="4 4" />
    <text x={W - P} y={P - 6} textAnchor="end" fontSize="11" fill="#203547">Partner closely</text><text x={P} y={P - 6} fontSize="11" fill="#203547">Keep satisfied</text>
    <text x={W - P} y={W - 10} textAnchor="end" fontSize="11" fill="#203547">Keep informed and involved</text><text x={P} y={W - 10} fontSize="11" fill="#203547">Monitor</text>
    <text x={12} y={W / 2} fontSize="11" fill="#203547" transform={`rotate(-90 12 ${W / 2})`} textAnchor="middle">Influence →</text><text x={W / 2} y={W - 24} fontSize="11" fill="#203547" textAnchor="middle">Interest →</text>
    {s.map((x, i) => { const cx = X(x.interest!) + ((i % 3) - 1) * 9, cy = Y(x.influence!) + ((Math.floor(i / 3) % 3) - 1) * 9; return <g key={x.n}><circle cx={cx} cy={cy} r="10" fill={x.affected ? '#ffffff' : '#003865'} stroke="#003865" strokeWidth="2" /><text x={cx} y={cy + 4} fontSize="10" textAnchor="middle" fill={x.affected ? '#003865' : '#ffffff'}>{x.n}</text></g>; })}
  </svg><figcaption className={styles.note}>Numbers match the rows above. Open circles are groups directly affected by the decision.</figcaption></figure>;
}

function EquityChart({ rows, reference, threshold, measure }: { rows: Row[]; reference: string; threshold: string; measure: string }) {
  const [data] = attempt(() => equityRates(rows, reference, num(threshold || '6', 'the threshold', { min: 2, max: 100, integer: true }) ?? 6));
  const vis = (data ?? []).filter(d => d.rate !== null);
  if (!vis.length) return null;
  const W = 560, L = 170, R = 20, rowH = 30, H = vis.length * rowH + 40, X = (v: number) => L + v * (W - L - R);
  return <figure className={styles.figure}><svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby="eq-t"><title id="eq-t">{`${measure || 'Outcome rate'} by group, with 95% ranges. The list above gives each value.`}</title>
    {[0, 0.25, 0.5, 0.75, 1].map(t => <g key={t}><line x1={X(t)} y1={10} x2={X(t)} y2={H - 24} stroke="#dddddd" /><text x={X(t)} y={H - 8} fontSize="10" textAnchor="middle" fill="#203547">{pct(t, 0)}</text></g>)}
    {vis.map((d, i) => { const y = 18 + i * rowH; return <g key={d.group}><text x={L - 8} y={y + 9} fontSize="11" textAnchor="end" fill="#203547">{d.group.slice(0, 26)}{d.group === reference ? ' (ref.)' : ''}</text>
      <rect x={L} y={y} width={X(d.rate!) - L} height="14" fill={d.group === reference ? '#7aa3c7' : '#003865'} /><line x1={X(d.low!)} x2={X(d.high!)} y1={y + 7} y2={y + 7} stroke="#8b1c1c" strokeWidth="2" /><line x1={X(d.low!)} x2={X(d.low!)} y1={y + 2} y2={y + 12} stroke="#8b1c1c" strokeWidth="2" /><line x1={X(d.high!)} x2={X(d.high!)} y1={y + 2} y2={y + 12} stroke="#8b1c1c" strokeWidth="2" /></g>; })}
  </svg><figcaption className={styles.note}>Bars show the rate; red lines show the 95% range. Hidden groups are not drawn. A difference is a reason to look closer, not proof of a cause.</figcaption></figure>;
}

function CountyMap({ csv, measure, lowDark }: { csv: string; measure: string; lowDark: boolean }) {
  const [res] = attempt(() => readCountyCsv(csv));
  if (!res) return null;
  const vals = res.values.filter(v => v.value !== null).map(v => (lowDark ? -1 : 1) * v.value!);
  if (!vals.length) return <p className={styles.note}>Add county values to draw the map.</p>;
  const breaks = quantileBreaks(vals);
  const shades = breaks.map((_, i) => SHADES[breaks.length === 1 ? 2 : Math.round(i * (SHADES.length - 1) / (breaks.length - 1))]);
  const byFips = new Map(res.values.map(v => [v.fips, v.value]));
  const legend = breaks.map((b, i) => { const lo = i === 0 ? Math.min(...vals) : breaks[i - 1]; return [lowDark ? -b : lo, lowDark ? -lo : b]; });
  return <figure className={styles.figure}><svg viewBox={`0 0 ${counties.width} ${counties.height + 10}`} role="img" aria-labelledby="map-t"><title id="map-t">{`Minnesota counties shaded by ${measure || 'the selected measure'}. The table below lists every county’s value.`}</title>
    <defs><pattern id="nodata" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="#b0b0aa" strokeWidth="2" /></pattern></defs>
    {counties.counties.map(c => { const v = byFips.get(c.fips); return <path key={c.fips} d={c.d} fill={v === null || v === undefined ? 'url(#nodata)' : shades[classOf((lowDark ? -1 : 1) * v, breaks)]} stroke="#ffffff" strokeWidth="0.8"><title>{`${c.name} County: ${v ?? 'no value'}`}</title></path>; })}
  </svg>
    <figcaption><ul className={styles.legend}>{legend.map(([a, b], i) => <li key={i}><span style={{ background: shades[i] }} aria-hidden="true" />{i === 0 ? `${a} to ${b}` : lowDark ? `${a} to less than ${b}` : `More than ${a} to ${b}`}</li>)}<li><span className={styles.hatch} aria-hidden="true" />No value</li></ul>
      <p className={styles.note}>Up to five groups based on the values entered; ties may leave some groups empty. Colors are relative to this dataset, so separate maps may not be directly comparable. Source of county shapes: {counties.source}.</p></figcaption>
    <details><summary>All county values (table)</summary><div className={styles.scroll} tabIndex={0} role="region" aria-label="County values"><table><caption>{measure || 'County values'}</caption><thead><tr><th scope="col">County</th><th scope="col">Value</th></tr></thead><tbody>{res.values.map(v => <tr key={v.fips}><th scope="row">{v.name}</th><td>{v.value ?? 'No value'}</td></tr>)}</tbody></table></div></details>
  </figure>;
}

function LogicTable({ get }: { get: (k: string) => string }) {
  const cols: Array<[string, string]> = [['inputs', 'Inputs'], ['activities', 'Activities'], ['outputs', 'Outputs'], ['short', 'Short-term'], ['medium', 'Medium-term'], ['long', 'Long-term'], ['impact', 'Impact']];
  const items = cols.map(([k]) => get(k).split(/\r?\n/).map(s => s.trim()).filter(Boolean));
  if (!items.some(x => x.length)) return null;
  return <div className={styles.scroll} tabIndex={0} role="region" aria-label="Logic model"><table className={styles.logic}><caption>Logic model, read left to right</caption><thead><tr>{cols.map(([, l]) => <th scope="col" key={l}>{l}</th>)}</tr></thead><tbody><tr>{items.map((x, i) => <td key={i}><ul>{x.map((s, j) => <li key={j}>{s}</li>)}</ul></td>)}</tr></tbody></table></div>;
}

function KpiTable({ rows }: { rows: Row[] }) {
  const r = rows.filter(x => x.kpi);
  if (!r.length) return null;
  return <div className={styles.scroll} tabIndex={0} role="region" aria-label="Performance dashboard"><table><caption>Performance dashboard</caption><thead><tr><th scope="col">Measure</th><th scope="col">Baseline</th><th scope="col">Target</th><th scope="col">Current</th><th scope="col">Status</th></tr></thead>
    <tbody>{r.map((x, i) => { const [s] = attempt(() => kpiStatus(x.baseline, x.target, x.current)); return <tr key={i}><th scope="row">{x.kpi}</th><td>{x.baseline}</td><td>{x.target}</td><td>{x.current}</td><td><span className={s?.status === 'Target met' ? styles.sOnTrack : s?.status === 'Progress toward target' ? styles.sWatch : s?.status === 'Moving away from target' ? styles.sOffTrack : styles.sAddvalues}>{s ? s.status : 'Check values'}</span>{s?.progress != null && <> · {pct(s.progress, 0)} of the way</>}</td></tr>; })}</tbody></table></div>;
}

export default AnalysisToolkit;
