/**
 * Slide Builder's page side of its bridge joined straight to the main process's side, as the program joins them,
 * without Electron in between: every call and answer is copied the way Electron copies them between processes (a
 * structured clone), every call runs the main process's own checks, and files are read back through the program's
 * own address handler. Slide Builder's tests of its bridge, its folder and its host all run on this.
 */
import { join } from "node:path";
import type { Files } from "../../main/atomic";
import type { Apart } from "../../main/move";
import { bridge, type Deps, type Windows } from "../../slides/main/bridge";
import { ORIGIN, respond } from "../../slides/main/scheme";
import type { Limits } from "../../slides/main/slide-files";
import { CALLS, CHANNEL, type BridgeEvent, type PageBridge } from "../../slides/shared/bridge";

export type Joined = ReturnType<typeof joined>;

export function joined(root: string, options: { windows?: Partial<Windows>; fs?: Files; app?: string; own?: string[]; aside?: string; last?: string; usual?: string; apart?: Apart; limits?: Limits; most?: number; waits?: number[] } = {}) {
  const usual = options.usual ?? root;
  let place = { path: root, usual: root === usual }, last = options.last, closed = 0, held = 0;
  const shown: string[] = [], asked: string[] = [];
  const answers: { save?: string; folder?: string; open?: string; courseFile?: string } = {};
  const windows: Windows = {
    save: async name => { asked.push(`save ${name}`); return answers.save; },
    folder: async title => { asked.push(`folder ${title}`); return answers.folder; },
    open: async kinds => { asked.push(`open ${kinds.join(" ")}`); return answers.open; },
    courseFile: async () => { asked.push("open a course file"); return answers.courseFile; },
    show: async folder => { shown.push(folder); },
    ...options.windows,
  };
  /** Course files chosen from the menu, by the word the page is told: each is handed over once, as the program does it. */
  const chosen = new Map<string, { path: string; name: string }>();
  const deps: Deps = {
    windows, fs: options.fs, limits: options.limits, most: options.most, waits: options.waits,
    app: options.app ?? join(root, "no-program-files"),
    chosen: token => { const found = chosen.get(token); chosen.delete(token); return found; },
    place: () => place,
    setPlace: async path => { place = { path, usual: path === usual }; },
    usualPath: () => usual,
    last: () => last,
    remember: async path => { last = path; },
    own: options.own, aside: options.aside ?? `${root}-own-data`,
    apart: options.apart ? () => options.apart! : undefined,
    about: { name: "Slide Builder", version: "0.1.0", parts: ["Electron 0", "Chromium 0"] },
    closeReady: () => { closed++; },
    closeHeld: () => { held++; },
  };
  const main = bridge(deps);
  const hearers = new Set<(event: BridgeEvent) => void>();
  const page = { listen: (hear: (event: BridgeEvent) => void) => { hearers.add(hear); return () => { hearers.delete(hear); }; } } as Record<string, unknown>;
  for (const name of CALLS) page[name] = async (...args: unknown[]) => {
    try { return structuredClone(await (main.calls[name] as (...values: unknown[]) => Promise<unknown>)(...structuredClone(args))); }
    // Electron hands the page an error's words with the call's name in front of them.
    catch (error) { throw new Error(`Error invoking remote method '${CHANNEL}:${name}': ${error instanceof Error ? `${error.name === "Refused" ? "Refused" : "Error"}: ${error.message}` : String(error)}`); }
  };
  /** Reads an address of the program as the page does: the whole answer, whatever its status. */
  const ask = (address: string, headers: Record<string, string> = {}) => respond(new Request(`${ORIGIN}${address}`, { headers }), { app: options.app ?? join(root, "no-program-files"), kept: main.kept });
  return {
    main, page: page as unknown as PageBridge, ask, answers, asked, shown, chosen,
    place: () => place, last: () => last, closed: () => closed, held: () => held,
    say: (event: BridgeEvent) => { for (const hear of hearers) hear(structuredClone(event)); },
  };
}

/** What Electron puts in front of a refusal's words; the page takes it off before it shows them. */
export const saidBy = (error: unknown) => (error instanceof Error ? error.message : String(error)).replace(/^Error invoking remote method '[^']+': (?:Refused|Error): /, "");
