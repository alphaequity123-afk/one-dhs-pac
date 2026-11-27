'use client';
import { useEffect, useId, useMemo, useRef, useState, type RefObject } from 'react';
import Link from 'next/link';
import { CONTEXT, FINDER, FUNNEL_STAGES, HCBS_TOOLS, ROLES, SAMPLES, SHORT, askHref, type HcbsTool } from '@/lib/hcbs-tools/content';
import { AUDIENCES, MATERIAL, OPTION_CRITERIA, REVIEW_CRITERIA, SOURCE_SCOPES, TASK_MODES, brief, clarity, compareOptions, deck, funnel, review, sourceProtocol } from '@/lib/hcbs-tools/engine';
import { emptyHcbs, importHcbs, type HcbsWorkspace } from '@/lib/hcbs-tools/workspace';
import styles from './analysis-toolkit.module.css';

type Section = 'start' | 'tools' | 'workbench' | 'packet';
const SECTIONS: [Section, string][] = [['start', 'Start here'], ['tools', 'The six tools'], ['workbench', 'Brief and clarity workbench'], ['packet', 'Working packet']];
type Row = Record<string, string>;

function download(name: string, text: string, type: string) { const u = URL.createObjectURL(new Blob([text], { type })); const a = document.createElement('a'); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000); }
const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const asDoc = (title: string, text: string) => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title></head><body><pre style="font-family:Calibri,Arial,sans-serif;white-space:pre-wrap">${escapeHtml(text)}</pre></body></html>`;
const percent = (n: number | null) => n === null ? '—' : `${(100 * n).toFixed(1)}%`;

/** The notes for one tool, as plain text. */
export function toolNote(tool: HcbsTool, ws: HcbsWorkspace) {
  const v = (k: string) => ws.values[`${tool.id}.${k}`]?.trim() ?? '';
  const lines = [`${tool.number}: ${tool.title}`, ''];
  for (const r of tool.ratings) if (v(`r.${r.id}`)) lines.push(`${r.label}: ${v(`r.${r.id}`)}`);
  for (const f of tool.fields) if (v(f.id)) lines.push('', f.label, v(f.id));
  if (tool.id === 'funnel') {
    const stages = FUNNEL_STAGES.map((s, i) => v(`stage${i}`) || s);
    const result = funnel(ws.rows.funnel ?? [], stages, v('reference'));
    if (result.groups.length) {
      lines.push('', `Service pathway (share of each group's starting count; ratio compared with ${result.reference})`);
      for (const g of result.groups) lines.push(`- ${g.group}: ${g.cells.map((c, i) => `${result.stages[i]} ${c.suppressed ? 'hidden (fewer than 11)' : `${c.count ?? '—'} (${percent(c.share)}${i && c.ratio !== null ? `, ratio ${c.ratio.toFixed(2)}` : ''})`}`).join('; ')}${g.flag ? ' — below 0.8 of the reference at one or more stages' : ''}`);
      for (const p of result.problems) lines.push(`- Check: ${p}`);
    }
  }
  if (tool.id === 'options') {
    const result = compareOptions(ws.rows.options ?? [], Object.fromEntries(OPTION_CRITERIA.map(([id]) => [id, v(`w.${id}`)])));
    if (result.ranked.length) {
      lines.push('', 'Weighted option comparison (1 to 5)');
      for (const r of result.ranked) lines.push(`- ${r.option}: ${r.score!.toFixed(2)}`);
      lines.push(...(result.sensitive.length ? result.sensitive.map(s => `- Sensitivity: ${s}`) : ['- The leading option holds when any single weight is doubled or removed.']));
    }
  }
  return lines.length > 2 ? lines.join('\n') : '';
}

export function packetText(ws: HcbsWorkspace) {
  const parts = HCBS_TOOLS.map(t => toolNote(t, ws)).filter(Boolean);
  const v = (k: string) => ws.values[k]?.trim() ?? '';
  if (v('wb.text') || v('wb.recommendation')) parts.push(brief({ task: v('wb.task') || 'brief', audience: v('wb.audience') || 'executive', constraints: v('wb.constraints'), text: v('wb.text'), recommendation: v('wb.recommendation') }));
  if (REVIEW_CRITERIA.some(([id]) => v(`sc.${id}`))) { const r = review(Object.fromEntries(REVIEW_CRITERIA.map(([id]) => [id, v(`sc.${id}`)]))); parts.push([`Technology and vendor review: ${v('sc.name') || '[unnamed tool or workflow]'}`, `Score: ${r.total} of 16`, r.decision, ...r.lines].join('\n')); }
  return parts.length ? ['HCBS policy and program working packet', `Prepared ${new Date().toLocaleDateString('en-US')}`, '', parts.join('\n\n----\n\n')].join('\n') : '';
}

