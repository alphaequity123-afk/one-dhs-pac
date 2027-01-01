import { readFileSync } from "node:fs";
import vm from "node:vm";
import { compileSource } from "../../scripts/browser/build.mjs";
import type { RiseCourse } from "@/lib/courses/rise";

/**
 * The One DSD course's drawing code as a reader's browser runs it: browser/equity-toolkit-player/rise.ts with its types
 * removed exactly as they are for the page (scripts/browser/build.mjs), and the helpers it shares with the player's
 * app.ts (esc, player, band and what they use), taken from app.ts as written. It runs in its own context without a
 * page, so tests call the functions that build HTML or decide what happens; `extra` adds stand-ins for anything a test
 * needs from the page (setView, $, ...).
 */
export function loadRisePlayer(course: RiseCourse, extra: Record<string, unknown> = {}) {
  const app = compileSource(readFileSync("browser/equity-toolkit-player/app.ts", "utf8"), "app.ts");
  const rise = compileSource(readFileSync("browser/equity-toolkit-player/rise.ts", "utf8"), "rise.ts");
  /** One declaration of app.ts: a single line, or a function through its closing brace. */
  const take = (start: RegExp) => {
    const match = new RegExp(start.source + (start.source.startsWith("^function") ? "[\\s\\S]*?\\n\\}\\n" : ".*$"), "m").exec(app);
    if (!match) throw new Error(`app.ts no longer declares ${start.source}; update tests/helpers/rise-player.ts.`);
    return match[0];
  };
  const shared = [/^const site=/, /^const esc=/, /^const fmt=/, /^const lengthOf=/, /^const para=/, /^const routes/, /^const external=/, /^function player\(/, /^function band\(/].map(take);
  const context = vm.createContext({
    window: { RISE_COURSE: course },
    caseNode: null,
    state: { lesson: 1, clip: {}, positions: {}, completed: {}, answers: {}, mode: "full", brief: {}, speed: 1 },
    console,
    ...extra,
  });
  vm.runInContext(`'use strict';\n${shared.join("\n")}\n${rise}`, context, { filename: "rise.js" });
  // Function declarations become properties of the context's global object; call them from there.
  return context as unknown as Record<string, (...args: unknown[]) => unknown>;
}
