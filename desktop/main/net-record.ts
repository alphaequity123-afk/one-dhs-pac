/**
 * Reading the browser engine's own record of its network use (a net log). The self-check reads the record of its own
 * run (self-check.ts), and the end-to-end run reads the record of every run it starts (tests/e2e/harness.ts). Both must
 * find no request, no name looked up and no connection.
 *
 * Imports here carry their endings, so the end-to-end run can load this file with Node as it is.
 */
import { existsSync, readFileSync } from "node:fs";

export type NetRecord = {
  /** Every entry in the record. */
  events: number;
  /** The entries that are a request, a name looked up or a connection. */
  network: string[];
  /** Every address an entry names. */
  addresses: string[];
};

/** What an entry's name looks like when it means the network was used; anything else is the engine's housekeeping. */
const NETWORK = /URL_REQUEST|REQUEST_ALIVE|HOST_RESOLVER|DNS_TRANSACTION|DNS_OVER|SOCKET|CONNECT_JOB|TRANSPORT_CONNECT|SSL|TCP_|UDP_|HTTP_STREAM|HTTP_TRANSACTION|HTTP2_SESSION|QUIC_SESSION(?!_POOL)|PROXY|PAC_|WEBSOCKET|WEB_TRANSPORT|CERT_VERIFIER|NETWORK_QUALITY|DOWNLOAD/;

type Log = {
  constants: { logEventTypes: Record<string, number>; logSourceType: Record<string, number> };
  events: { type: number; source?: { type: number }; params?: Record<string, unknown> }[];
};

/**
 * What a net log's text holds. `network` is every event that is a request, a name looked up or a connection; what is
 * left is housekeeping the engine does with no network at all, such as noting that its cookie store exists.
 */
export function parseNetRecord(written: string): NetRecord {
  let text = written.trim();
  let log: Log;
  // A log the engine did not get to finish (a run that was stopped dead) has no closing brackets.
  try { log = JSON.parse(text) as Log; } catch { text = text.replace(/,\s*$/, ""); log = JSON.parse(`${text}]}`) as Log; }
  const names = Object.fromEntries(Object.entries(log.constants.logEventTypes).map(([name, id]) => [id, name]));
  const sources = Object.fromEntries(Object.entries(log.constants.logSourceType).map(([name, id]) => [id, name]));
  const network: string[] = [], addresses = new Set<string>();
  for (const event of log.events ?? []) {
    const name = `${names[event.type] ?? event.type} (${sources[event.source?.type ?? -1] ?? "?"})`;
    if (NETWORK.test(name)) network.push(name);
    for (const key of ["url", "host", "original_url", "group_id", "address"]) { const value = event.params?.[key]; if (typeof value === "string") addresses.add(value); }
  }
  return { events: (log.events ?? []).length, network, addresses: [...addresses] };
}

/** The net log at `path`, read. */
export function readNetRecord(path: string): NetRecord {
  if (!existsSync(path)) throw new Error(`No net log was written at ${path}.`);
  return parseNetRecord(readFileSync(path, "utf8"));
}
