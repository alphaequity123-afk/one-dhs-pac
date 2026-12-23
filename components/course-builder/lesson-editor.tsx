"use client";

import { useEffect, useId, useRef, useState } from "react";
import { countedPhoto, type Block } from "@/lib/courses/schema";
import { BACKGROUNDS, changeKind, changesFor, plannedRecording, type Background, type DraftBlock, type DraftLesson, type Kind, type Target } from "@/lib/courses/builder/draft";
import { FIND_AFTER, findKinds, foundKinds, GROUPS, KINDS, kindEntry } from "@/lib/courses/builder/kinds";
import { BACKGROUND } from "@/lib/courses/builder/look";
import { focusSoon, useBuilder } from "./context";
import { Confirm, type Ask } from "./dialogs";
import { Count, Parts, RecordingField, Words } from "./fields";
import { NotesFor } from "./notes";
import { PasteBox, type Pasted } from "./paste-box";

const blockId = (key: string) => `cb-block-${key}`;

/** The block library: every kind of block, to add at one place in the lesson, or blocks made from pasted text. */
function Library({ at, onChoose, onPaste, onClose }: { at: number | null; onChoose: (kind: Kind) => void; onPaste: (made: Pasted) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [pasting, setPasting] = useState(false);
  const [made, setMade] = useState<Pasted | null>(null);
  const [query, setQuery] = useState("");
  const [heard, setHeard] = useState("");
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (at !== null && !element.open) element.showModal();
    if (at === null && element.open) element.close();
  }, [at]);
  // With many kinds, Find a block narrows the groups to the kinds whose name or description has the words typed.
  const finding = KINDS.length > FIND_AFTER;
  const shown = new Set((finding ? findKinds(query) : KINDS).map(entry => entry.kind));
  function find(next: string) {
    setQuery(next);
    setHeard(foundKinds(findKinds(next).length, next));
  }
  return <dialog ref={dialog} className="cb-dialog cb-library" aria-labelledby="cb-library-title" onClose={() => { setPasting(false); setMade(null); setQuery(""); setHeard(""); onClose(); }}>
    <div className="cb-dialog-head">
      <h2 id="cb-library-title">Add a block</h2>
      <button type="button" className="cb-small" onClick={onClose}>Close</button>
    </div>
    {pasting ? <section aria-labelledby="cb-library-paste">
      <h3 id="cb-library-paste">Paste text</h3>
      <PasteBox onChange={setMade} />
      <div className="cb-row">
        <button type="button" className="cb-small cb-strong" data-tool="add-pasted" aria-disabled={!made || undefined} onClick={() => { if (made) onPaste(made); }}>Add {made ? made.summary.replace(/;.*$/, "") : "the blocks"}</button>
        <button type="button" className="cb-small" onClick={() => { setPasting(false); setMade(null); focusSoon('[data-tool="paste-text"]'); }}>Choose a kind of block instead</button>
      </div>
    </section> : <>
      <p>Choose what to add. It arrives with starter words for you to replace. Or paste text you already have.</p>
      <p><button type="button" className="cb-small" data-tool="paste-text" onClick={() => { setPasting(true); focusSoon("#cb-library-paste + .cb-paste textarea", ".cb-library textarea"); }}>Paste text</button></p>
      {finding ? <div className="cb-field cb-find-kind">
        <label htmlFor="cb-find-kind">Find a block</label>
        <input id="cb-find-kind" type="search" className="cb-words" value={query} autoComplete="off" aria-describedby="cb-find-kind-count" onChange={event => find(event.target.value)} />
        <p className="cb-help" id="cb-find-kind-count" role="status">{heard}</p>
      </div> : null}
      {GROUPS.filter(group => KINDS.some(entry => entry.group === group && shown.has(entry.kind))).map(group => <section key={group} aria-labelledby={`cb-library-${group.replace(/\W+/g, "-")}`}>
        <h3 id={`cb-library-${group.replace(/\W+/g, "-")}`}>{group}</h3>
        <ul className="cb-kinds">
          {KINDS.filter(entry => entry.group === group && shown.has(entry.kind)).map(entry => <li key={entry.kind}>
            <button type="button" data-kind={entry.kind} onClick={() => onChoose(entry.kind)}><strong>{entry.name}</strong><span>{entry.about}</span></button>
          </li>)}
        </ul>
      </section>)}
    </>}
  </dialog>;
}

