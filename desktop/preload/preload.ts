/**
 * The preload script: the one place the builder's page and the main process meet. It runs before the page, in the
 * page's sandbox, and gives the page the calls listed in shared/bridge.ts and nothing else: no Node, no Electron, no
 * way to name a channel of its own (expose.ts). The main process checks every call again (main/bridge.ts).
 */
import { CALLS, CHANNEL, EVENTS, GLOBAL, type BridgeEvent } from "../shared/bridge";
import { expose } from "./expose";

expose<BridgeEvent>({ scheme: "course-builder", calls: CALLS, channel: CHANNEL, events: EVENTS, global: GLOBAL });
