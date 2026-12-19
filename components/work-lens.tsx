"use client";
import { useWorkspaceStorage } from "./use-workspace-storage";
import { createContext, useContext, useEffect, useId, useState, type ReactNode } from "react";
import { JOB_FAMILIES } from "@/lib/workforce/matrix";
import { familyFromCookieHeader, parseFamily } from "@/lib/workforce/family";
import { PROGRAMS } from "@/lib/staff-decisions";
import type { UnitId } from "@/lib/unit";

type Lens = { family: string; program: string };
const empty = { family: "", program: "" };
const Context = createContext({ practice: false, ready: false, lens: empty, unit: "dhs" as UnitId, change: (_lens: Lens) => {} });
export const useWorkLens = () => useContext(Context);
export function WorkLensProvider({ unit, children }: { unit: UnitId; children: ReactNode }) {
  const [lens, setLens] = useState<Lens>(empty);
  const [ready, setReady] = useState(false);
  const key = "work-lens-" + unit;
  const storage = useWorkspaceStorage("session");
  useEffect(() => {
    const initial = { ...empty, family: familyFromCookieHeader(document.cookie) ?? "" };
    try {
      const raw = storage.getItem(key);
      if (raw) {
        const stored = JSON.parse(raw);
        initial.family = parseFamily(stored?.family) ?? "";
        initial.program = typeof stored?.program === "string" ? stored.program.slice(0, 100) : "";
      }
    } catch { /* Context remains available when storage is disabled. */ }
    setLens(initial); setReady(true);
  }, [key, storage]);
  function change(value: Lens) {
    setLens(value);
    try { storage.setItem(key, JSON.stringify(value)); } catch { /* This page still uses the choice. */ }
  }
  return <Context.Provider value={{ practice: false, ready, lens, unit, change }}>{children}</Context.Provider>;
}
export function ScenarioLens({ family, program, children }: { family: string; program: string; children: ReactNode }) {
  const { unit } = useWorkLens();
  const [lens, change] = useState<Lens>({ family, program });
  return <Context.Provider value={{ practice: true, ready: true, lens, unit, change }}>{children}</Context.Provider>;
}
export function WorkLens() {
  const { lens, unit, change, practice } = useWorkLens();
  const id = useId();
  return <fieldset className="work-lens"><legend>What kind of work do you do? <small>(optional)</small></legend>
    <div><label>Job family<select value={lens.family} onChange={e => change({ ...lens, family: e.target.value })}>
      <option value="">All staff</option>{JOB_FAMILIES.map(f => <option key={f.id} value={f.id}>{f.title}</option>)}
    </select></label>
    <label>Program or service<input list={id} maxLength={100} value={lens.program} placeholder="Across programs" onChange={e => change({ ...lens, program: e.target.value })} /></label>
    <datalist id={id}>{PROGRAMS[unit].map(name => <option key={name} value={name} />)}</datalist></div>
    <small>{practice ? "Try a different role or program to see how it might change the advice." : "Ask uses these choices to tailor the answer. You can change them in this tab before each question."}</small>
  </fieldset>;
}