function Tone({ lesson, entry, number }: { lesson: string; entry: DraftBlock; number: number }) {
  const { edit, say } = useBuilder();
  return <fieldset className="cb-tone">
    <legend>Background of block {number}</legend>
    {BACKGROUNDS.map((tone: Background) => <label key={tone} className="cb-tone-choice">
      <input type="radio" name={`tone-${entry.key}`} value={tone} checked={entry.background === tone}
        onChange={() => { edit({ type: "background", lesson, block: entry.key, value: tone }); say(`Background of block ${number}: ${BACKGROUND[tone].name}.`); }} />
      <span className="cb-swatch" style={{ background: BACKGROUND[tone].fill }} aria-hidden="true" />
      <span>{BACKGROUND[tone].name}</span>
    </label>)}
  </fieldset>;
}

/** Change a block into another kind whose parts carry over, saying first what will not. */
function ChangeTo({ lesson, entry, number }: { lesson: string; entry: DraftBlock; number: number }) {
  const { edit, say } = useBuilder();
  const id = useId();
  const [kind, setKind] = useState<Kind | "">("");
  const options = changesFor(entry.block.kind);
  if (!options.length) return null;
  const from = kindEntry(entry.block.kind).name;
  const made = kind ? changeKind(entry.block, kind) : undefined;
  const note = !kind || !made ? "" : [
    made.lost.length ? `Will not carry over: ${made.lost.join("; ")}.` : `Every word carries over to ${kindEntry(kind).name}.`,
    made.added.length ? `New: ${made.added.join("; ")}.` : "",
  ].filter(Boolean).join(" ");
  function change() {
    if (!kind) { say(`Choose what block ${number} becomes first.`); return; }
    const result = edit({ type: "changeKind", lesson, block: entry.key, kind });
    say(result.ok ? `Block ${number} changed from ${from} to ${kindEntry(kind).name}.${made?.lost.length ? ` Not carried over: ${made.lost.join("; ")}.` : ""} Undo changes it back.` : result.message);
    if (result.ok) { setKind(""); focusSoon(`#cb-block-${entry.key} [data-tool="change-kind"]`); }
  }
  return <div className="cb-change-to">
    <div className="cb-field cb-short">
      <label htmlFor={`${id}-kind`}>Change to<span className="cb-visually-hidden">: block {number}, {from}</span></label>
      <select id={`${id}-kind`} value={kind} onChange={event => setKind(event.target.value as Kind | "")} aria-describedby={note ? `${id}-note` : undefined}>
        <option value="">{from}, as it is</option>
        {options.map(option => <option key={option} value={option}>{kindEntry(option).name}</option>)}
      </select>
    </div>
    <button type="button" className="cb-small" data-tool="change-kind" aria-label={`Change block ${number}, ${from}, to the kind chosen`} aria-describedby={note ? `${id}-note` : undefined} onClick={change}>Change</button>
    {note ? <p className="cb-help" id={`${id}-note`}>{note}</p> : null}
  </div>;
}

/** Move one block to the end of another lesson. */
function MoveToLesson({ lesson, entry, number }: { lesson: DraftLesson; entry: DraftBlock; number: number }) {
  const { draft, edit, say } = useBuilder();
  const id = useId();
  const [to, setTo] = useState("");
  const others = draft.course.lessons.map((item, i) => ({ item, i })).filter(({ item }) => item.id !== lesson.id);
  if (!others.length) return null;
  const name = `block ${number}, ${kindEntry(entry.block.kind).name}`;
  function move() {
    const other = draft.course.lessons.find(item => item.id === to);
    if (!other) { say(`Choose a lesson for ${name} first.`); return; }
    const result = edit({ type: "moveBlocks", lesson: lesson.id, blocks: [entry.key], to: other.id, index: other.blocks.length });
    const at = draft.course.lessons.indexOf(other);
    say(result.ok ? `${name.charAt(0).toUpperCase()}${name.slice(1)} moved to the end of lesson ${at + 1}, ${other.title}. Undo brings it back.` : result.message);
    if (result.ok) {
      const next = result.draft.course.lessons.find(item => item.id === lesson.id)!.blocks[Math.min(number - 1, lesson.blocks.length - 2)];
      focusSoon(next ? `#cb-block-${next.key}` : "#cb-lesson-title");
    }
  }
  return <div className="cb-change-to">
    <div className="cb-field cb-short">
      <label htmlFor={`${id}-to`}>Move to another lesson<span className="cb-visually-hidden">: {name}</span></label>
      <select id={`${id}-to`} value={to} onChange={event => setTo(event.target.value)}>
        <option value="">Choose a lesson</option>
        {others.map(({ item, i }) => <option key={item.id} value={item.id}>End of lesson {i + 1}: {item.title}</option>)}
      </select>
    </div>
    <button type="button" className="cb-small" data-tool="move-to-lesson" aria-label={`Move ${name} to the lesson chosen`} onClick={move}>Move</button>
  </div>;
}

