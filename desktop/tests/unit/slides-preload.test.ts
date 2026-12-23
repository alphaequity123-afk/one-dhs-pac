import { afterEach, describe, expect, it, vi } from "vitest";
import { CALLS, CHANNEL, EVENTS, GLOBAL } from "../../slides/shared/bridge";
import * as courseBuilder from "../../shared/bridge";

// Slide Builder's preload script is the only code that can reach Electron from its page's side. It gives Slide
// Builder's own page, at slide-builder://app and in the window itself, the listed calls and a way to listen. Any other
// page gets nothing at all: a page of Course Builder's, and the frames Slide Builder shows a slide and the preview in.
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
  await import("../../slides/preload/preload");
}
afterEach(() => vi.unstubAllGlobals());

describe("Slide Builder's preload script", () => {
  it("gives Slide Builder's page the listed calls and a way to listen, under its own name, and nothing more", async () => {
    await load("slide-builder:", "app");
    expect(Object.keys(exposed)).toEqual(["slideBuilderDesktop"]);
    expect(GLOBAL).toBe("slideBuilderDesktop");
    expect(Object.keys(exposed[GLOBAL]).sort()).toEqual([...CALLS, "listen"].sort());
    for (const value of Object.values(exposed[GLOBAL])) expect(typeof value).toBe("function");
  });

  it("sends each call on Slide Builder's own channel, with what it was given, and never on Course Builder's", async () => {
    await load("slide-builder:", "app");
    expect(await exposed[GLOBAL].slideOpen("abcd1234ef")).toBe("answered");
    await exposed[GLOBAL].slideAddChunk("0123456789abcdef0123456789abcdef", new Uint8Array([1]));
    expect(invoked).toEqual([["slide-builder:slideOpen", "abcd1234ef"], ["slide-builder:slideAddChunk", "0123456789abcdef0123456789abcdef", new Uint8Array([1])]]);
    expect(CHANNEL).not.toBe(courseBuilder.CHANNEL);
    expect(EVENTS).not.toBe(courseBuilder.EVENTS);
  });

  it("passes on what the main process says, without the event it arrived in, until told to stop", async () => {
    await load("slide-builder:", "app");
    const heard: unknown[] = [];
    const stop = exposed[GLOBAL].listen((event: unknown) => heard.push(event)) as () => void;
    expect([...listeners.keys()]).toEqual(["slide-builder:event"]);
    for (const hear of listeners.get(EVENTS)!) hear({ sender: "the ipc event, which the page must never be handed" }, { type: "about" });
    expect(heard).toEqual([{ type: "about" }]);
    stop();
    expect(listeners.get(EVENTS)!.size).toBe(0);
  });

  it("gives nothing to any other page: Course Builder's, a page from outside, or a frame inside Slide Builder's own page", async () => {
    for (const [protocol, hostname, top] of [["course-builder:", "app", true], ["https:", "app", true], ["slide-builder:", "other", true], ["file:", "", true], ["about:", "", true], ["blob:", "app", true], ["slide-builder:", "app", false]] as const) {
      await load(protocol, hostname, top);
      expect(Object.keys(exposed), `${protocol}//${hostname} top:${top}`).toEqual([]);
    }
  });
});
