/**
 * Reading the browser engine's own record of its network use (a net log). The self-check reads the record of its own
 * run (self-check.ts), and the end-to-end run reads the record of every run it starts (tests/e2e/harness.ts). Both must
 * find no request, no search for a proxy, no name looked up and no connection.
 *
 * Imports here carry their endings, so the end-to-end run can load this file with Node as it is.
 */
import { existsSync, readFileSync } from "node:fs";

export type NetRecord = {
  /** Every entry in the record. */
  events: number;
  /** The entries that show the network was used or asked: a request, a search for a proxy, a name looked up, a connection. */
  network: string[];
  /** Every address an entry names. */
  addresses: string[];
};

/**
 * What an entry's name, or the name of what made it, looks like when it means the network was used or asked: a
 * request, a search for a proxy (the engine asking the network's address service or looking up the name "wpad"), a
 * name looked up, a socket or a connection. Anything else is the engine's housekeeping.
 */
const NETWORK = /URL_REQUEST|REQUEST_ALIVE|HOST_RESOLVER|DNS_TRANSACTION|DNS_OVER|SOCKET|CONNECT_JOB|TRANSPORT_CONNECT|SSL|TCP_|UDP_|HTTP_STREAM|HTTP_TRANSACTION|HTTP2_SESSION|QUIC_SESSION(?!_POOL)|PROXY|PAC_|WPAD|WEBSOCKET|WEB_TRANSPORT|CERT_VERIFIER|NETWORK_QUALITY|DOWNLOAD/;

/**
 * One entry is read by what it holds and not by its name: the engine's note of the proxy settings it was given.
 * Nothing is sent when that note is written. Settings that say to connect directly ask nothing of the network, so
 * that note is housekeeping. Any other settings (find a proxy, fetch a proxy script, use a proxy server) are what
 * send the engine looking, so that note counts, and the entry says what the settings were. A note with no settings
 * written in it proves nothing, so it counts too.
 */
const SETTINGS_NOTE = "PROXY_CONFIG_CHANGED";
/** Whether proxy settings say to connect directly. The engine writes nothing for that, or only where they came from. */
const direct = (settings: unknown) => !!settings && typeof settings === "object" && !Array.isArray(settings) && Object.keys(settings).every(key => key === "from_system");

type Log = {
  constants: { logEventTypes: Record<string, number>; logSourceType: Record<string, number> };
  events: { type: number; source?: { type: number }; params?: Record<string, unknown> }[];
};

/**
 * The log in the text. The engine writes it a line at a time: its names (`constants`), then `"events": [`, then one
 * entry to a line, then what it holds at the end (`polledData`). A run that was stopped dead leaves it cut off at any
 * of those places, so a log that is not whole is read by its lines: every entry that is whole is read, and only a
 * last line that was cut off part-way is left out. A log cut off before its names were written holds no entry at all.
 * An entry that cannot be read anywhere but at the end is not passed over: that is an error.
 */
function whole(text: string): Log {
  try { return JSON.parse(text) as Log; } catch { /* Not finished: read by its lines. */ }
  const lines = text.split("\n").map(line => line.trim()).filter(Boolean);
  const start = lines.findIndex(line => line.startsWith('"events"'));
  const none: Log = { constants: { logEventTypes: {}, logSourceType: {} }, events: [] };
  // Cut off before its names were all written: it is a net log, and no entry had been written yet.
  if (start < 0) { if (/^\{\s*"constants"\s*:/.test(text)) return none; throw new Error("The net log could not be read: it is not a net log."); }
  let constants: Log["constants"];
  try { constants = (JSON.parse(`${lines.slice(0, start).join("\n").replace(/,$/, "")}}`) as Log).constants; }
  catch { throw new Error("The net log could not be read: its list of names is not whole."); }
  const events: Log["events"] = [];
  for (let at = start + 1; at < lines.length; at++) {
    const line = lines[at];
    if (line.startsWith('"polledData"') || line === "}" || line === "]" || line === "],") break;
    // An entry ends with a comma; the last one ends with the bracket that closes the list.
    const last = /\}\],?$/.test(line);
    try { events.push(JSON.parse(line.replace(/\]?,?$/, "")) as Log["events"][number]); }
    catch { if (at === lines.length - 1) break; throw new Error(`The net log could not be read: entry ${at - start} is not whole.`); }
    if (last) break;
  }
  return { constants, events };
}

/**
 * What a net log's text holds. `network` is every entry that shows the network was used or asked (see NETWORK and
 * SETTINGS_NOTE above); what is left is housekeeping the engine does with no network at all, such as noting that its
 * cookie store exists or that it read the computer's list of name servers.
 */
export function parseNetRecord(written: string): NetRecord {
  const log = whole(written.trim());
  const names = Object.fromEntries(Object.entries(log.constants.logEventTypes).map(([name, id]) => [id, name]));
  const sources = Object.fromEntries(Object.entries(log.constants.logSourceType).map(([name, id]) => [id, name]));
  const network: string[] = [], addresses = new Set<string>();
  for (const event of log.events ?? []) {
    const kind = String(names[event.type] ?? event.type), name = `${kind} (${sources[event.source?.type ?? -1] ?? "?"})`;
    if (kind === SETTINGS_NOTE) {
      const settings = event.params?.new_config;
      if (!direct(settings)) network.push(`${name}: the settings were ${settings === undefined ? "not written down" : JSON.stringify(settings).slice(0, 300)}`);
    } else if (NETWORK.test(name)) network.push(name);
    for (const key of ["url", "host", "original_url", "group_id", "address"]) { const value = event.params?.[key]; if (typeof value === "string") addresses.add(value); }
  }
  return { events: (log.events ?? []).length, network, addresses: [...addresses] };
}

/** What each entry of one kind in the net log at `path` holds, in the order they were written. */
export function netRecordEntries(path: string, kind: string): Record<string, unknown>[] {
  if (!existsSync(path)) throw new Error(`No net log was written at ${path}.`);
  const log = whole(readFileSync(path, "utf8").trim());
  const id = log.constants.logEventTypes[kind];
  return (log.events ?? []).filter(event => event.type === id).map(event => event.params ?? {});
}

/** The net log at `path`, read. */
export function readNetRecord(path: string): NetRecord {
  if (!existsSync(path)) throw new Error(`No net log was written at ${path}.`);
  return parseNetRecord(readFileSync(path, "utf8"));
}
