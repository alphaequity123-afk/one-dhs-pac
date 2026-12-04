import { readFileSync } from "node:fs";
import type { ImportResource } from "../../scripts/kb/build-import.ts";
/** Keep source research separate from its attributed program interpretation. */
export function researchCompanionResources(): ImportResource[] {
 return JSON.parse(readFileSync(new URL("../../data/research-companions/ask-resources.json", import.meta.url), "utf8"));
}
