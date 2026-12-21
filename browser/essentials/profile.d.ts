// The part of the shared browser preference module (public/profile.js, typed in full by public/profile.d.ts) that
// app.ts loads at its public address, /profile.js (see "paths" in tsconfig.json). Declared here because
// public/profile.d.ts reaches into the server's lib/unit.ts.
type UnitId = "dsd" | "dhs";
export function isShared(unit?: UnitId): boolean;
export function onProfileChange(update: () => void, unit?: UnitId): () => void;
export function rememberPlace(unit: UnitId | undefined, path: string, title: string): boolean;
export function welcome(root: HTMLElement, unit?: UnitId): () => void;