export function HcbsTools({ initialTool, initialSection }: { initialTool?: string; initialSection?: string }) {
  const start = HCBS_TOOLS.find(t => t.id === initialTool);
  const [section, setSection] = useState<Section>(start ? 'tools' : SECTIONS.some(s => s[0] === initialSection) ? initialSection as Section : 'start');
  const [toolId, setToolId] = useState(start?.id ?? HCBS_TOOLS[0].id);
  const [ws, setWs] = useState<HcbsWorkspace>(emptyHcbs);
  const [status, setStatus] = useState(''), [error, setError] = useState('');
  const heading = useRef<HTMLHeadingElement>(null), moved = useRef(false), fileId = useId();
  useEffect(() => { if (moved.current) { heading.current?.focus(); moved.current = false; } }, [section, toolId]);
  useEffect(() => { if (!Object.keys(ws.values).length && !Object.keys(ws.rows).length) return; const warn = (e: BeforeUnloadEvent) => e.preventDefault(); window.addEventListener('beforeunload', warn); return () => window.removeEventListener('beforeunload', warn); }, [ws]);
  const go = (s: Section, id?: string) => { moved.current = true; setSection(s); if (id) setToolId(id); setStatus(''); setError(''); };
  const set = (k: string, value: string) => setWs(w => ({ ...w, values: { ...w.values, [k]: value } }));
  const setRows = (k: string, rows: Row[]) => setWs(w => ({ ...w, rows: { ...w.rows, [k]: rows } }));
  const say = (s: string) => { setError(''); setStatus(s); };
  const role = ROLES.find(r => r.id === (ws.values.role || 'all')) ?? ROLES[0];
  const tool = HCBS_TOOLS.find(t => t.id === toolId) ?? HCBS_TOOLS[0];

  return <div className={styles.kit}>
    <header>
      <p className={styles.note}>One DSD Workplace · Project questions and practice</p>
      <h1>HCBS policy and program analysis tools</h1>
      <p>Six tools for the decisions HCBS colleagues carry every week, plus a workbench that turns a statute, draft or set of notes into a structured brief, a clarity check and a slide outline. They work alongside the Equity Analysis Toolkit and CLAS planning. Participation is voluntary, with no required sequence, score or submission.</p>
      <p className={styles.note}>Your notes stay in this open tab until you download them. Leave out names, PMI numbers and any case, health or personnel details.</p>
      <div className={styles.field}><label htmlFor="role-lens">Perspective</label>
        <select id="role-lens" value={role.id} onChange={e => set('role', e.target.value)}>{ROLES.map(r => <option key={r.id} value={r.id}>{r.label}</option>)}</select></div>
      <p className={styles.callout}>{role.guidance}</p>
    </header>
    <nav aria-label="Sections" className={styles.nav}>{SECTIONS.map(([id, name]) => <button key={id} aria-pressed={section === id} onClick={() => go(id)}>{name}</button>)}</nav>
    <div aria-live="polite" className={styles.status}>{status}{error && <span className={styles.error}>{error}</span>}</div>

    {section === 'start' && <StartView headingRef={heading} open={id => go('tools', id)} />}
    {section === 'tools' && <section aria-labelledby="tools-h">
      <h2 id="tools-h" ref={heading} tabIndex={-1}>The six tools</h2>
      <nav aria-label="Choose a tool" className={styles.nav}>{HCBS_TOOLS.map((t, i) => <button key={t.id} aria-pressed={t.id === tool.id} onClick={() => { moved.current = true; setToolId(t.id); }}>{`${i + 1}. ${SHORT[t.id]}`}</button>)}</nav>
      <ToolView tool={tool} ws={ws} set={set} setRows={setRows} say={say} />
    </section>}
    {section === 'workbench' && <Workbench headingRef={heading} ws={ws} set={set} say={say} fail={setError} />}
    {section === 'packet' && <PacketView headingRef={heading} ws={ws} say={say} />}

    <section className={styles.panel} aria-labelledby="ws-h">
      <h2 id="ws-h">Save or reopen your work</h2>
      <div className={styles.actions}>
        <button onClick={() => { download('hcbs-tools-workspace.json', JSON.stringify(ws, null, 2), 'application/json'); say('Workspace downloaded.'); }}>Download workspace (JSON)</button>
        <label className={styles.filebtn} htmlFor={fileId}>Open a saved workspace</label>
        <input id={fileId} className={styles.sr} type="file" accept="application/json,.json" onChange={async e => { const f = e.target.files?.[0]; if (!f) return; try { setWs(importHcbs(await f.text())); say('Saved workspace opened.'); } catch (err) { setError(err instanceof Error ? err.message : 'That file could not be opened.'); } e.target.value = ''; }} />
      </div>
    </section>
  </div>;
}

