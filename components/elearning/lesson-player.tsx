"use client";
import { useWorkspaceStorage, type WorkspaceStorage } from "@/components/use-workspace-storage";
import { useFlowStep } from "@/components/use-flow-step";
import { focusCourseItem } from "@/components/course-flow";
import { useEffect, useId, useRef, useState } from "react";
import type { Feedback, Topic } from "@/lib/elearning/types";

const LinkList = ({ links }: { links?: { label: string; href: string; note?: string }[] }) =>
  links?.length ? <ul>{links.map(l => <li key={l.href + l.label}><a href={l.href}>{l.label}</a>{l.note ? <> — {l.note}</> : null}</li>)}</ul> : null;

function FeedbackBox({ ok, fb }: { ok: boolean; fb: Feedback }) {
  return <div className={`pi-feedback ${ok ? "right" : "wrong"}`}><h3>{fb.title}</h3><p>{fb.body}</p></div>;
}

type TabState = { active: number; setActive: (tab: number) => void };
function Tabs({ topic, active, setActive }: { topic: Extract<Topic, { kind: "tabs" }> } & TabState) {
  const [seen, setSeen] = useState<number[]>([active]);
  const id = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const pick = (i: number) => { setActive(i); setSeen(s => s.includes(i) ? s : [...s, i]); refs.current[i]?.focus(); };
  const t = topic.tabs[active];
  return <>
    <p>{topic.intro}</p>
    <div className="pi-tabs" role="tablist" aria-label={topic.title}>
      {topic.tabs.map((tab, i) => <button key={tab.label} ref={el => { refs.current[i] = el; }} type="button" role="tab" id={`${id}-tab-${i}`} aria-controls={`${id}-panel`} aria-selected={i === active} tabIndex={i === active ? 0 : -1}
        className={`pi-tab${seen.includes(i) ? " visited" : ""}`} onClick={() => pick(i)}
        onKeyDown={e => { if (e.key === "ArrowRight") pick((i + 1) % topic.tabs.length); if (e.key === "ArrowLeft") pick((i - 1 + topic.tabs.length) % topic.tabs.length); }}>{tab.label}</button>)}
    </div>
    <div className="pi-tabpanel" role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${active}`}>
      <h3>{t.heading}</h3>
      <ul>{t.body.map(b => <li key={b}>{b}</li>)}</ul>
    </div>
    <p className="pi-meta" aria-live="polite">You’ve explored {seen.length} of {topic.tabs.length} steps.</p>
  </>;
}

function Check({ legend, options, correctId, right, wrong, storeKey, storage }: { storage: WorkspaceStorage; legend: string; options: { id: string; text: string }[]; correctId: string; right: Feedback; wrong: Feedback; storeKey: string }) {
  const [choice, setChoice] = useState<string | null>(null);
  const [checked, setChecked] = useState<string | null>(null);
  const name = useId();
  useEffect(() => { try { const v = storage.getItem(storeKey); if (v) { setChoice(v); setChecked(v); } } catch { /* storage unavailable */ } }, [storage, storeKey]);
  const submit = () => { setChecked(choice); try { if (choice) storage.setItem(storeKey, choice); } catch { /* storage unavailable */ } };
  const retry = () => { setChoice(null); setChecked(null); try { storage.removeItem(storeKey); } catch { /* storage unavailable */ } };
  return <fieldset className="pi-check">
    <legend>{legend}</legend>
    {options.map(o => {
      const state = checked === o.id ? (o.id === correctId ? " is-right" : " is-wrong") : "";
      return <label key={o.id} className={`pi-option${state}`}>
        <input type="radio" name={name} value={o.id} checked={choice === o.id} disabled={checked !== null} onChange={() => setChoice(o.id)} />
        <span>{o.text}</span>
      </label>;
    })}
    <div className="pi-check-actions">
      <button type="button" className="pi-btn" disabled={!choice || checked !== null} onClick={submit}>Check answer</button>
      <button type="button" className="pi-btn" disabled={checked === null} onClick={retry}>Try another answer</button>
    </div>
    <div aria-live="polite">{checked ? <FeedbackBox ok={checked === correctId} fb={checked === correctId ? right : wrong} /> : null}</div>
  </fieldset>;
}

function TopicBody({ topic, storeKey, active, setActive, storage }: { topic: Topic; storeKey: string; storage: WorkspaceStorage } & TabState) {
  switch (topic.kind) {
    case "text":
      return <>
        {topic.points?.length ? <ul className="pi-points">{topic.points.map(p => <li key={p}>{p}</li>)}</ul> : null}
        {topic.paragraphs.map(p => <p key={p}>{p}</p>)}
        <LinkList links={topic.links} />
      </>;
    case "cards":
      return <>
        {topic.intro ? <p>{topic.intro}</p> : null}
        <div className="pi-cards">{topic.cards.map(c => <div className="pi-card" key={c.title}><h3>{c.title}</h3><p>{c.body}</p></div>)}</div>
        {topic.after?.map(p => <p key={p}>{p}</p>)}
      </>;
    case "tabs":
      return <Tabs topic={topic} active={active} setActive={setActive} />;
    case "choice":
      return <>
        <div className="pi-situation">{topic.situation.map(p => <p key={p}>{p}</p>)}</div>
        <Check storage={storage} legend={topic.prompt} options={topic.options} correctId={topic.options.find(o => o.correct)!.id} right={topic.right} wrong={topic.wrong} storeKey={storeKey} />
      </>;
    case "truefalse":
      return <>

        <Check storage={storage} legend={topic.statement} options={[{ id: "true", text: "True" }, { id: "false", text: "False" }]} correctId={topic.answer ? "true" : "false"} right={topic.right} wrong={topic.wrong} storeKey={storeKey} />
      </>;
    case "resources":
      return <>
        <div className="pi-cards">{topic.columns.map(col => <div className="pi-card" key={col.heading}>
          <h3>{col.heading}</h3>
          <LinkList links={col.links} />
          {col.items?.length ? <ol>{col.items.map(i => <li key={i}>{i}</li>)}</ol> : null}
        </div>)}</div>
        {topic.closing?.map(p => <p key={p}>{p}</p>)}
      </>;
  }
}

type LessonProps = { storageKey: string; lesson: string; topics: Topic[]; note?: string; finish: { text: string; next?: { label: string; href: string } } };

export function LessonPlayer(props: LessonProps) {
  const storage = useWorkspaceStorage("local");
  return <Lesson key={storage.mode} {...props} storage={storage} />;
}

function Lesson({ storageKey, lesson, topics, note, finish, storage }: LessonProps & { storage: WorkspaceStorage }) {
  const all = [...topics.map(t => t.title), "What’s next?"];
  const [at, setAt] = useState(0);
  const [tab, setTab] = useState(0);
  const [done, setDone] = useState(false);
  const [resetCount, setResetCount] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLDetailsElement>(null);
  const topic = topics[at];
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      setDone(storage.getItem(storageKey + ":complete") === "1");
      const saved = Number(storage.getItem(storageKey + ":at"));
      if (Number.isInteger(saved) && saved > 0 && saved < all.length) setAt(saved);
    } catch { /* storage unavailable */ }
    setReady(true);
  }, [storage, storageKey, all.length]);
  function go(i: number, nextTab = 0) {
    if (!Number.isInteger(i) || i < 0 || i >= all.length) return;
    const target = topics[i];
    if (!Number.isInteger(nextTab) || nextTab < 0 || (target?.kind === "tabs" ? nextTab >= target.tabs.length : nextTab !== 0)) return;
    setAt(i);
    setTab(nextTab);
    if (list.current) list.current.open = false;
    try { storage.setItem(storageKey + ":at", String(i)); } catch { /* storage unavailable */ }
    requestAnimationFrame(() => focusCourseItem(heading.current));
  }
  const label = topic?.kind === "tabs" ? topic.tabs[tab].label : all[at];
  useFlowStep({
    kind: "course",
    position: ready ? [at, tab] : null,
    detail: `${lesson} · ${at + 1} of ${all.length} · ${label}`.slice(0, 114),
    restore: pos => { if (pos.length === 2) go(pos[0], pos[1]); },
  });
  const mark = (v: boolean) => { setDone(v); try { if (v) storage.setItem(storageKey + ":complete", "1"); else storage.removeItem(storageKey + ":complete"); } catch { /* storage unavailable */ } };
  const reset = () => {
    try {
      storage.removeItem(storageKey + ":complete");
      topics.forEach((_, index) => storage.removeItem(`${storageKey}:answer:${index}`));
    } catch { /* storage unavailable */ }
    setDone(false); go(0); setResetCount(c => c + 1);
  };
  return <div key={resetCount}>
    <details className="pi-details" ref={list}>
      <summary>In this lesson</summary>
      <nav aria-label="In this lesson"><ol className="pi-topic-list">{all.map((t, i) => <li key={t}>
        <button type="button" className="pi-pill" aria-current={i === at ? "true" : undefined} onClick={() => go(i)}>{t}</button>
      </li>)}</ol></nav>
    </details>
    <section className="pi-topic" aria-labelledby={`${storageKey}-topic`}>
      <h2 id={`${storageKey}-topic`} ref={heading} tabIndex={-1}>{all[at]}</h2>
      {topic ? <TopicBody storage={storage} key={at} active={tab} setActive={setTab} topic={topic} storeKey={`${storageKey}:answer:${at}`} /> : <>
        <p>{finish.text}</p>
        {finish.next ? <p><a className="pi-start" href={finish.next.href}>{finish.next.label}</a></p> : null}
      </>}
    </section>
    <nav className="pi-pager" aria-label="Page topics">
      <button type="button" className="pi-btn" disabled={at === 0} onClick={() => go(at - 1)}>Previous</button>
      <span>{at + 1} of {all.length}</span>
      <button type="button" className="pi-btn" disabled={at === all.length - 1} onClick={() => go(at + 1)}>Next</button>
    </nav>
    {storage.shared || note ? <p className="pi-note" role="note">{storage.shared
      ? "You can revisit your answers while this lesson is open. Your answers and progress won’t be saved when you leave."
      : note}</p> : null}
    <label className="pi-complete"><input type="checkbox" checked={done} onChange={e => mark(e.target.checked)} /> Mark this lesson complete</label>
    <button type="button" className="pi-btn" onClick={reset}>Reset this lesson</button>
  </div>;
}
