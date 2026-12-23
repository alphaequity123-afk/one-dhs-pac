import { afterEach, describe, expect, it, vi } from "vitest";
import { CALLS, CHANNEL, EVENTS, GLOBAL } from "../../shared/bridge";

// The preload script is the only code that can reach Electron from the page's side. It gives the builder's own page
// the listed calls and a way to listen, and gives any other page, or a frame inside the page, nothing at all.
const exposed: Record<string, Record<string, (...args: unknown[]) => unknown>> = {};
const invoked: unknown[][] = [];
const listeners = new Map<string, Set<(...args: unknown[]) => void>>();
vi.mock("electron", () => ({
  contextBridge: { exposeInMainWorld: (name: string, value: Record<string, (...args: unknown[]) => unknown>) => { exposed[name] = value; } },
  ipcRenderer: {
    invoke: (...args: unknown[]) => { invoked.push(args); return Promise.resolve("answered"); },
    on: (channel: string, hear: (...args: unknown[]) => void) => { (listeners.get(channel) ?? listeners.set(channel, new Set()).get(channel)!).add(hear); },
    removeListener: (channel: string, hear: (...args: unknown[]) => void) => { listeners.get(channel)?.delete(hear); },
  },
}));

async function load(protocol: string, hostname: string, top = true) {
  for (const name of Object.keys(exposed)) delete exposed[name];
  invoked.length = 0; listeners.clear();
  vi.resetModules();
  const page: Record<string, unknown> = {};
  page.top = top ? page : {};
  vi.stubGlobal("window", page);
  vi.stubGlobal("location", { protocol, hostname });
  await import("../../preload/preload");
}
afterEach(() => vi.unstubAllGlobals());

describe("the preload script", () => {
  it("gives the builder's page the listed calls and a way to listen, and nothing more", async () => {
    await load("course-builder:", "app");
    expect(Object.keys(exposed)).toEqual([GLOBAL]);
    expect(Object.keys(exposed[GLOBAL]).sort()).toEqual([...CALLS, "listen"].sort());
    for (const value of Object.values(exposed[GLOBAL])) expect(typeof value).toBe("function");
  });

  it("sends each call to the main process on a channel of its own name, with what it was given", async () => {
    await load("course-builder:", "app");
    expect(await exposed[GLOBAL].get("course-a")).toBe("answered");
    await exposed[GLOBAL].putFile({ course: "course-a" }, new Uint8Array([1]));
    expect(invoked).toEqual([[`${CHANNEL}:get`, "course-a"], [`${CHANNEL}:putFile`, { course: "course-a" }, new Uint8Array([1])]]);
  });

  it("passes on what the main process says, without the event it arrived in, until told to stop", async () => {
    await load("course-builder:", "app");
    const heard: unknown[] = [];
    const stop = exposed[GLOBAL].listen((event: unknown) => heard.push(event)) as () => void;
    for (const hear of listeners.get(EVENTS)!) hear({ sender: "the ipc event, which the page must never be handed" }, { type: "about" });
    expect(heard).toEqual([{ type: "about" }]);
    stop();
    expect(listeners.get(EVENTS)!.size).toBe(0);
  });

  it("gives nothing to any other page, or to a frame inside the builder's page", async () => {
    for (const [protocol, hostname, top] of [["https:", "app", true], ["course-builder:", "other", true], ["file:", "", true], ["about:", "", true], ["blob:", "app", true], ["course-builder:", "app", false]] as const) {
      await load(protocol, hostname, top);
      expect(Object.keys(exposed), `${protocol}//${hostname} top:${top}`).toEqual([]);
    }
  });
});
