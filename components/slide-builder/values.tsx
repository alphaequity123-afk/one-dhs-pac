"use client";

/**
 * The Values tab: the course's values, each with its name, its kind, its start value and the places it is used, and
 * the values the player keeps itself. Text shows a value with {{Value name}}; buttons set, add to and switch them.
 * Values last for one visit: the player starts each visit from the start values and keeps them nowhere.
 */
import { useId, useState } from "react";
import { VALUE_KIND_NAMES, WORDS } from "@/lib/slides/builder-words";
import { BUILT_IN_VALUES } from "@/lib/slides/ids";
import { valueUses } from "@/lib/slides/rules";
import type { Value } from "@/lib/slides/schema";
import { ScalarField } from "./actions";
import type { EditorApi } from "./context";
import { Problem, TextField } from "./fields";

const V = WORDS.values;
const KINDS = Object.keys(VALUE_KIND_NAMES) as Value["type"][];

export function Values({ api }: { api: EditorApi }) {
  const { course, change } = api;
  const [kind, setKind] = useState<Value["type"]>("yes-no");
  const kindId = useId(), builtInId = useId();
  return <div>
    <h3>{V.heading}</h3>
    <p className="sb-help">{V.lead}</p>
    {!course.values.length ? <p>{V.none}</p> : null}
    {course.values.map(value => <ValueFields key={value.id} api={api} value={value} />)}
    <div className="sb-add">
      <div className="sb-field">
        <label htmlFor={kindId}>{V.addKind}</label>
        <select id={kindId} value={kind} onChange={event => setKind(event.target.value as Value["type"])}>
          {KINDS.map(entry => <option key={entry} value={entry}>{VALUE_KIND_NAMES[entry]}</option>)}
        </select>
      </div>
      <button type="button" className="sb-button is-primary" onClick={() => change({ do: "add-value", type: kind })}>{V.add}</button>
    </div>
    <h4 id={builtInId}>{V.builtIn}</h4>
    <p className="sb-help">{V.builtInLead}</p>
    <ul className="sb-plain-list" aria-labelledby={builtInId}>
      {Object.values(BUILT_IN_VALUES).map(name => <li key={name}>{`{{${name}}}`}</li>)}
    </ul>
  </div>;
}

function ValueFields({ api, value }: { api: EditorApi; value: Value }) {
  const { course, change, typed, done } = api;
  const usedId = useId(), problemId = useId();
  const [problem, setProblem] = useState<string | null>(null);
  const uses = valueUses(course, value.id);
  return <fieldset className="sb-group sb-value">
    <legend>{value.name}</legend>
    <TextField label={V.name} value={value.name} required onType={name => typed({ do: "edit-value", value: value.id, name }, `value-name:${value.id}`)} onDone={done} />
    <p className="sb-help">{V.kindIs(VALUE_KIND_NAMES[value.type])}</p>
    <ScalarField label={V.start} type={value.type} value={value.start} field={`value-start:${value.id}`}
      commit={start => change({ do: "edit-value", value: value.id, start })}
      type_={(start, field) => typed({ do: "edit-value", value: value.id, start }, field)} done={done} />
    <h4 id={usedId}>{V.usedIn}</h4>
    {uses.length ? <ul className="sb-plain-list" aria-labelledby={usedId}>
      {uses.map((use, n) => <li key={n}><button type="button" className="sb-link-button" onClick={() => { api.openSlide(use.slide); api.select([use.object]); }}>{use.words}</button></li>)}
    </ul> : <p>{V.notUsed}</p>}
    <button type="button" className="sb-button" aria-describedby={problem ? problemId : undefined}
      onClick={() => setProblem(change({ do: "remove-value", value: value.id }))}>{V.remove}</button>
    <Problem id={problemId} text={problem} />
  </fieldset>;
}
