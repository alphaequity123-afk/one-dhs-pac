/**
 * What a program's preload script does, for Course Builder and for Slide Builder alike: it runs before the page, in
 * the page's sandbox, and gives the program's own page the listed calls and a way to listen, and nothing else: no
 * Node, no Electron, no way to name a channel of its own. Any other page, and a frame inside the program's own page,
 * is given nothing. The main process checks every call again.
 */
import { contextBridge, ipcRenderer } from "electron";

export type Exposed = { scheme: string; calls: readonly string[]; channel: string; events: string; global: string };

export function expose<Event>(program: Exposed) {
  if (!(location.protocol === `${program.scheme}:` && location.hostname === "app" && window.top === window)) return;
  const calls: Record<string, unknown> = {};
  for (const name of program.calls) calls[name] = (...args: unknown[]) => ipcRenderer.invoke(`${program.channel}:${name}`, ...args);
  calls.listen = (hear: (event: Event) => void) => {
    const pass = (_event: unknown, told: Event) => hear(told);
    ipcRenderer.on(program.events, pass);
    return () => { ipcRenderer.removeListener(program.events, pass); };
  };
  contextBridge.exposeInMainWorld(program.global, calls);
}
