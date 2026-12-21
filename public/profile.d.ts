import type { UnitId } from "../lib/unit";
type Preference = { mode: "new" | "personal" | "shared" | "skip" | "blocked"; name: string; automatic: boolean; tips: boolean };
export function profile(unit?: UnitId): Preference;
export function isShared(unit?: UnitId): boolean;
export function onProfileChange(update: () => void): () => void;
export function setProfile(unit: UnitId, next: Partial<Preference>): boolean;
export function welcome(root: HTMLElement, unit: UnitId): () => void;