export function BlockCard({ lesson, entry, index, count, onDelete, selecting, selected, onSelect }: {
  lesson: DraftLesson; entry: DraftBlock; index: number; count: number; onDelete: () => void; selecting: boolean; selected: boolean; onSelect: (on: boolean) => void;
}) {
  const { edit, say } = useBuilder();
  const kind = kindEntry(entry.block.kind);
  const target: Target = { at: "block", lesson: lesson.id, block: entry.key };
  const number = index + 1;
  const first = index === 0, last = index === count - 1;
  function move(by: -1 | 1) {
    const result = edit({ type: "moveBlock", lesson: lesson.id, block: entry.key, by });
    say(result.ok ? `${kind.name} moved ${by < 0 ? "up" : "down"}. It is now block ${number + by} of ${count}.` : result.message);
    if (result.ok) focusSoon(`#${blockId(entry.key)} [data-tool="${by < 0 ? "up" : "down"}"]`);
  }
  function duplicate() {
    const result = edit({ type: "duplicateBlock", lesson: lesson.id, block: entry.key });
    say(result.ok ? `${kind.name} duplicated. The copy is block ${number + 1}.${countedPhoto(entry.block) ? " Choose a photograph for it: each can be used once in a course." : ""}` : result.message);
    const copy = result.ok ? result.draft.course.lessons.find(l => l.id === lesson.id)?.blocks[index + 1] : undefined;
    if (copy) focusSoon(`#${blockId(copy.key)}`);
  }
  return <section className="cb-block" id={blockId(entry.key)} tabIndex={-1} aria-labelledby={`${blockId(entry.key)}-name`} data-tone={entry.background} data-kind={entry.block.kind} data-selected={selected ? "" : undefined}>
    {selecting ? <label className="cb-select-block"><input type="checkbox" data-select={entry.key} checked={selected} onChange={event => onSelect(event.target.checked)} /><span>Select block {number}, {kind.name}</span></label> : null}
    <header className="cb-block-head">
      <h3 id={`${blockId(entry.key)}-name`}><span className="cb-number">Block {number}</span> {kind.name}</h3>
      <div className="cb-tools" role="group" aria-label={`Block ${number}, ${kind.name}`}>
        <button type="button" className="cb-small" data-tool="up" aria-disabled={first || undefined} aria-label={`Move up: block ${number}, ${kind.name}`} onClick={() => { if (!first) move(-1); }}>Move up</button>
        <button type="button" className="cb-small" data-tool="down" aria-disabled={last || undefined} aria-label={`Move down: block ${number}, ${kind.name}`} onClick={() => { if (!last) move(1); }}>Move down</button>
        <button type="button" className="cb-small" data-tool="duplicate" aria-label={`Duplicate: block ${number}, ${kind.name}`} onClick={duplicate}>Duplicate</button>
        <button type="button" className="cb-small" data-tool="delete" aria-label={`Delete: block ${number}, ${kind.name}`} onClick={onDelete}>Delete</button>
      </div>
    </header>
    <div className="cb-block-more">
      <ChangeTo lesson={lesson.id} entry={entry} number={number} />
      <MoveToLesson lesson={lesson} entry={entry} number={number} />
    </div>
    <div className="cb-block-body">
      {kind.fields.length
        ? <Parts target={target} base={[]} value={entry.block as unknown as Record<string, unknown>} fields={kind.fields} root={entry.block as unknown as Record<string, unknown>} name={`${lesson.id}-${entry.key}`} />
        : <p className="cb-help">{kind.about} There is nothing to write in it.</p>}
    </div>
    <Tone lesson={lesson.id} entry={entry} number={number} />
    <NotesFor lesson={lesson.id} block={entry.key} place={`block ${number}, ${kind.name}`} />
  </section>;
}

