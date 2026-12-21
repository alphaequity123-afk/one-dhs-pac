// Vitest global setup: several tests read the served browser scripts in public/, so compile them from browser/ first
// (scripts/browser/build.mjs), as `npm run build` and `npm run dev` do.
import { compileBrowser } from "./build.mjs";

export default function setup() {
  compileBrowser();
}
