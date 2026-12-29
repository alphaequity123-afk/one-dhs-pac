"use client";
import { useId, useRef, useState } from "react";
import { WhereThisFits } from "@/components/where-this-fits";
import { PRACTICE_CHOICES, PRACTICE_STAGES, PRACTICE_WORDING, WORK_ROLES, roleContext } from "@/lib/equity-toolkit/practice";

const text = (key: string) => { const value = PRACTICE_WORDING[key]; return typeof value === "string" ? value : ""; };
const list = (key: string) => { const value = PRACTICE_WORDING[key]; return Array.isArray(value) ? value : []; };

/** A practice decision in five steps: choose an approach and see what it brings into view. Nothing is saved or sent. */
export function ToolkitPractice({ dsd = false }: { dsd?: boolean }) {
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
    <h3 id={`${prefix}-role`}>{text("roleLabel")}</h3>
    <p>{text("roleIntro")}</p>
    <select aria-labelledby={`${prefix}-role`} value={role} onChange={event => setRole(event.target.value)} style={{ minHeight: 44, maxWidth: "100%" }}>
      <option value="">{text("noRoleLabel")}</option>
      {WORK_ROLES.map(([id, label]) => <option key={id} value={id}>{dsd && id === "leadership" ? "DSD Leadership Team" : dsd && id === "management" ? "DSD Management Team" : label}</option>)}
    </select>
    <div role="status" aria-live="polite">{role ? <p className="notice">{roleContext(role)}</p> : null}</div>

    <nav aria-label={text("stageNavLabel")} className="toolkit-steps">
      {PRACTICE_STAGES.map((id, index) => <button key={id} type="button" aria-current={index === stageIndex ? "step" : undefined} aria-controls={`${prefix}-stage`} onClick={() => changeStage(index)}>{index + 1}. {text(`${id}Title`)}</button>)}
    </nav>

    <section id={`${prefix}-stage`} className="toolkit-stage" aria-label={`Practice step: ${text(`${stage}Title`)}`}>
      <h3 ref={stageHeading} tabIndex={-1}>{text(`${stage}Title`)}</h3>
      <p>{text(`${stage}Intro`)}</p>
      <h4>{text("objectivesTitle")}</h4>
      <ul>{list(`${stage}Objectives`).map(objective => <li key={objective}>{objective}</li>)}</ul>
      <h4>{text("scenarioTitle")}</h4>
      <p className="meta">{text("scenarioNote")}</p>
      <p>{text(`${stage}Scenario`)}</p>
      <div className="toolkit-choice">
        {PRACTICE_CHOICES.map(choice => <button key={`${stage}-${choice}`} type="button" aria-pressed={selected === choice} aria-controls={`${prefix}-consequence`} onClick={() => setChoices(previous => ({ ...previous, [stage]: choice }))}>{text(`${stage}Choice${choice}`)}</button>)}
      </div>
      <div id={`${prefix}-consequence`} role="status" aria-live="polite">
        {selected ? <><h4>{text("consequenceTitle")}</h4><p>{text(`${stage}Consequence${selected}`)}</p></> : null}
      </div>
      <div className="toolkit-pager">
        <button type="button" disabled={stageIndex === 0} onClick={() => changeStage(stageIndex - 1)}>{text("previousLabel")}</button>
        <button type="button" disabled={stageIndex === PRACTICE_STAGES.length - 1} onClick={() => changeStage(stageIndex + 1)}>{text("nextLabel")}</button>
      </div>
      {stageIndex === PRACTICE_STAGES.length - 1 ? <WhereThisFits place="toolkit-practice" /> : null}
    </section>

    <details className="toolkit-supporting">
      <summary>Compare two ways to examine a reminder</summary>
      <p>A wording change and a review of the complete task answer different questions.</p>
      <div className="toolkit-choice" role="group" aria-label="Reminder review approaches">
        <button type="button" aria-pressed={route === "wording"} onClick={() => setRoute("wording")}>Review the wording</button>
        <button type="button" aria-pressed={route === "journey"} onClick={() => setRoute("journey")}>Review the whole task</button>
      </div>
      <div aria-live="polite"><ol>{steps.map(step => <li key={step}>{step}</li>)}</ol>
        <p>{route === "wording" ? "Clear wording can help. The number sent does not show whether people received, understood or could act on it." : "The wider review connects communication with a working response route and people's experience. Check missing perspectives before drawing conclusions."}</p></div>
    </details>
    <p>{text("culturalContext")}</p>
    <p className="meta">{text("authorityNote")}</p>
  </div>;
}
