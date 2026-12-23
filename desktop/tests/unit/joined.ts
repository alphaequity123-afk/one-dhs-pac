/**
 * The page's side of the bridge joined straight to the main process's side, as the application joins them, without
 * Electron in between: every call and answer is copied the way Electron copies them between processes (a structured
 * clone), every call runs the main process's own checks, and files are read back through the application's own
 * address handler. The tests of the store, the bridge and the host all run on this.
 */
import { join } from "node:path";
import { bridge, type Deps, type Windows } from "../../main/bridge";
import { respond } from "../../main/scheme";
import { desktopHost, folderStore, type Read } from "../../renderer/host";
import { CALLS, type BridgeEvent, type PageBridge } from "../../shared/bridge";
import type { Files } from "../../main/atomic";

export type Joined = ReturnType<typeof joined>;

export function joined(root: string, options: { windows?: Partial<Windows>; fs?: Files; app?: string; own?: string[]; aside?: string; last?: string; usual?: string } = {}) {
  const usual = options.usual ?? root;
  let place = { path: root, usual: root === usual }, last = options.last, held = 0;
  const shown: string[] = [], asked: string[] = [];
  const answers: { save?: string; folder?: string } = {};
  const windows: Windows = {
    save: async name => { asked.push(`save ${name}`); return answers.save; },
    folder: async title => { asked.push(`folder ${title}`); return answers.folder; },
    show: async folder => { shown.push(folder); },
    ...options.windows,
  };
  let closed = 0;
  const deps: Deps = {
    windows, fs: options.fs,
    place: () => place,
    setPlace: async path => { place = { path, usual: path === usual }; },
    usualPath: () => usual,
    last: () => last,
    remember: async path => { last = path; },
    own: options.own, aside: options.aside,
    about: { name: "Course Builder", version: "0.1.0", parts: ["Electron 0", "Chromium 0"] },
    closeReady: () => { closed++; },
    closeHeld: () => { held++; },
  };
  const main = bridge(deps);
  const hearers = new Set<(event: BridgeEvent) => void>();
  const page = { listen: (hear: (event: BridgeEvent) => void) => { hearers.add(hear); return () => { hearers.delete(hear); }; } } as Record<string, unknown>;
  for (const name of CALLS) page[name] = async (...args: unknown[]) => {
    try { return structuredClone(await (main.calls[name] as (...values: unknown[]) => Promise<unknown>)(...structuredClone(args))); }
    // Electron hands the page an error's words with the call's name in front of them.
    catch (error) { throw new Error(`Error invoking remote method 'course-builder:${name}': ${error instanceof Error ? `${error.name === "Refused" ? "Refused" : "Error"}: ${error.message}` : String(error)}`); }
  };
  const chosen = new Map<string, { path: string; name: string }>();
  const read: Read = async address => {
    const response = await respond(new Request(`course-builder://app${address}`), { app: options.app ?? join(root, "no-application-files"), kept: main.kept, chosen: token => { const found = chosen.get(token); chosen.delete(token); return found; } });
    if (!response.ok) throw new Error(`${address} gave ${response.status}`);
    return response.blob();
  };
  const bridgeOnPage = page as unknown as PageBridge;
  return {
    main, page: bridgeOnPage, read, answers, asked, shown, chosen,
    store: folderStore(bridgeOnPage, read),
    host: desktopHost(bridgeOnPage, read),
    place: () => place,
    closed: () => closed,
    held: () => held,
    last: () => last,
    send: (event: BridgeEvent) => { for (const hear of hearers) hear(event); },
  };
}
