/**
 * The preload script: the one place the builder's page and the main process meet. It runs before the page, in the
 * page's sandbox, and gives the page the calls listed in shared/bridge.ts and nothing else: no Node, no Electron, no
 * way to name a channel of its own. The main process checks every call again (main/bridge.ts).
 */
import { contextBridge, ipcRenderer } from "electron";
import { CALLS, CHANNEL, EVENTS, GLOBAL, type BridgeEvent } from "../shared/bridge";

if (location.protocol === "course-builder:" && location.hostname === "app" && window.top === window) {
  const calls: Record<string, unknown> = {};
  for (const name of CALLS) calls[name] = (...args: unknown[]) => ipcRenderer.invoke(`${CHANNEL}:${name}`, ...args);
  calls.listen = (hear: (event: BridgeEvent) => void) => {
    const pass = (_event: unknown, told: BridgeEvent) => hear(told);
    ipcRenderer.on(EVENTS, pass);
    return () => { ipcRenderer.removeListener(EVENTS, pass); };
  };
  contextBridge.exposeInMainWorld(GLOBAL, calls);
}
