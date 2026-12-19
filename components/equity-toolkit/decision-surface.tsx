import { useId, type Ref } from "react";
import { PRACTICE_CHOICES, PRACTICE_STAGES, PRACTICE_WORDING } from "../../lib/equity-toolkit/practice";

const text = (key: string) => String(PRACTICE_WORDING[key] ?? "");
export type Choice = typeof PRACTICE_CHOICES[number];

/** A single set of controls for solo practice, the live model and guided attempts. */
export function DecisionSurface({ index, selected, onChoose, heading, cue, independent }: {
  index: number;
  selected?: string;
  onChoose?: (choice: Choice) => void;
  heading?: Ref<HTMLHeadingElement>;
  cue?: "scenario" | "choice" | "result";
  independent?: boolean;
}) {
  const prefix = useId();
  const stage = PRACTICE_STAGES[index];
  const objectives = PRACTICE_WORDING[stage+"Objectives"];
  return <>
    <h3 ref={heading} tabIndex={-1}>{index + 1} of {PRACTICE_STAGES.length} · {text(stage+"Title")}</h3>
    <p data-point={cue === "scenario" ? "scenario" : undefined}>{text(stage+"Scenario")}</p>
    {!cue && !independent && <details key={stage} className="toolkit-fold">
      <summary>What to look for</summary>
      <p>{text(stage+"Intro")}</p>
      <h4>{text("objectivesTitle")}</h4>
      <ul>{Array.isArray(objectives) && objectives.map(objective => <li key={objective}>{objective}</li>)}</ul>
      <p className="meta">{text("scenarioNote")}</p>
    </details>}
    <div className="toolkit-choice" role="group" aria-label={text(stage+"Title")}>
      {PRACTICE_CHOICES.map(choice => <button type="button" key={stage+choice}
        disabled={!onChoose} aria-pressed={selected === choice}
        aria-controls={prefix+"-consequence"}
        data-point={cue === "choice" && choice === "b" ? "choice" : undefined}
        onClick={() => onChoose?.(choice)}>
        {cue === "choice" && choice === "b" && <strong>Watch here · </strong>}
        {text(stage+"Choice"+choice)}
      </button>)}
    </div>
    <div id={prefix+"-consequence"} role="status" aria-live="polite" data-point={cue === "result" ? "result" : undefined}>
      {selected && <><h4>{text("consequenceTitle")}</h4><p>{text(stage+"Consequence"+selected)}</p></>}
    </div>
  </>;
}
