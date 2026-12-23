/**
 * Slide Builder's page, drawn: the slide builder's own screens (components/slide-builder/app.tsx) with the list of
 * courses first, and what belongs to a program on a person's own computer around them. control.ts decides what is
 * shown; every sentence from outside the page is drawn as text.
 */
import { useEffect, useId, useRef, useSyncExternalStore } from "react";
import { SlideBuilderApp } from "@/components/slide-builder/app";
import { Dialog } from "@/components/slide-builder/fields";
import type { FolderNote, Trouble } from "../shared/bridge";
import type { Asking, Control, Panel } from "./control";
import { PAGE, troubleWords, type Way } from "./words";

/** Puts the keyboard on the screen's heading, where nothing else has it. */
const toHeading = () => { window.setTimeout(() => {
  if (document.activeElement && document.activeElement !== document.body) return;
  const heading = document.querySelector<HTMLElement>("h1");
  if (heading) { heading.tabIndex = -1; heading.focus(); }
}, 60); };

/** The courses folder is not open: what happened, and the ways on. In place of the list, never as an empty list. */
export function TroubleScreen({ trouble, busy, said, onWay }: { trouble: Trouble | null; busy: boolean; said: string; onWay: (way: Way) => void }) {
  const words = trouble ? troubleWords(trouble) : { title: PAGE.notOpened, lines: [], ways: [{ how: "again" as const, label: PAGE.tryAgain }] };
  useEffect(toHeading, [trouble?.kind]);
  return <div className="sb-app" data-screen="trouble"><div className="sb-root sb-shell sd-trouble" data-trouble={trouble?.kind ?? "none"}>
    <h1>{words.title}</h1>
    {words.lines.map((line, index) => <p key={index}>{line}</p>)}
    <p role="status" className="sd-said">{said}</p>
    <div className="sd-ways">{words.ways.map((way, index) => <button key={way.how} type="button" className={`sb-button${index ? "" : " is-primary"}`} data-way={way.how} aria-disabled={busy || undefined} onClick={() => onWay(way.how)}>{way.label}</button>)}</div>
  </div></div>;
}

/** What there is to know about the courses, under the heading of the list. */
export function ListNotes({ found, unread, short, onAgain }: { found: string; unread: FolderNote[]; short: boolean; onAgain: () => void }) {
  const id = useId();
  return <div className="sd-notes" aria-live="polite">
    {found ? <p className="sd-note" data-found="">{found}</p> : null}
    {short ? <p className="sd-note is-warning" data-short="">{PAGE.short}</p> : null}
    {unread.length ? <section className="sd-note is-warning" aria-labelledby={id} data-unread="">
      <h2 id={id}>{PAGE.unread(unread.length)}</h2>
      <p>{PAGE.unreadLead(unread.length)}</p>
      <ul>{unread.map((note, index) => <li key={index}><span className="sd-path">{note.file}</span> {note.why}</li>)}</ul>
      <button type="button" className="sb-button" data-read-again="" onClick={onAgain}>{PAGE.tryAgain}</button>
    </section> : null}
  </div>;
}

/** Where courses are kept. A move is described before it is made, and what became of it is said after. */
export function WhereDialog({ panel, onOpenFolder, onPlan, onMove, onForget, onClose }: {
  panel: Extract<Panel, { kind: "where" }> | null; onOpenFolder: () => void; onPlan: () => void; onMove: (how: "move" | "use") => void; onForget: () => void; onClose: () => void;
}) {
  const W = PAGE.where, plan = panel?.plan ?? null, off = panel?.busy || undefined;
  return <Dialog open={panel !== null} title={W.title} onClose={onClose}>{panel ? <div className="sd-where" data-where="">
    <p>{W.lead(panel.where?.usual ?? false)}</p>
    <p className="sb-where" data-where-path="">{panel.where?.path ?? "…"}</p>
    <p className="sb-help">{W.help}</p>
    <div className="sb-row">
      <button type="button" className="sb-button" data-open-courses="" aria-disabled={off} onClick={onOpenFolder}>{W.open}</button>
      {panel.mayMove && !plan ? <button type="button" className="sb-button" data-plan-move="" aria-disabled={off} onClick={onPlan}>{W.plan}</button> : null}
    </div>
    {panel.mayMove ? null : <p className="sb-help">{W.closeFirst}</p>}
    {plan ? <div className="sd-plan" data-move-plan="">
      <h3>{W.planTitle(plan)}</h3>
      <dl><dt>{W.from}</dt><dd className="sb-where">{plan.from}</dd><dt>{W.to}</dt><dd className="sb-where">{plan.to}</dd></dl>
      <p>{W.planWords(plan)}</p>
      <div className="sb-row">
        {plan.problem ? null : plan.unfinished || (!plan.there && !plan.stuck)
          ? (plan.stuck ? null : <button type="button" className="sb-button is-primary" data-move="move" aria-disabled={off} onClick={() => onMove("move")}>{plan.unfinished ? W.moveAgain : W.move}</button>)
          : <button type="button" className="sb-button is-primary" data-move="use" aria-disabled={off} onClick={() => onMove("use")}>{W.use}</button>}
        <button type="button" className="sb-button" aria-disabled={off} onClick={onPlan}>{W.different}</button>
        <button type="button" className="sb-button" aria-disabled={off} onClick={onForget}>{W.leave}</button>
      </div>
    </div> : null}
    <p role="status" className="sd-said" data-where-said="">{panel.said}</p>
    <div className="sb-row"><button type="button" className="sb-button" data-panel-close="" aria-disabled={off} onClick={onClose}>{PAGE.close}</button></div>
  </div> : null}</Dialog>;
}

