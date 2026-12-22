"use client";

import { useEffect, useRef, useState } from "react";
import { BACKGROUNDS, plannedRecording, type Background, type DraftBlock, type DraftLesson, type Kind, type Target } from "@/lib/courses/builder/draft";
import { GROUPS, KINDS, kindEntry } from "@/lib/courses/builder/kinds";
import { BACKGROUND } from "@/lib/courses/builder/look";
import { focusSoon, useBuilder } from "./context";
import { Count, Parts, RecordingField, Words } from "./fields";

const blockId = (key: string) => `cb-block-${key}`;

/** The block library: every kind of block, to add at one place in the lesson. */
function Library({ at, onChoose, onClose }: { at: number | null; onChoose: (kind: Kind) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (at !== null && !element.open) element.showModal();
    if (at === null && element.open) element.close();
  }, [at]);
  return <dialog ref={dialog} className="cb-dialog cb-library" aria-labelledby="cb-library-title" onClose={onClose}>
    <div className="cb-dialog-head">
      <h2 id="cb-library-title">Add a block</h2>
      <button type="button" className="cb-small" onClick={onClose}>Close</button>
    </div>
    <p>Choose what to add. It arrives with starter words for you to replace.</p>
    {GROUPS.map(group => <section key={group} aria-labelledby={`cb-library-${group.replace(/\W+/g, "-")}`}>
      <h3 id={`cb-library-${group.replace(/\W+/g, "-")}`}>{group}</h3>
      <ul className="cb-kinds">
        {KINDS.filter(entry => entry.group === group).map(entry => <li key={entry.kind}>
          <button type="button" data-kind={entry.kind} onClick={() => onChoose(entry.kind)}><strong>{entry.name}</strong><span>{entry.about}</span></button>
        </li>)}
      </ul>
    </section>)}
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

function BlockCard({ lesson, entry, index, count, onDelete }: { lesson: DraftLesson; entry: DraftBlock; index: number; count: number; onDelete: () => void }) {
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
    say(result.ok ? `${kind.name} duplicated. The copy is block ${number + 1}.${entry.block.kind === "image" ? " Choose a photograph for it: each can be used once in a course." : ""}` : result.message);
    const copy = result.ok ? result.draft.course.lessons.find(l => l.id === lesson.id)?.blocks[index + 1] : undefined;
    if (copy) focusSoon(`#${blockId(copy.key)}`);
  }
  return <section className="cb-block" id={blockId(entry.key)} tabIndex={-1} aria-labelledby={`${blockId(entry.key)}-name`} data-tone={entry.background} data-kind={entry.block.kind}>
    <header className="cb-block-head">
      <h3 id={`${blockId(entry.key)}-name`}><span className="cb-number">Block {number}</span> {kind.name}</h3>
      <div className="cb-tools" role="group" aria-label={`Block ${number}, ${kind.name}`}>
        <button type="button" className="cb-small" data-tool="up" aria-disabled={first || undefined} aria-label={`Move up: block ${number}, ${kind.name}`} onClick={() => { if (!first) move(-1); }}>Move up</button>
        <button type="button" className="cb-small" data-tool="down" aria-disabled={last || undefined} aria-label={`Move down: block ${number}, ${kind.name}`} onClick={() => { if (!last) move(1); }}>Move down</button>
        <button type="button" className="cb-small" data-tool="duplicate" aria-label={`Duplicate: block ${number}, ${kind.name}`} onClick={duplicate}>Duplicate</button>
        <button type="button" className="cb-small" data-tool="delete" aria-label={`Delete: block ${number}, ${kind.name}`} onClick={onDelete}>Delete</button>
      </div>
    </header>
    <div className="cb-block-body">
      {kind.fields.length
        ? <Parts target={target} base={[]} value={entry.block as unknown as Record<string, unknown>} fields={kind.fields} root={entry.block as unknown as Record<string, unknown>} name={`${lesson.id}-${entry.key}`} />
        : <p className="cb-help">{kind.about} There is nothing to write in it.</p>}
    </div>
    <Tone lesson={lesson.id} entry={entry} number={number} />
  </section>;
}

/** One lesson as a stack of blocks, each edited where it stands. */
export function LessonEditor({ lesson, number, total }: { lesson: DraftLesson; number: number; total: number }) {
  const { draft, edit, say } = useBuilder();
  const [addAt, setAddAt] = useState<number | null>(null);
  const target: Target = { at: "lesson", lesson: lesson.id };

  function add(kind: Kind) {
    const index = addAt ?? lesson.blocks.length;
    setAddAt(null);
    const result = edit({ type: "addBlock", lesson: lesson.id, index, kind });
    say(result.ok ? `${kindEntry(kind).name} added as block ${index + 1}.` : result.message);
    const added = result.ok ? result.draft.course.lessons.find(l => l.id === lesson.id)?.blocks[index] : undefined;
    if (added) focusSoon(`#${blockId(added.key)} :is(input, textarea, select)`, `#${blockId(added.key)}`);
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
    <h2 className="cb-visually-hidden" id="cb-lesson-title">Lesson {number}: {lesson.title}</h2>
    <Words target={target} path={["title"]} value={lesson.title} label="Lesson title" look="title" />
    <div className="cb-row">
      <Count target={target} path={["minutes"]} value={lesson.minutes} label="Minutes it takes" min={1} />
      <div className="cb-field cb-short">
        <label htmlFor="cb-lesson-section">Section of the course</label>
        <select id="cb-lesson-section" value={lesson.section} onChange={event => edit({ type: "set", target, path: ["section"], value: event.target.value })}>
          {draft.course.sections.map(section => <option key={section}>{section}</option>)}
        </select>
      </div>
    </div>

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

    <h3 className="cb-stack-title">Blocks</h3>
    {addHere(0)}
    {lesson.blocks.map((entry, index) => <div key={entry.key}>
      <BlockCard lesson={lesson} entry={entry} index={index} count={lesson.blocks.length} onDelete={() => remove(entry, index)} />
      {addHere(index + 1)}
    </div>)}
    <Library at={addAt} onChoose={add} onClose={() => setAddAt(null)} />
  </div>;
}