const numbers = (list: number[]) => list.length === 1 ? `block ${list[0]}` : `blocks ${list.slice(0, -1).join(", ")} and ${list.at(-1)}`;

/** What to do with the blocks selected: move them, give them a background, copy or delete them. Each is one step. */
export function Selected({ lesson, chosen, onDone, onAsk }: { lesson: DraftLesson; chosen: string[]; onDone: (keep: string[]) => void; onAsk: (ask: Ask) => void }) {
  const { draft, edit, say } = useBuilder();
  const id = useId();
  const [to, setTo] = useState("");
  const [tone, setTone] = useState<Background>("white");
  const picked = lesson.blocks.flatMap((entry, i) => chosen.includes(entry.key) ? [i + 1] : []);
  const staying = lesson.blocks.map((entry, i) => ({ entry, i })).filter(({ entry }) => !chosen.includes(entry.key));
  const n = chosen.length;
  const them = n === 1 ? "it" : "them";
  function move() {
    if (!to) { say("Choose where to move the selected blocks first."); return; }
    const [where, at] = to.split("|");
    const other = draft.course.lessons.find(item => item.id === where)!;
    const index = where === lesson.id ? Number(at) : other.blocks.length;
    const result = edit({ type: "moveBlocks", lesson: lesson.id, blocks: chosen, to: where, index });
    if (!result.ok) { say(result.message); return; }
    const l = draft.course.lessons.indexOf(other);
    say(where === lesson.id ? `Moved ${numbers(picked)}. Undo puts ${them} back.` : `Moved ${numbers(picked)} to the end of lesson ${l + 1}, ${other.title}. Undo brings ${them} back.`);
    setTo("");
    onDone(where === lesson.id ? chosen : []);
    focusSoon(where === lesson.id ? `#${blockId(chosen[0])}` : '[data-tool="select-blocks"]');
  }
  function background() {
    const result = edit({ type: "backgroundBlocks", lesson: lesson.id, blocks: chosen, value: tone });
    say(result.ok ? `${numbers(picked).replace(/^b/, "B")}: background ${BACKGROUND[tone].name}.` : result.message);
  }
  function duplicate() {
    const result = edit({ type: "duplicateBlocks", lesson: lesson.id, blocks: chosen });
    say(result.ok ? `Copied ${numbers(picked)}. Each copy is just after the block it copies.` : result.message);
  }
  function remove() {
    onAsk({
      title: `Delete ${n === 1 ? "1 block" : `${n} blocks`}?`,
      body: `${numbers(picked).replace(/^b/, "B")} of this lesson will be deleted. Undo brings ${them} back while the course stays open.`,
      yes: n === 1 ? "Delete the block" : `Delete ${n} blocks`,
      act: () => {
        const result = edit({ type: "deleteBlocks", lesson: lesson.id, blocks: chosen });
        say(result.ok ? `Deleted ${numbers(picked)}. Undo brings ${them} back.` : result.message);
        if (result.ok) { onDone([]); focusSoon('[data-tool="select-blocks"]'); }
      },
    });
  }
  return <div className="cb-selected" role="group" aria-labelledby={`${id}-count`}>
    <p id={`${id}-count`} className="cb-selected-count">{n ? `${n} of ${lesson.blocks.length} blocks selected: ${numbers(picked)}` : "No blocks selected. Check the box on each block to choose it."}</p>
    {n ? <>
      <div className="cb-row">
        <div className="cb-field cb-short">
          <label htmlFor={`${id}-to`}>Move the selected blocks to</label>
          <select id={`${id}-to`} value={to} onChange={event => setTo(event.target.value)}>
            <option value="">Choose a place</option>
            <optgroup label="In this lesson">
              <option value={`${lesson.id}|0`}>The top of this lesson</option>
              {staying.map(({ entry, i }, at) => <option key={entry.key} value={`${lesson.id}|${at + 1}`}>After block {i + 1}, {kindEntry(entry.block.kind).name}</option>)}
            </optgroup>
            <optgroup label="Another lesson">
              {draft.course.lessons.map((item, i) => item.id === lesson.id ? null : <option key={item.id} value={`${item.id}|end`}>End of lesson {i + 1}: {item.title}</option>)}
            </optgroup>
          </select>
        </div>
        <button type="button" className="cb-small" data-tool="move-selected" onClick={move}>Move</button>
      </div>
      <div className="cb-row">
        <div className="cb-field cb-short">
          <label htmlFor={`${id}-tone`}>Background for the selected blocks</label>
          <select id={`${id}-tone`} value={tone} onChange={event => setTone(event.target.value as Background)}>
            {BACKGROUNDS.map(item => <option key={item} value={item}>{BACKGROUND[item].name}</option>)}
          </select>
        </div>
        <button type="button" className="cb-small" data-tool="background-selected" onClick={background}>Give them this background</button>
      </div>
      <div className="cb-row">
        <button type="button" className="cb-small" data-tool="duplicate-selected" onClick={duplicate}>Duplicate the selected blocks</button>
        <button type="button" className="cb-small" data-tool="delete-selected" onClick={remove}>Delete the selected blocks</button>
      </div>
    </> : null}
  </div>;
}

