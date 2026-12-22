"use client";

/**
 * A practice question's fields in the Properties tab: the question, each choice with its words, whether it fits and
 * its feedback, or the groups and statements of a sorting question. Practice is optional for learners and never
 * scored, so there are no fields for points, tries or pass marks.
 */
import { WORDS } from "@/lib/slides/builder-words";
import type { QuestionEdit } from "@/lib/slides/draft";
import type { SlideObject } from "@/lib/slides/schema";
import type { EditorApi } from "./context";
import { CheckField, SelectField, TextField } from "./fields";

const P = WORDS.practice;
type QuestionObject = Extract<SlideObject, { kind: "question" }>;

export function QuestionFields({ api, object }: { api: EditorApi; object: QuestionObject }) {
  const { slide, change, typed, done } = api;
  const q = object.question;
  const edit = (next: QuestionEdit) => change({ do: "question", slide: slide.id, object: object.id, edit: next });
  const type = (next: QuestionEdit, field: string) => typed({ do: "question", slide: slide.id, object: object.id, edit: next }, `${field}:${object.id}`);
  const row = (label: string, index: number, count: number, up: () => void, down: () => void, remove: () => void, removeWord: string) => <div className="sb-row">
    <button type="button" className="sb-button sb-small" aria-disabled={index === 0 || undefined} aria-label={`${P.moveUp}: ${label}`} onClick={() => { if (index > 0) up(); }}>{P.moveUp}</button>
    <button type="button" className="sb-button sb-small" aria-disabled={index === count - 1 || undefined} aria-label={`${P.moveDown}: ${label}`} onClick={() => { if (index < count - 1) down(); }}>{P.moveDown}</button>
    <button type="button" className="sb-button sb-small" onClick={remove}>{removeWord}</button>
  </div>;
  return <>
    <p className="sb-help">{P.lead}</p>
    <TextField label={P.prompt} value={q.prompt} multiline rows={2} required field="prompt" onType={text => type({ op: "prompt", text }, "prompt")} onDone={done} />
    {q.type !== "sort" ? <>
      <SelectField label={P.type} value={q.type} options={[{ value: "choose-one", label: P.types["choose-one"] }, { value: "choose-all", label: P.types["choose-all"] }]}
        onChoose={next => edit({ op: "type", type: next })} />
      {q.choices.map((choice, index) => <fieldset className="sb-group" key={choice.id}>
        <legend>{P.choice(index + 1)}</legend>
        <TextField label={P.words} value={choice.text} required field={`choice-text:${choice.id}`} onType={text => type({ op: "choice", choice: choice.id, text }, `choice-text:${choice.id}`)} onDone={done} />
        <CheckField label={P.fits} checked={Boolean(choice.fits)} onToggle={fits => edit({ op: "choice", choice: choice.id, fits })} />
        <TextField label={P.feedback} value={choice.feedback} multiline rows={2} required help={P.feedbackHelp} field={`choice-feedback:${choice.id}`}
          onType={feedback => type({ op: "choice", choice: choice.id, feedback }, `choice-feedback:${choice.id}`)} onDone={done} />
        {row(P.choice(index + 1), index, q.choices.length,
          () => edit({ op: "move-choice", choice: choice.id, by: -1 }), () => edit({ op: "move-choice", choice: choice.id, by: 1 }),
          () => edit({ op: "remove-choice", choice: choice.id }), P.removeChoice)}
      </fieldset>)}
      <button type="button" className="sb-button" onClick={() => edit({ op: "add-choice" })}>{P.addChoice}</button>
      <CheckField label={P.shuffle} checked={Boolean(q.shuffle)} onToggle={on => edit({ op: "shuffle", on })} />
      {q.type === "choose-all" ? <CheckField label={P.sayHowMany} checked={Boolean(q.sayHowMany)} onToggle={on => edit({ op: "say-how-many", on })} /> : null}
    </> : <>
      <fieldset className="sb-group">
        <legend>{P.groups}</legend>
        {q.groups.map((group, index) => <div key={group.id}>
          <TextField label={P.group(index + 1)} value={group.name} required field={`group:${group.id}`} onType={name => type({ op: "group", group: group.id, name }, `group:${group.id}`)} onDone={done} />
          <button type="button" className="sb-button sb-small" aria-label={`${P.removeGroup}: ${group.name}`} onClick={() => edit({ op: "remove-group", group: group.id })}>{P.removeGroup}</button>
        </div>)}
        <button type="button" className="sb-button" onClick={() => edit({ op: "add-group" })}>{P.addGroup}</button>
      </fieldset>
      <fieldset className="sb-group">
        <legend>{P.items}</legend>
        {q.items.map((item, index) => <fieldset className="sb-group" key={item.id}>
          <legend>{P.item(index + 1)}</legend>
          <TextField label={P.words} value={item.text} required field={`item-text:${item.id}`} onType={text => type({ op: "item", item: item.id, text }, `item-text:${item.id}`)} onDone={done} />
          <SelectField label={P.belongsIn} value={item.group} options={q.groups.map(group => ({ value: group.id, label: group.name }))}
            onChoose={group => edit({ op: "item", item: item.id, group })} />
          <TextField label={P.itemFeedback} value={item.feedback ?? ""} multiline rows={2}
            onType={feedback => type({ op: "item", item: item.id, feedback: feedback.trim() ? feedback : null }, `item-feedback:${item.id}`)} onDone={done} />
          {row(P.item(index + 1), index, q.items.length,
            () => edit({ op: "move-item", item: item.id, by: -1 }), () => edit({ op: "move-item", item: item.id, by: 1 }),
            () => edit({ op: "remove-item", item: item.id }), P.removeItem)}
        </fieldset>)}
        <button type="button" className="sb-button" onClick={() => edit({ op: "add-item" })}>{P.addItem}</button>
      </fieldset>
    </>}
  </>;
}
