/**
 * Slide Builder's preload script: the one place its page and the main process meet. It gives the page at
 * slide-builder://app, in the window itself, the calls listed in slides/shared/bridge.ts and a way to listen, and
 * nothing else (preload/expose.ts, which Course Builder's preload script runs too). The pages Slide Builder shows in a
 * frame, a slide on the canvas and the preview, are given nothing. The main process checks every call again
 * (slides/main/bridge.ts).
 */
import { expose } from "../../preload/expose";
import { CALLS, CHANNEL, EVENTS, GLOBAL, SCHEME, type BridgeEvent } from "../shared/bridge";

expose<BridgeEvent>({ scheme: SCHEME, calls: CALLS, channel: CHANNEL, events: EVENTS, global: GLOBAL });