/** One lesson as a stack of blocks, each edited where it stands. */
export function LessonEditor({ lesson, number, total }: { lesson: DraftLesson; number: number; total: number }) {
  const { draft, edit, say } = useBuilder();
  const [addAt, setAddAt] = useState<number | null>(null);
  const [selecting, setSelecting] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [section, setSection] = useState(lesson.section);
  useEffect(() => setSection(lesson.section), [lesson.section]);
  const target: Target = { at: "lesson", lesson: lesson.id };
  // Blocks that have left the lesson are no longer selected.
  const selected = chosen.filter(key => lesson.blocks.some(entry => entry.key === key));

  function add(kind: Kind) {
    const index = addAt ?? lesson.blocks.length;
    setAddAt(null);
    const result = edit({ type: "addBlock", lesson: lesson.id, index, kind });
    say(result.ok ? `${kindEntry(kind).name} added as block ${index + 1}.` : result.message);
    const added = result.ok ? result.draft.course.lessons.find(l => l.id === lesson.id)?.blocks[index] : undefined;
    if (added) focusSoon(`#${blockId(added.key)} :is(input, textarea, select)`, `#${blockId(added.key)}`);
  }
  function pasted(made: Pasted) {
    const index = addAt ?? lesson.blocks.length;
    setAddAt(null);
    const result = edit({ type: "insertBlocks", lesson: lesson.id, index, blocks: made.blocks as Block[] });
    say(result.ok ? `Added from the pasted text: ${made.summary}, starting at block ${index + 1}.` : result.message);
    const added = result.ok ? result.draft.course.lessons.find(l => l.id === lesson.id)?.blocks[index] : undefined;
    if (added) focusSoon(`#${blockId(added.key)}`);
  }
  function moveToSection() {
    if (section === lesson.section) { say(`Lesson ${number} is already in “${section}”.`); return; }
    const result = edit({ type: "placeLesson", lesson: lesson.id, section });
    if (!result.ok) { say(result.message); setSection(lesson.section); return; }
    const at = result.draft.course.lessons.findIndex(item => item.id === lesson.id);
    say(`Lesson moved into “${section}”. It is now lesson ${at + 1} of ${total}.`);
  }
  function remove(entry: DraftBlock, index: number) {
    const result = edit({ type: "deleteBlock", lesson: lesson.id, block: entry.key });
    say(result.ok ? `Block ${index + 1}, ${kindEntry(entry.block.kind).name}, deleted. Undo brings it back.` : result.message);
    const next = result.ok ? result.draft.course.lessons.find(l => l.id === lesson.id)?.blocks[Math.min(index, lesson.blocks.length - 2)] : undefined;
    if (next) focusSoon(`#${blockId(next.key)}`);
  }
  const addHere = (index: number) => <div className="cb-add-here">
    <button type="button" className="cb-small" data-add={index} onClick={() => setAddAt(index)}>
      {index === 0 ? "Add a block at the top" : index === lesson.blocks.length ? "Add a block at the end" : `Add a block after block ${index}`}
    </button>
  </div>;

  return <div className="cb-lesson">
    <p className="cb-eyebrow">Lesson {number} of {total}</p>
    <h2 className="cb-visually-hidden" id="cb-lesson-title" tabIndex={-1}>Lesson {number}: {lesson.title}</h2>
    <Words target={target} path={["title"]} value={lesson.title} label="Lesson title" look="title" />
    <div className="cb-row">
      <Count target={target} path={["minutes"]} value={lesson.minutes} label="Minutes it takes" min={1} />
      <div className="cb-field cb-short">
        <label htmlFor="cb-lesson-section">Section of the course</label>
        <select id="cb-lesson-section" value={section} onChange={event => setSection(event.target.value)}>
          {draft.course.sections.map(name => <option key={name}>{name}</option>)}
        </select>
      </div>
      <button type="button" className="cb-small" data-tool="move-section" aria-label={`Move into this section: lesson ${number}, ${lesson.title}`} onClick={moveToSection}>Move into this section</button>
    </div>
    <NotesFor lesson={lesson.id} place={`lesson ${number}, ${lesson.title}`} />

    {lesson.introduction
      ? <section className="cb-block cb-fixed" aria-labelledby="cb-introduction-name" id={`cb-introduction-${lesson.id}`} tabIndex={-1}>
        <header className="cb-block-head">
          <h3 id="cb-introduction-name"><span className="cb-number">Top of the lesson</span> Spoken introduction</h3>
          <div className="cb-tools"><button type="button" className="cb-small" data-tool="remove-introduction" onClick={() => {
            edit({ type: "set", target, path: ["introduction"], value: undefined });
            say("The spoken introduction was removed. Undo brings it back.");
            focusSoon('[data-tool="add-introduction"]');
          }}>Remove the spoken introduction</button></div>
        </header>
        <div className="cb-block-body">
          <p className="cb-help">A short recording a person can play at the top of the lesson, with its words to read. It is optional.</p>
          <RecordingField target={target} path={["introduction"]} value={lesson.introduction} name={`${lesson.id}-introduction`} />
        </div>
      </section>
      : <div className="cb-add-here"><button type="button" className="cb-small" data-tool="add-introduction" onClick={() => {
        const result = edit({ type: "set", target, path: ["introduction"], value: plannedRecording("Introduction", `${lesson.id}-introduction`) });
        say(result.ok ? "Spoken introduction added at the top of the lesson. Write its words, then choose its recording." : result.message);
        if (result.ok) focusSoon('[data-tool="remove-introduction"]');
      }}>Add a spoken introduction</button></div>}
    {lesson.narration
      ? <section className="cb-block cb-fixed" aria-labelledby="cb-narration-name">
        <header className="cb-block-head">
          <h3 id="cb-narration-name"><span className="cb-number">Top of the lesson</span> Main points read aloud</h3>
          <div className="cb-tools"><button type="button" className="cb-small" data-tool="remove-narration" onClick={() => {
            edit({ type: "set", target, path: ["narration"], value: undefined });
            say("The main points read aloud were removed. Undo brings them back.");
            focusSoon('[data-tool="add-narration"]');
          }}>Remove</button></div>
        </header>
        <div className="cb-block-body"><RecordingField target={target} path={["narration"]} value={lesson.narration} name={`${lesson.id}-narration`} /></div>
      </section>
      : <div className="cb-add-here"><button type="button" className="cb-small" data-tool="add-narration" onClick={() => {
        edit({ type: "set", target, path: ["narration"], value: plannedRecording("The lesson’s main points", `${lesson.id}-narration`) });
        say("Main points read aloud added.");
        focusSoon('[data-tool="remove-narration"]');
      }}>Add the lesson’s main points read aloud</button></div>}

    <div className="cb-row cb-stack-head">
      <h3 className="cb-stack-title">Blocks</h3>
      <button type="button" className="cb-small" data-tool="select-blocks" aria-pressed={selecting} onClick={() => {
        setSelecting(!selecting); setChosen([]);
        say(selecting ? "Selecting blocks is off." : "Selecting blocks: check the box on each block you want, then choose what to do with them above the blocks.");
        if (!selecting) focusSoon("[data-select]");
      }}>Select blocks</button>
    </div>
    {selecting ? <Selected lesson={lesson} chosen={selected} onDone={keep => setChosen(keep)} onAsk={setAsk} /> : null}
    {addHere(0)}
    {lesson.blocks.map((entry, index) => <div key={entry.key}>
      <BlockCard lesson={lesson} entry={entry} index={index} count={lesson.blocks.length} onDelete={() => remove(entry, index)}
        selecting={selecting} selected={selected.includes(entry.key)} onSelect={on => setChosen(list => on ? [...list.filter(key => key !== entry.key), entry.key] : list.filter(key => key !== entry.key))} />
      {addHere(index + 1)}
    </div>)}
    <Library at={addAt} onChoose={add} onPaste={pasted} onClose={() => setAddAt(null)} />
    <Confirm ask={ask} onClose={() => setAsk(null)} />
  </div>;
}
