import type { UnitId } from "../../lib/unit";
/**
 * Checks every file listed in original-media.json against its recorded fingerprint; throws on the first change.
 * `unit` is given for a built application: the files it does not serve must be absent there.
 */
export function verifyMedia(root: string, unit?: UnitId): void;