function StartView({ headingRef, open }: { headingRef: RefObject<HTMLHeadingElement | null>; open: (id: string) => void }) {
  const [lens, setLens] = useState('all'), [pick, setPick] = useState('');
  const finder = FINDER.find(f => f.id === pick);
  return <section aria-labelledby="start-h">
    <h2 id="start-h" ref={headingRef} tabIndex={-1}>Why these tools, and why now</h2>
    <p>{CONTEXT.intro}</p><p>{CONTEXT.posture}</p>
    <ul className={styles.grid}>{CONTEXT.facts.map(f => <li className={styles.card} key={f.figure}><strong>{f.figure}</strong><p>{f.text}</p></li>)}</ul>
    <details><summary>What the HCBS Services and Standards unit stewards</summary>
      <ul>{CONTEXT.functions.map(([name, text]) => <li key={name}><strong>{name}:</strong> {text}</li>)}</ul>
      <div className={styles.scroll}><table><caption>Subject-matter leads</caption><thead><tr><th scope="col">Program or system area</th><th scope="col">Lead</th></tr></thead>
        <tbody>{CONTEXT.anchors.map(([area, lead]) => <tr key={area}><td>{area}</td><td>{lead}</td></tr>)}</tbody></table></div>
      <p>{CONTEXT.ownership}</p>
    </details>

    <h3>Start from the question on your desk</h3>
    <fieldset className={styles.fieldset}><legend>What are you working on?</legend>
      {FINDER.map(f => <label key={f.id} className={styles.checkrow}><input type="radio" name="finder" checked={pick === f.id} onChange={() => setPick(f.id)} /> <span><strong>{f.label}.</strong> {f.situation}</span></label>)}
    </fieldset>
    {finder && <div className={styles.output} aria-live="polite"><h4>{finder.title.replace(/^Recommended:\s*/, '')}</h4><p>{finder.aim}</p><p>{finder.why}</p><p><strong>Pair it with:</strong> {finder.pairing}</p><button onClick={() => open(finder.toolKey)}>Open this tool</button></div>}

    <h3>Six insights from the division's documents</h3>
    <div className={styles.field}><label htmlFor="lens">Show</label><select id="lens" value={lens} onChange={e => setLens(e.target.value)}>{CONTEXT.lenses.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></div>
    {CONTEXT.insights.filter(i => lens === 'all' || i.lens === lens).map(i => <article key={i.id} className={styles.card}>
      <p className={styles.tag}>{i.sources}</p><h4>{i.id}. {i.title}</h4><p>{i.body}</p><p><strong>What it means for the work:</strong> {i.takeaway}</p>
      <button onClick={() => open(i.tool)}>Open {SHORT[i.tool]}</button></article>)}

    <h3>January to September 2027 watch list</h3>
    <p className={styles.note}>Check each date and threshold against the enacted text before citing it.</p>
    <div className={styles.scroll}><table><caption>HCBS policy and program changes in 2027</caption>
      <thead><tr><th scope="col">Change and authority</th><th scope="col">Key parameters and timing</th><th scope="col">Main tension</th><th scope="col">Tool</th></tr></thead>
      <tbody>{CONTEXT.watch.map(w => <tr key={w.initiative}><th scope="row">{w.initiative}<br /><span className={styles.note}>{w.authority}</span></th><td>{w.parameters}</td><td>{w.tension}</td><td><button onClick={() => open(w.tool)}>{SHORT[w.tool]}</button></td></tr>)}</tbody></table></div>

    <h3>How these tools fit with what you already use</h3>
    <div className={styles.scroll}><table><caption>One DSD tools and standards</caption>
      <thead><tr><th scope="col">Tool or standard</th><th scope="col">The question it answers</th><th scope="col">When to use it</th></tr></thead>
      <tbody>{CONTEXT.crosswalk.map(([name, href, q, when]) => <tr key={name}><th scope="row"><Link href={href}>{name}</Link></th><td>{q}</td><td>{when}</td></tr>)}
        {HCBS_TOOLS.map(t => <tr key={t.id}><th scope="row"><button onClick={() => open(t.id)}>{t.title}</button></th><td>{t.subtitle}</td><td>{t.frameworkBadge}</td></tr>)}</tbody></table></div>

    <h3>Where the tools connect across One DSD</h3>
    <ul>{CONTEXT.alignment.map(([name, href, text]) => <li key={href}><Link href={href}>{name}</Link>: {text}</li>)}</ul>
  </section>;
}

function ToolView({ tool, ws, set, setRows, say }: { tool: HcbsTool; ws: HcbsWorkspace; set: (k: string, v: string) => void; setRows: (k: string, r: Row[]) => void; say: (s: string) => void }) {
  const k = (id: string) => `${tool.id}.${id}`;
  const v = (id: string) => ws.values[k(id)] ?? '';
  const loadSample = () => {
    for (const r of tool.ratings) set(k(`r.${r.id}`), tool.sample.ratings[r.id] ?? '');
    for (const f of tool.fields) set(k(f.id), String(tool.sample[f.id] ?? ''));
    say('The HCBS example is loaded. Replace it with your own question when you are ready.');
  };
  const note = toolNote(tool, ws);
  return <article aria-labelledby={`${tool.id}-h`} className={styles.tool}>
    <p className={styles.tag}>{tool.number} · {tool.frameworkBadge}</p>
    <h3 id={`${tool.id}-h`}>{tool.title}</h3>
    <p>{tool.subtitle}</p>
    <details><summary>{tool.scenarioTitle}</summary><p>{tool.scenarioText}</p><button onClick={loadSample}>Load this example into the worksheet</button></details>
    <h4>Work through it</h4><ol>{tool.steps.map(s => <li key={s}>{s}</li>)}</ol>

    <fieldset className={styles.fieldset}><legend>{tool.ratingsLabel}</legend>
      {tool.ratings.map(r => <div className={styles.field} key={r.id}><label htmlFor={`${tool.id}-${r.id}`}>{r.label}</label>
        <select id={`${tool.id}-${r.id}`} value={v(`r.${r.id}`)} onChange={e => set(k(`r.${r.id}`), e.target.value)}><option value="">Choose</option>{r.options.map(o => <option key={o}>{o}</option>)}</select></div>)}
    </fieldset>
    {tool.fields.map(f => <div className={styles.field} key={f.id}><label htmlFor={`${tool.id}-${f.id}`}>{f.label}</label><p className={styles.note} id={`${tool.id}-${f.id}-hint`}>{f.hint}</p>
      <textarea id={`${tool.id}-${f.id}`} aria-describedby={`${tool.id}-${f.id}-hint`} rows={4} value={v(f.id)} onChange={e => set(k(f.id), e.target.value)} /></div>)}

    {tool.id === 'options' && <OptionsMatrix ws={ws} set={set} setRows={setRows} />}
    {tool.id === 'funnel' && <FunnelBuilder ws={ws} set={set} setRows={setRows} />}

    <p className={styles.callout}><strong>With the Equity Analysis Toolkit and CLAS:</strong> {tool.equityClasBridge}</p>
    <details><summary>Questions to reflect on</summary><ul>{tool.reflections.map(r => <li key={r}>{r}</li>)}</ul></details>
    <details><summary>Keep the scope clear</summary><ul>{tool.scopeClarity.map(r => <li key={r}>{r}</li>)}</ul></details>
    <details><summary>Continue in Ask</summary><p>Each link opens an editable draft in Ask. Review it before you send it.</p><ul>{tool.askDrafts.map(a => <li key={a.label}><Link href={askHref(a.draft)}>{a.label}</Link></li>)}</ul></details>
    <details><summary>Sources</summary><ul>{tool.sources.map(s => <li key={s.url}><a href={s.url} rel="noreferrer">{s.title}</a>: {s.note}</li>)}</ul></details>

    <h4>Your note</h4>
    {note ? <pre className={styles.output}>{note}</pre> : <p className={styles.note}>Your ratings and answers will appear here as a note you can copy or download.</p>}
    <div className={styles.actions}>
      <button disabled={!note} onClick={async () => { try { await navigator.clipboard.writeText(note); say('Note copied.'); } catch { say('Copying is not available in this browser. Use the download instead.'); } }}>Copy note</button>
      <button disabled={!note} onClick={() => { download(`${tool.id}-note.md`, note, 'text/markdown'); say('Note downloaded.'); }}>Download note</button>
    </div>
  </article>;
}

function OptionsMatrix({ ws, set, setRows }: { ws: HcbsWorkspace; set: (k: string, v: string) => void; setRows: (k: string, r: Row[]) => void }) {
  const rows = ws.rows.options?.length ? ws.rows.options : [{ option: 'Option A: current practice' }, { option: 'Option B' }, { option: 'Option C' }];
  const weights = Object.fromEntries(OPTION_CRITERIA.map(([id]) => [id, ws.values[`options.w.${id}`] ?? '1']));
  const result = useMemo(() => compareOptions(rows, weights), [rows, weights]);
  const update = (i: number, key: string, value: string) => setRows('options', rows.map((r, j) => j === i ? { ...r, [key]: value } : r));
  return <section className={styles.panel} aria-labelledby="opt-h">
    <h4 id="opt-h">Compare the options side by side</h4>
    <p className={styles.note}>Rate each option from 1 (poor) to 5 (strong) on each lens. Weights say how much each lens counts; 1 is equal weight.</p>
    <div className={styles.scroll}><table><caption>Option ratings</caption>
      <thead><tr><th scope="col">Option</th>{OPTION_CRITERIA.map(([id, name]) => <th scope="col" key={id}>{name}</th>)}<th scope="col"><span className={styles.sr}>Remove</span></th></tr></thead>
      <tbody>
        <tr><th scope="row">Weight</th>{OPTION_CRITERIA.map(([id, name]) => <td key={id}><input aria-label={`Weight for ${name}`} inputMode="decimal" value={weights[id]} onChange={e => set(`options.w.${id}`, e.target.value)} size={3} /></td>)}<td /></tr>
        {rows.map((r, i) => <tr key={i}><td><input aria-label={`Option ${i + 1} name`} value={r.option ?? ''} onChange={e => update(i, 'option', e.target.value)} /></td>
          {OPTION_CRITERIA.map(([id, name]) => <td key={id}><select aria-label={`${r.option || `Option ${i + 1}`}: ${name}`} value={r[id] ?? ''} onChange={e => update(i, id, e.target.value)}><option value="">—</option>{['1', '2', '3', '4', '5'].map(n => <option key={n}>{n}</option>)}</select></td>)}
          <td><button onClick={() => setRows('options', rows.filter((_, j) => j !== i))} aria-label={`Remove ${r.option || `option ${i + 1}`}`}>Remove</button></td></tr>)}
      </tbody></table></div>
    <button onClick={() => setRows('options', [...rows, { option: `Option ${String.fromCharCode(65 + rows.length)}` }])} disabled={rows.length >= 8}>Add an option</button>
    {result.ranked.length > 0 && <div className={styles.output} aria-live="polite">
      <p><strong>Weighted result:</strong> {result.ranked.map(r => `${r.option} ${r.score!.toFixed(2)}`).join(' · ')}</p>
      {result.close && <p>The top two options are within 0.25 of each other. Treat this as a tie and let the open questions decide.</p>}
      {result.sensitive.length ? <ul>{result.sensitive.map(s => <li key={s}>{s}</li>)}</ul> : <p>The leading option holds when any single weight is doubled or removed.</p>}
      {result.incomplete.length > 0 && <p className={styles.note}>Not every lens is rated for: {result.incomplete.join(', ')}. Unrated lenses are left out of that option's score.</p>}
      <p className={styles.note}>The ratings organize judgment; they do not make the decision. Record the reasons in the proposed path above.</p>
    </div>}
  </section>;
}

function FunnelBuilder({ ws, set, setRows }: { ws: HcbsWorkspace; set: (k: string, v: string) => void; setRows: (k: string, r: Row[]) => void }) {
  const stages = FUNNEL_STAGES.map((s, i) => ws.values[`funnel.stage${i}`] ?? s);
  const rows = ws.rows.funnel?.length ? ws.rows.funnel : [{ group: 'All participants' }, { group: '' }];
  const reference = ws.values['funnel.reference'] ?? '';
  const result = useMemo(() => funnel(rows, stages, reference), [rows, stages, reference]);
  const update = (i: number, key: string, value: string) => setRows('funnel', rows.map((r, j) => j === i ? { ...r, [key]: value } : r));
  const example = () => {
    setRows('funnel', [
      { group: 'White', s0: '4200', s1: '2310', s2: '1680', s3: '1340', s4: '820' },
      { group: 'Black', s0: '1400', s1: '640', s2: '390', s3: '270', s4: '120' },
      { group: 'American Indian', s0: '310', s1: '150', s2: '96', s3: '61', s4: '24' },
      { group: 'Asian/Pacific Islander', s0: '520', s1: '260', s2: '170', s3: '120', s4: '58' },
      { group: 'Hispanic or Latino', s0: '480', s1: '240', s2: '150', s3: '104', s4: '9' },
    ]);
    set('funnel.reference', 'White');
  };
  return <section className={styles.panel} aria-labelledby="fun-h">
    <h4 id="fun-h">Build the service pathway</h4>
    <p className={styles.note}>Enter aggregate counts only. Each stage should count people from the stage before it. Counts under 11 are hidden in the results.</p>
    <fieldset className={styles.fieldset}><legend>Stage names</legend>{stages.map((s, i) => <div className={styles.field} key={i}><label htmlFor={`stage-${i}`}>Stage {i + 1}</label><input id={`stage-${i}`} value={s} onChange={e => set(`funnel.stage${i}`, e.target.value)} /></div>)}</fieldset>
    <div className={styles.scroll}><table><caption>Counts by group</caption>
      <thead><tr><th scope="col">Group</th>{stages.map((s, i) => <th scope="col" key={i}>{s}</th>)}<th scope="col"><span className={styles.sr}>Remove</span></th></tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}><td><input aria-label={`Group ${i + 1}`} value={r.group ?? ''} onChange={e => update(i, 'group', e.target.value)} /></td>
        {stages.map((s, j) => <td key={j}><input aria-label={`${r.group || `Group ${i + 1}`}: ${s}`} inputMode="numeric" size={7} value={r[`s${j}`] ?? ''} onChange={e => update(i, `s${j}`, e.target.value)} /></td>)}
        <td><button onClick={() => setRows('funnel', rows.filter((_, j) => j !== i))} aria-label={`Remove ${r.group || `group ${i + 1}`}`}>Remove</button></td></tr>)}</tbody></table></div>
    <div className={styles.actions}>
      <button onClick={() => setRows('funnel', [...rows, { group: '' }])} disabled={rows.length >= 30}>Add a group</button>
      <button onClick={example}>Load illustrative counts</button>
    </div>
    <div className={styles.field}><label htmlFor="funnel-ref">Compare each group with</label>
      <select id="funnel-ref" value={result.reference} onChange={e => set('funnel.reference', e.target.value)}>{result.groups.map(g => <option key={g.group}>{g.group}</option>)}</select></div>
    {result.groups.length > 0 && <div className={styles.scroll} aria-live="polite"><table><caption>Share of each group's starting count reaching each stage, with the ratio to {result.reference || 'the reference group'}</caption>
      <thead><tr><th scope="col">Group</th>{result.stages.map((s, i) => <th scope="col" key={i}>{s}</th>)}</tr></thead>
      <tbody>{result.groups.map(g => <tr key={g.group}><th scope="row">{g.group}{g.flag ? ' (below 0.8)' : ''}</th>
        {g.cells.map((c, i) => <td key={i}>{c.suppressed ? 'Hidden: fewer than 11' : c.count === null ? '—' : <>{c.count.toLocaleString('en-US')}<br />{percent(c.share)}{c.low !== null && i > 0 ? <span className={styles.note}> (95% range {percent(c.low)}–{percent(c.high)})</span> : null}{i > 0 && c.step !== null ? <><br />Step rate {percent(c.step)}</> : null}{i > 0 && c.ratio !== null ? <><br />Ratio {c.ratio.toFixed(2)}</> : null}</>}</td>)}</tr>)}</tbody></table></div>}
    {result.problems.length > 0 && <ul className={styles.error}>{result.problems.map(p => <li key={p}>{p}</li>)}</ul>}
    <p className={styles.note}>A ratio below 0.8 means a group reaches that stage at less than four-fifths of the reference group's rate. It is a signal to look closer, not a finding of cause. Pair it with what people and staff tell you.</p>
  </section>;
}

