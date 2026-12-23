import type { UnitId } from "../../lib/unit";
/** Files, or whole folders (ending in "/"), under public/ that One DSD serves and One DHS does not. */
export const ONE_DSD_ONLY: string[];
/** The file an application serves at an address ("essentials/style.css"), or null when it serves none there. */
export function publicFile(path: string, unit?: UnitId, base?: string): string | null;
/** Writes the folder one application serves. */
export function stagePublic(target: string, unit?: UnitId, base?: string): void;