export function AboutDialog({ panel, onClose }: { panel: Extract<Panel, { kind: "about" }> | null; onClose: () => void }) {
  const about = panel?.about;
  return <Dialog open={panel !== null} title={PAGE.about(about?.name ?? "")} onClose={onClose}>{about ? <div data-about="">
    <p><strong>{PAGE.version(about.name, about.version)}</strong></p>
    <p>{PAGE.aboutLead}</p>
    {about.parts.length ? <p className="sb-help">{PAGE.builtWith(about.parts)}</p> : null}
    <div className="sb-row"><button type="button" className="sb-button" data-panel-close="" onClick={onClose}>{PAGE.close}</button></div>
  </div> : null}</Dialog>;
}

/** Something to read and close. */
export function ToldDialog({ panel, onClose }: { panel: Extract<Panel, { kind: "told" }> | null; onClose: () => void }) {
  const id = useId();
  return <Dialog open={panel !== null} title={panel?.title ?? ""} onClose={onClose} describedBy={id}>{panel ? <div data-told="">
    <div id={id}>
      {panel.lead ? <p>{panel.lead}</p> : null}
      {panel.lines.length > 1 ? <ul className="sd-lines">{panel.lines.map((line, index) => <li key={index}>{line}</li>)}</ul> : <p>{panel.lines[0]}</p>}
    </div>
    <div className="sb-row"><button type="button" className="sb-button" data-panel-close="" onClick={onClose}>{PAGE.close}</button></div>
  </div> : null}</Dialog>;
}

/** The question before changes that could not be saved are left behind. Staying comes first, and Esc stays. */
export function LeaveDialog({ asking, onAnswer }: { asking: Asking | null; onAnswer: (choice: "stay" | "go" | "again") => void }) {
  const id = useId(), W = PAGE.leave, off = asking?.trying || undefined;
  return <Dialog open={asking !== null} title={asking ? W.title[asking.going] : ""} onClose={() => onAnswer("stay")} describedBy={id}>{asking ? <div data-leave={asking.going}>
    <div id={id}>
      <p>{asking.again ? W.stillNot : W.notSaved}{asking.why ? ` ${asking.why}` : ""}</p>
      <p>{asking.aside ? W.aside : W.lost}</p>
    </div>
    <p role="status" className="sd-said">{asking.trying ? W.trying : asking.again ? W.stillNot : ""}</p>
    <div className="sb-row">
      <button type="button" className="sb-button is-primary" data-answer="stay" aria-disabled={off} onClick={() => onAnswer("stay")}>{W.stay}</button>
      <button type="button" className="sb-button" data-answer="again" aria-disabled={off} onClick={() => onAnswer("again")}>{W.again}</button>
      <button type="button" className="sb-button" data-answer="go" aria-disabled={off} onClick={() => onAnswer("go")}>{W.go[asking.going]}</button>
    </div>
  </div> : null}</Dialog>;
}

export function SlideProgram({ control }: { control: Control }) {
  const now = useSyncExternalStore(control.watch, control.now, control.now);
  const { folder, panel, asking } = now;
  useEffect(() => { void control.look(); }, [control]);

  // The menu's New course: the list is shown, and the keyboard goes to the title of the new course.
  useEffect(() => {
    if (!now.wanted) return;
    const timer = window.setTimeout(() => { const title = document.querySelector<HTMLInputElement>('.sb-starts input[name="title"]'); title?.focus(); title?.select(); }, 60);
    return () => window.clearTimeout(timer);
  }, [now.wanted]);

  // A dialog that has closed gives the keyboard back to what opened it. The menu opened these, and the screen under
  // one may have changed since, so when nothing has the keyboard the screen's heading takes it. The list that comes
  // after a folder that was not open is the same. The list the program starts with is not: nothing has been left.
  const over = panel !== null || asking !== null, closed = folder.is === "closed";
  const before = useRef({ over, closed });
  useEffect(() => {
    const was = before.current;
    before.current = { over, closed };
    if (!over && (was.over || (was.closed && !closed))) toHeading();
  }, [over, closed]);

  return <>
    {folder.is === "open" ? <SlideBuilderApp host={control.host} notes={<ListNotes found={now.found} unread={now.unread} short={now.short} onAgain={control.again} />} />
      : folder.is === "closed" ? <TroubleScreen trouble={folder.trouble} busy={folder.busy} said={folder.said} onWay={way => { void control.take(way); }} />
      : <div className="sb-app" data-screen="looking"><div className="sb-root sb-shell"><p role="status">{PAGE.looking}</p></div></div>}
    <div className="sb-root sd-panels">
      <div role="status" className={now.opening ? "sb-notice sd-opening" : "sr-only"} data-opening-file="">{now.opening ? PAGE.openingFile(now.opening) : ""}</div>
      <WhereDialog panel={panel?.kind === "where" ? panel : null} onOpenFolder={() => { void control.openFolder(); }} onPlan={() => { void control.plan(); }} onMove={how => { void control.move(how); }} onForget={control.forget} onClose={control.close} />
      <AboutDialog panel={panel?.kind === "about" ? panel : null} onClose={control.close} />
      <ToldDialog panel={panel?.kind === "told" ? panel : null} onClose={control.close} />
      <LeaveDialog asking={asking} onAnswer={control.answer} />
    </div>
  </>;
}
