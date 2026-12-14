"use client";
import { useId, useRef, useState } from "react";
import { PRACTICE_CHOICES, PRACTICE_STAGES, PRACTICE_WORDING, WORK_ROLES, roleContext } from "../../lib/equity-toolkit/practice";

const text = (key: string) => { const value = PRACTICE_WORDING[key]; return typeof value === "string" ? value : ""; };
const list = (key: string) => { const value = PRACTICE_WORDING[key]; return Array.isArray(value) ? value : []; };

/** A practice decision in five steps: choose an approach and see what it brings into view. Nothing is saved or sent. */
export function ToolkitPractice() {
  const prefix = useId();
  const stageHeading = useRef<HTMLHeadingElement>(null);
  const [stageIndex, setStageIndex] = useState(0);
  const [role, setRole] = useState("");
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [route, setRoute] = useState<"wording" | "journey">("wording");
  const stage = PRACTICE_STAGES[stageIndex];
  const selected = choices[stage];
  const changeStage = (index: number) => { setStageIndex(index); requestAnimationFrame(() => stageHeading.current?.focus()); };
  const steps = route === "wording"
    ? ["Rewrite the reminder", "Send through the existing channel", "Count reminders sent"]
    : ["Ask how people receive and understand the reminder", "Check the reply route and requested support", "Ask whether people could act and what remains difficult"];

  return <div id="toolkit-practice">
    <p className="meta">Optional practice · Five decisions in one example. The <a href="/r/dhs-equity-analysis-toolkit">full course</a> covers the six toolkit steps.</p>
    <div className="toolkit-controls">
      <label>Decision <select value={stageIndex} onChange={event => changeStage(Number(event.target.value))}>
        {PRACTICE_STAGES.map((id,i) => <option key={id} value={i}>{i+1}. {text(id+"Title")}</option>)}
      </select></label>
      <details className="toolkit-fold">
        <summary>{text("roleLabel")} (optional)</summary>
        <p>{text("roleIntro")}</p>
        <select aria-label={text("roleLabel")} value={role} onChange={event => setRole(event.target.value)}>
          <option value="">{text("noRoleLabel")}</option>
          {WORK_ROLES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
        <div role="status">{role && <p>{roleContext(role)}</p>}</div>
      </details>
    </div>
    <section id={`${prefix}-stage`} className="toolkit-stage" aria-label={`Practice step: ${text(`${stage}Title`)}`}>
      <h3 ref={stageHeading} tabIndex={-1}>{stageIndex + 1} of {PRACTICE_STAGES.length} · {text(stage+"Title")}</h3>
      <p>{text(stage+"Scenario")}</p>
      <details key={stage} className="toolkit-fold">
        <summary>What to look for</summary>
        <p>{text(stage+"Intro")}</p>
        <h4>{text("objectivesTitle")}</h4>
        <ul>{list(stage+"Objectives").map(objective => <li key={objective}>{objective}</li>)}</ul>
        <p className="meta">{text("scenarioNote")}</p>
      </details>
      <div className="toolkit-choice">
        {PRACTICE_CHOICES.map(choice => <button key={`${stage}-${choice}`} type="button" aria-pressed={selected === choice} aria-controls={`${prefix}-consequence`} onClick={() => setChoices(previous => ({ ...previous, [stage]: choice }))}>{text(`${stage}Choice${choice}`)}</button>)}
      </div>
      <div id={`${prefix}-consequence`} role="status" aria-live="polite">
        {selected ? <><h4>{text("consequenceTitle")}</h4><p>{text(`${stage}Consequence${selected}`)}</p></> : null}
      </div>
      {selected && <>
        <p className="meta">Choose another response to compare outcomes.</p>
        <details key={"work-"+stage} className="toolkit-fold"><summary>Apply this to my work</summary>
          <p>{text(stage+"DraftHelp")}</p>
        </details>
      </>}
      <div className="toolkit-pager">
        <button type="button" disabled={stageIndex === 0} onClick={() => changeStage(stageIndex - 1)}>{text("previousLabel")}</button>
        {stageIndex < PRACTICE_STAGES.length - 1
          ? <button type="button" onClick={() => changeStage(stageIndex + 1)}>Next decision →</button>
          : <button type="button" onClick={() => changeStage(0)}>Revisit decisions</button>}
      </div>
      {stageIndex === PRACTICE_STAGES.length - 1 && <div>
        <h4>What would you change at work?</h4>
        <p>Think of one person a delivery report could miss. Who will ask whether they could act on the reminder, and when will you review the answer?</p>
        <details className="toolkit-fold">
          <summary>Review my choices ({Object.keys(choices).length} of {PRACTICE_STAGES.length})</summary>
          {PRACTICE_STAGES.map((id,i) => <div key={id}>
            <h4>{text(id+"Title")}</h4>
            {choices[id] ? <><p>{text(id+"Choice"+choices[id])}</p><p>{text(id+"Consequence"+choices[id])}</p></> : <p>No response selected.</p>}
            <button type="button" onClick={() => changeStage(i)}>Revisit decision {i+1}</button>
          </div>)}
        </details>
        <a href="/learn/equity-toolkit">Choose a tool for your work</a>
      </div>}
    </section>

    <details className="toolkit-supporting toolkit-fold">
      <summary>Compare two ways to examine a reminder</summary>
      <p>A wording change and a review of the complete task answer different questions.</p>
      <div className="toolkit-choice" role="group" aria-label="Reminder review approaches">
        <button type="button" aria-pressed={route === "wording"} onClick={() => setRoute("wording")}>Review the wording</button>
        <button type="button" aria-pressed={route === "journey"} onClick={() => setRoute("journey")}>Review the whole task</button>
      </div>
      <div aria-live="polite"><ol>{steps.map(step => <li key={step}>{step}</li>)}</ol>
        <p>{route === "wording" ? "Clear wording can help. The number sent does not show whether people received, understood or could act on it." : "The wider review connects communication with a working response route and people's experience. Check missing perspectives before drawing conclusions."}</p></div>
    </details>
    <details className="toolkit-fold">
      <summary>Using this example in your work</summary>
      <p>{text("companionNote")}</p>
      <p>{text("culturalContext")}</p>
      <p className="meta">{text("authorityNote")}</p>
    </details>
  </div>;
}
