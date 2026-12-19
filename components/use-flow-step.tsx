"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import type { PlaceKind } from "@/public/places";

type Step = {
  kind: PlaceKind;
  position: number[] | null;
  detail: string;
  restore: (position: number[]) => void;
};
export type Activity = Step & { path: string };
const Register = createContext<((step: Activity | null) => void) | null>(null);
export const ActiveStep = createContext<Activity | null>(null);

export function FlowProvider({ children }: { children: ReactNode }) {
  const [step, setStep] = useState<Activity | null>(null);
  return <Register.Provider value={setStep}><ActiveStep.Provider value={step}>
    {children}
  </ActiveStep.Provider></Register.Provider>;
}

/** Supply only an authored title and position. Never pass answers or form contents. */
export function useFlowStep({ kind, position, detail, restore }: Step) {
  const publish = useContext(Register);
  const path = usePathname();
  const latest = useRef(restore);
  useEffect(() => { latest.current = restore; });
  const numbers = JSON.stringify(position);
  useEffect(() => {
    if (!publish) return;
    publish({ path, kind, detail, position: JSON.parse(numbers), restore: p => latest.current(p) });
    return () => publish(null);
  }, [publish, path, kind, numbers, detail]);
}
