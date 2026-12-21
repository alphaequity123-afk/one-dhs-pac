import { DECISION_KINDS, DECISION_LABELS, DEFAULT_DECISION } from "../equity-toolkit/routing.ts";
import { START_DECISION_COPY as COPY } from "../equity-toolkit/start-decision-copy.ts";
import { programsByArea } from "../workforce/programs.ts";
import { JOB_FAMILIES } from "../workforce/matrix.ts";
import type { View } from "./content.ts";

/**
 * "Start from a decision" on the One DSD compact Your work page (docs/MAPPING.md). The compact page is the same for
 * everyone, so it carries only the form; submitting it opens /work with the choices in the address, where the full
 * page shows the result card (components/equity-toolkit/starting-point.tsx). A plain GET form: no script needed.
 */
export function startDecision(view: View, esc: (value: string) => string, action: string) {
  if (view !== "work") return "";
  const option = (value: string, label: string, selected = false) => `<option value="${esc(value)}"${selected ? " selected" : ""}>${esc(label)}</option>`;
  const programs = programsByArea(["dsd", "adsa"])
    .map(a => `<optgroup label="${esc(a.title)}">${a.programs.map(p => option(p.id, p.name)).join("")}</optgroup>`).join("");
  return `<section class="section start-decision" id="start-decision" aria-labelledby="start-decision-title"><h2 id="start-decision-title">${esc(COPY.title)}</h2>
 <p>${esc(COPY.lead)}</p>
 <form method="get" action="${esc(action)}#start-decision">
 <label for="start-decision-kind">${esc(COPY.decisionLabel)}</label><select id="start-decision-kind" name="decision">${DECISION_KINDS.map(k => option(k.id, DECISION_LABELS[k.id] ?? k.title, k.id === DEFAULT_DECISION)).join("")}</select>
 <label for="start-decision-family">${esc(COPY.familyLabel)}</label><select id="start-decision-family" name="family">${option("", COPY.anyRole, true)}${JOB_FAMILIES.map(f => option(f.id, f.title)).join("")}</select>
 <details><summary>${esc(COPY.moreSummary)}</summary>
 <label for="start-decision-program">${esc(COPY.programLabel)}</label><select id="start-decision-program" name="program">${option("", COPY.noProgram, true)}${programs}</select>
 <fieldset><legend>${esc(COPY.fullLegend)}</legend><label><input type="checkbox" name="full" value="1"> ${esc(COPY.fullLabel)}</label></fieldset></details>
 <p><button class="primary" type="submit">${esc(COPY.submit)}</button></p><p class="note">${esc(COPY.privacy)}</p></form></section>`;
}