function Workbench({ headingRef, ws, set, say, fail }: { headingRef: RefObject<HTMLHeadingElement | null>; ws: HcbsWorkspace; set: (k: string, v: string) => void; say: (s: string) => void; fail: (s: string) => void }) {
  const v = (k: string) => ws.values[`wb.${k}`] ?? '';
  const material = v('material') || 'public', task = v('task') || 'brief', audience = v('audience') || 'executive';
  const [ran, setRan] = useState(false);
  const fileId = useId();
  const input = { task, audience, constraints: v('constraints'), text: v('text'), recommendation: v('recommendation') };
  const check = useMemo(() => clarity(input.text, audience), [input.text, audience]);
  const briefText = ran ? brief(input) : '', deckText = ran ? deck(input) : '';
  const protocol = sourceProtocol(v('topic'), v('scope') || 'mn');
  const sc = review(Object.fromEntries(REVIEW_CRITERIA.map(([id]) => [id, ws.values[`sc.${id}`] ?? ''])));
  const loadSample = (key: 'statute' | 'jargon') => { const s = SAMPLES[key]; set('wb.audience', s.audience); set('wb.constraints', s.constraints); set('wb.text', s.text); set('wb.recommendation', s.human); setRan(false); say('Sample loaded.'); };
  const copy = async (text: string) => { try { await navigator.clipboard.writeText(text); say('Copied.'); } catch { say('Copying is not available in this browser. Use the download instead.'); } };
  return <section aria-labelledby="wb-h">
    <h2 id="wb-h" ref={headingRef} tabIndex={-1}>Brief and clarity workbench</h2>
    <p>Turn a statute, rule, draft notice or set of notes into a plain-language check, a structured brief that separates evidence, context and gaps, and a six-slide outline. The recommendation is always yours: the workbench leaves that section for you to write.</p>

    <fieldset className={styles.fieldset}><legend>1. What kind of material is this?</legend>
      {MATERIAL.map(([id, name]) => <label key={id} className={styles.checkrow}><input type="radio" name="material" checked={material === id} onChange={() => set('wb.material', id)} /> {name}</label>)}
    </fieldset>
    {material === 'protected' ? <p className={styles.callout} role="alert">Private client, case, health and personnel information does not belong on this page. Remove the details, describe the pattern in general terms, or work in the agency system where that information is already kept.</p> : <>
      <h3>2. Add the text and the context</h3>
      <div className={styles.actions}>
        <button onClick={() => loadSample('statute')}>Load the 2027 service-limit sample</button>
        <button onClick={() => loadSample('jargon')}>Load the dense notice sample</button>
        <label className={styles.filebtn} htmlFor={fileId}>Attach a text file (.txt, .md, .csv)</label>
        <input id={fileId} className={styles.sr} type="file" accept=".txt,.md,.csv,text/plain,text/markdown,text/csv" onChange={async e => { const f = e.target.files?.[0]; if (!f) return; if (f.size > 500_000) { fail('That file is larger than 500 KB. Paste the relevant section instead.'); } else { set('wb.text', (await f.text()).slice(0, 20000)); setRan(false); say(`${f.name} added.`); } e.target.value = ''; }} />
        <button onClick={() => { for (const key of ['text', 'constraints', 'recommendation']) set(`wb.${key}`, ''); setRan(false); say('Workbench cleared.'); }}>Clear</button>
      </div>
      <div className={styles.field}><label htmlFor="wb-task">Task</label><select id="wb-task" value={task} onChange={e => set('wb.task', e.target.value)}>{TASK_MODES.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></div>
      <div className={styles.field}><label htmlFor="wb-aud">Audience</label><select id="wb-aud" value={audience} onChange={e => set('wb.audience', e.target.value)}>{AUDIENCES.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></div>
      <div className={styles.field}><label htmlFor="wb-con">Timeline, options and constraints</label><textarea id="wb-con" rows={2} value={v('constraints')} onChange={e => set('wb.constraints', e.target.value)} /></div>
      <div className={styles.field}><label htmlFor="wb-text">Statute, report, draft or notes</label><textarea id="wb-text" rows={10} value={v('text')} onChange={e => { set('wb.text', e.target.value); }} /></div>
      <h3>3. Your recommendation</h3>
      <div className={styles.field}><label htmlFor="wb-rec">The option you recommend, why it is workable, and who owns it</label><p className={styles.note} id="wb-rec-hint">This is the part of the brief that stays yours. If you leave it blank, the brief marks it for you to complete.</p>
        <textarea id="wb-rec" aria-describedby="wb-rec-hint" rows={4} value={v('recommendation')} onChange={e => set('wb.recommendation', e.target.value)} /></div>
      <button onClick={() => { setRan(true); say('Brief and slide outline prepared below.'); }} disabled={!v('text').trim()}>Prepare the brief and outline</button>

      <h3>4. Clarity check</h3>
      {check.words ? <>
        <dl className={styles.grid}>
          <div className={styles.card}><dt>Words</dt><dd>{check.words}</dd></div>
          <div className={styles.card}><dt>Estimated reading grade</dt><dd>{check.grade ?? '—'}</dd></div>
          <div className={styles.card}><dt>Passive phrases that hide who acts</dt><dd>{check.passive.length}</dd></div>
          <div className={styles.card}><dt>Wording to check</dt><dd>{check.flags.length}</dd></div>
        </dl>
        <ul>
          <li>{check.sentences} sentence{check.sentences === 1 ? '' : 's'}, averaging {Math.round(check.words / Math.max(1, check.sentences))} words.</li>
          {check.passive.length ? <li>Passive phrases such as &ldquo;{check.passive.slice(0, 3).join('”, “')}&rdquo;. Name who takes the action: DHS, the lead agency, the provider or the person.</li> : <li>No passive phrases that hide who acts were found.</li>}
          {check.flags.map(f => <li key={f}>{f}</li>)}
        </ul>
        <p className={styles.note}>The reading grade is an estimate and is rough for short passages. Read the result aloud before deciding.</p>
      </> : <p className={styles.note}>Add text above to see the check.</p>}

      {ran && <>
        <h3>5. Structured brief</h3>
        <pre className={styles.output}>{briefText}</pre>
        <div className={styles.actions}>
          <button onClick={() => copy(briefText)}>Copy brief</button>
          <button onClick={() => { download('policy-brief.doc', asDoc('Policy brief', briefText), 'application/msword'); say('Brief downloaded for Word.'); }}>Download brief (Word)</button>
          <Link href={askHref(`Help me review this brief for a ${AUDIENCES.find(a => a[0] === audience)?.[1] ?? ''} audience. Keep evidence, context and gaps separate, check plain language, and flag hidden burdens across disability, language, race and geography. Leave the recommendation to me.\n\n${briefText}`)}>Review it in Ask</Link>
        </div>
        <h3>6. Six-slide outline</h3>
        <pre className={styles.output}>{deckText}</pre>
        <div className={styles.actions}>
          <button onClick={() => copy(deckText)}>Copy outline</button>
          <button onClick={() => { download('briefing-outline.md', deckText, 'text/markdown'); say('Outline downloaded.'); }}>Download outline (Markdown)</button>
        </div>
      </>}
    </>}

    <section className={styles.panel} aria-labelledby="src-h">
      <h3 id="src-h">Source check</h3>
      <p>Build a search limited to primary sources, with the checks to apply to what it finds.</p>
      <div className={styles.field}><label htmlFor="src-topic">Policy, waiver or regulatory question</label><input id="src-topic" value={v('topic')} onChange={e => set('wb.topic', e.target.value)} /></div>
      <div className={styles.field}><label htmlFor="src-scope">Sources</label><select id="src-scope" value={v('scope') || 'mn'} onChange={e => set('wb.scope', e.target.value)}>{SOURCE_SCOPES.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></div>
      <pre className={styles.output}>{protocol}</pre>
      <div className={styles.actions}><button onClick={() => copy(protocol)}>Copy</button>
        <Link href={askHref(`Using primary sources where available, help me sort what is verified and what is unknown about: ${v('topic') || 'HCBS disability waiver policy'}. Separate statutory and agency requirements, evaluation findings and open questions.`)}>Ask with sources</Link></div>
    </section>

    <section className={styles.panel} aria-labelledby="sc-h">
      <h3 id="sc-h">Technology and vendor review</h3>
      <p>Before a new tool, contractor workflow (such as meeting transcription in a solicitation) or shared workspace is used for agency work, rate it on eight criteria.</p>
      <div className={styles.field}><label htmlFor="sc-name">Tool or workflow under review</label><input id="sc-name" value={ws.values['sc.name'] ?? ''} onChange={e => set('sc.name', e.target.value)} /></div>
      {REVIEW_CRITERIA.map(([id, name, choices]) => <div className={styles.field} key={id}><label htmlFor={`sc-${id}`}>{name}</label>
        <select id={`sc-${id}`} value={ws.values[`sc.${id}`] ?? ''} onChange={e => set(`sc.${id}`, e.target.value)}><option value="">Choose</option>{choices.map(c => <option key={c}>{c}</option>)}</select></div>)}
      <p className={styles.output} aria-live="polite"><strong>{sc.total} of 16.</strong> {sc.decision}</p>
    </section>
  </section>;
}

function PacketView({ headingRef, ws, say }: { headingRef: RefObject<HTMLHeadingElement | null>; ws: HcbsWorkspace; say: (s: string) => void }) {
  const text = packetText(ws);
  return <section aria-labelledby="packet-h">
    <h2 id="packet-h" ref={headingRef} tabIndex={-1}>Working packet</h2>
    <p>Everything you entered in this tab, gathered into one packet for a team conversation.</p>
    {text ? <pre className={styles.output}>{text}</pre> : <p className={styles.note}>Nothing entered yet. Open a tool, or load an HCBS example, to start a note.</p>}
    <div className={styles.actions}>
      <button disabled={!text} onClick={async () => { try { await navigator.clipboard.writeText(text); say('Packet copied.'); } catch { say('Copying is not available in this browser. Use a download instead.'); } }}>Copy packet</button>
      <button disabled={!text} onClick={() => { download('hcbs-working-packet.doc', asDoc('HCBS working packet', text), 'application/msword'); say('Packet downloaded for Word.'); }}>Download (Word)</button>
      <button disabled={!text} onClick={() => { download('hcbs-working-packet.md', text, 'text/markdown'); say('Packet downloaded.'); }}>Download (Markdown)</button>
      <button disabled={!text} onClick={() => window.print()}>Print or save as PDF</button>
    </div>
    <h3>A supportive way to introduce the tools</h3>
    <ol>{CONTEXT.rollout.map(([step, body]) => <li key={step}><strong>{step}.</strong> {body}</li>)}</ol>
  </section>;
}
