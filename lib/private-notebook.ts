import type { UnitId } from "./unit";

/**
 * A person's journal: reflections, notes and practice drafts, kept only in this browser and encrypted at rest
 * (Web Crypto AES-GCM-256, IndexedDB). Nothing is asked of the person: no passphrase, no sign-in, no lock.
 * Each unit has its own key, made in this browser as a non-extractable CryptoKey and kept in IndexedDB as
 * that object, so no script, including ours, can ever read the key material out of it. Each record is also
 * bound to this site and unit. The journal opens for whoever uses this browser profile, which is why shared
 * devices keep no journal at all. Ported from the December 2026 private folio, with journal entries.
 */
export type EntryKind = "journal" | "reflection" | "draft";
export type JournalEntry = {
  id: string;
  kind: EntryKind;
  title: string;
  text: string;
  created: string;
  updated: string;
  from: { title: string; href: string } | null;
};
export type NotebookData = { entries: JournalEntry[]; advised: boolean };
export type Notebook = { readonly data: NotebookData; save(next: NotebookData): Promise<void> };

export const MAX_ENTRIES = 200;
export const MAX_ENTRY_TEXT = 20_000;
export const MAX_ENTRY_TITLE = 120;
export const ENTRY_KINDS: Record<EntryKind, string> = { journal: "Journal entry", reflection: "Reflection", draft: "Practice draft" };

// "legacy": a test journal from before December 21, 2026, sealed with a passphrase this version no longer asks for.
type ErrorCode = "unavailable" | "storage" | "exists" | "invalid" | "legacy" | "conflict";
export class NotebookError extends Error {
  constructor(readonly code: ErrorCode) {
    super(code);
    this.name = "NotebookError";
  }
}

export const blankNotebook = (): NotebookData => ({ entries: [], advised: false });

export function notebookStorageKey(unit: UnitId) {
  if (unit !== "dsd" && unit !== "dhs") throw new NotebookError("invalid");
  return `pac.journal.v1.${unit}`;
}
const DATABASE = "pac.journal";
const VERSION = 2;
const RECORDS = "notebooks";
const KEYS = "keys";

/** Whether this browser can keep an encrypted journal at all: Web Crypto in a secure context, and IndexedDB. */
export function notebookSupported() {
  try {
    return typeof window !== "undefined" && window.isSecureContext !== false && !!window.crypto?.subtle && !!window.indexedDB;
  } catch { return false; }
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let request: IDBOpenDBRequest;
    try { request = window.indexedDB.open(DATABASE, VERSION); }
    catch { return reject(new NotebookError("storage")); }
    let blocked = false;
    // Version 2 adds the key store. Version 1 records stay where they are, so an old one can be recognized.
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(RECORDS)) db.createObjectStore(RECORDS);
      if (!db.objectStoreNames.contains(KEYS)) db.createObjectStore(KEYS);
    };
    request.onerror = () => reject(new NotebookError("storage"));
    request.onblocked = () => { blocked = true; reject(new NotebookError("storage")); };
    request.onsuccess = () => blocked ? request.result.close() : resolve(request.result);
  });
}

/** Only an AES-GCM-256 key that can encrypt and decrypt and can never be exported. */
function journalKey(value: unknown): value is CryptoKey {
  if (typeof CryptoKey === "undefined" || !(value instanceof CryptoKey)) return false;
  const algorithm = value.algorithm as AesKeyAlgorithm;
  return value.type === "secret" && value.extractable === false && algorithm.name === "AES-GCM" && algorithm.length === 256 &&
    value.usages.includes("encrypt") && value.usages.includes("decrypt");
}

// IndexedDB serializes read/write transactions across tabs. localStorage alone can return
// stale values in a second tab, so its change marker never authorizes an overwrite.
// The sealed record and its key are read, and on creation written, in one transaction.
type Stored = { raw: string | null; key: unknown };
type Update = { expected: string | null; sealed: string; marker: string; key?: CryptoKey };
async function record(unit: UnitId, update?: Update): Promise<Stored> {
  const name = notebookStorageKey(unit);
  let db: IDBDatabase | undefined;
  try {
    db = await openDatabase();
    const tx = db.transaction([RECORDS, KEYS], update ? "readwrite" : "readonly");
    return await new Promise<Stored>((resolve, reject) => {
      const records = tx.objectStore(RECORDS);
      const keys = tx.objectStore(KEYS);
      let failure: ErrorCode = "storage";
      const found: Stored = { raw: null, key: undefined };
      tx.onabort = () => reject(new NotebookError(failure));
      tx.oncomplete = () => resolve(found);
      const read = records.get(name);
      read.onsuccess = () => {
        if (read.result !== undefined && typeof read.result !== "string") {
          failure = "invalid";
          return tx.abort();
        }
        found.raw = read.result ?? null;
        const readKey = keys.get(name);
        readKey.onsuccess = () => {
          found.key = readKey.result;
          if (!update) return;
          if (found.raw !== update.expected) {
            failure = update.expected === null ? "exists" : "conflict";
            return tx.abort();
          }
          // A new journal replaces any key left without a record; an existing journal keeps its key.
          if (update.key) keys.put(update.key, name);
          const write = records.put(update.sealed, name);
          write.onsuccess = () => {
            // Tell other tabs without copying any data. Abort when storage is denied.
            try { window.localStorage.setItem(name, update.marker); }
            catch { tx.abort(); }
          };
        };
      };
    });
  } catch (error) {
    if (error instanceof NotebookError) throw error;
    throw new NotebookError("storage");
  } finally { db?.close(); }
}

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function parse(text: string): unknown {
  try { return JSON.parse(text); }
  catch { throw new NotebookError("invalid"); }
}

const SITE_PATH = /^\/(?!\/)[A-Za-z0-9\-._~/]{0,200}$/;
const DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;
const ENTRY_FIELDS = ["id", "kind", "title", "text", "created", "updated", "from"];

/** Validate one entry from decrypted data or a downloaded copy before any of it reaches the page. */
export function validEntry(item: unknown): item is JournalEntry {
  if (!object(item) || Object.keys(item).length !== ENTRY_FIELDS.length || !ENTRY_FIELDS.every(field => field in item)) return false;
  const { id, kind, title, text, created, updated, from } = item;
  if (typeof id !== "string" || !/^[A-Za-z0-9-]{8,64}$/.test(id)) return false;
  if (typeof kind !== "string" || !Object.hasOwn(ENTRY_KINDS, kind)) return false;
  if (typeof title !== "string" || title.length > MAX_ENTRY_TITLE) return false;
  if (typeof text !== "string" || text.length > MAX_ENTRY_TEXT || (!text.trim() && !title.trim())) return false;
  if (typeof created !== "string" || !DATE.test(created) || typeof updated !== "string" || !DATE.test(updated)) return false;
  if (from !== null) {
    if (!object(from) || Object.keys(from).length !== 2 || typeof from.title !== "string" || !from.title.trim() ||
        from.title.length > 160 || typeof from.href !== "string" || !SITE_PATH.test(from.href)) return false;
  }
  return true;
}

// Validate decrypted JSON before exposing any data to the page.
function decode(text: string): NotebookData {
  const data = parse(text);
  if (!object(data) || Object.keys(data).length !== 2 || !Array.isArray(data.entries) || typeof data.advised !== "boolean" ||
      data.entries.length > MAX_ENTRIES) throw new NotebookError("invalid");
  const ids = new Set<string>();
  for (const item of data.entries) {
    if (!validEntry(item) || ids.has(item.id)) throw new NotebookError("invalid");
    ids.add(item.id);
  }
  return data as NotebookData;
}

function snapshot(data: NotebookData) {
  // Capture the full update synchronously, before encryption or queued writes.
  let text: string;
  try { text = JSON.stringify(data); }
  catch { throw new NotebookError("invalid"); }
  return { text, data: decode(text) };
}

function base64(bytes: Uint8Array) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(binary);
}

function bytes(value: unknown, length?: number) {
  if (typeof value !== "string") throw new NotebookError("invalid");
  let binary: string;
  try { binary = atob(value); }
  catch { throw new NotebookError("invalid"); }
  if ((length ? binary.length !== length : binary.length <= 16) || btoa(binary) !== value) throw new NotebookError("invalid");
  const result = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) result[i] = binary.charCodeAt(i);
  return result;
}

// v2 fixes the algorithm. Never accept an algorithm, key size or key material from the record itself.
// A v1 record is an older test journal sealed with a passphrase; it is recognized, never opened.
function envelope(raw: string) {
  const value = parse(raw);
  if (object(value) && value.v === 1) throw new NotebookError("legacy");
  if (!object(value) || Object.keys(value).length !== 3 || value.v !== 2) throw new NotebookError("invalid");
  return { iv: bytes(value.iv, 12), ciphertext: bytes(value.ciphertext) };
}

function params(unit: UnitId, iv: Uint8Array<ArrayBuffer>) {
  // Bind each record to this site and app, so a copied record cannot open somewhere else.
  const additionalData = new TextEncoder().encode(`${window.location.origin}/${notebookStorageKey(unit)}`);
  return { name: "AES-GCM", iv, additionalData, tagLength: 128 };
}

function random(size: number) {
  try { return window.crypto.getRandomValues(new Uint8Array(size)); }
  catch { throw new NotebookError("unavailable"); }
}

async function seal(unit: UnitId, key: CryptoKey, text: string) {
  // A fresh IV for every write.
  const iv = random(12);
  const clear = new TextEncoder().encode(text);
  try {
    const encrypted = await window.crypto.subtle.encrypt(params(unit, iv), key, clear);
    const marker = base64(iv);
    const sealed = JSON.stringify({ v: 2, iv: marker, ciphertext: base64(new Uint8Array(encrypted)) });
    return { sealed, marker };
  } catch { throw new NotebookError("unavailable"); }
  finally { clear.fill(0); }
}

function session(unit: UnitId, key: CryptoKey, raw: string, data: NotebookData): Notebook {
  let tail = Promise.resolve();
  return {
    get data() { return data; },
    async save(next) {
      const update = snapshot(next);
      const pending = tail.then(async () => {
        const encrypted = await seal(unit, key, update.text);
        await record(unit, { expected: raw, ...encrypted });
        raw = encrypted.sealed;
        data = update.data;
      });
      // Report each failure to its caller without blocking a later retry after a quota error.
      tail = pending.catch(() => {});
      return pending;
    },
  };
}

async function create(unit: UnitId, data: NotebookData) {
  const initial = snapshot(data);
  let key: CryptoKey;
  // extractable: false. The browser keeps the key material; script only ever holds a handle to it.
  try { key = await window.crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]); }
  catch { throw new NotebookError("unavailable"); }
  const encrypted = await seal(unit, key, initial.text);
  await record(unit, { expected: null, ...encrypted, key });
  return session(unit, key, encrypted.sealed, initial.data);
}

async function read(unit: UnitId, raw: string, key: unknown) {
  const { iv, ciphertext } = envelope(raw);
  if (!journalKey(key)) throw new NotebookError("invalid");
  let clear: Uint8Array;
  try { clear = new Uint8Array(await window.crypto.subtle.decrypt(params(unit, iv), key, ciphertext)); }
  catch { throw new NotebookError("invalid"); }
  try { return session(unit, key, raw, decode(new TextDecoder().decode(clear))); }
  finally { clear.fill(0); }
}

/**
 * Open this unit's journal, making a new, empty one the first time. Nothing is asked of the person.
 * Fails with "legacy" for an older passphrase test journal and "invalid" for a damaged one; neither is changed.
 */
export async function openNotebook(unit: UnitId, data: NotebookData = blankNotebook()): Promise<Notebook> {
  for (let attempt = 0; ; attempt++) {
    const { raw, key } = await record(unit);
    if (raw !== null) return read(unit, raw, key);
    try { return await create(unit, data); }
    catch (error) {
      // Another tab made the journal first: open that one.
      if (attempt === 0 && error instanceof NotebookError && error.code === "exists") continue;
      throw error;
    }
  }
}

/** Remove the journal and its key from this browser, whatever state it is in. Only after the person confirms. */
export async function removeNotebook(unit: UnitId) {
  const name = notebookStorageKey(unit);
  let db: IDBDatabase | undefined;
  try {
    db = await openDatabase();
    const tx = db.transaction([RECORDS, KEYS], "readwrite");
    await new Promise<void>((resolve, reject) => {
      tx.onabort = () => reject(new NotebookError("storage"));
      tx.oncomplete = () => resolve();
      tx.objectStore(RECORDS).delete(name);
      tx.objectStore(KEYS).delete(name);
    });
  } catch (error) {
    if (error instanceof NotebookError) throw error;
    throw new NotebookError("storage");
  } finally { db?.close(); }
  try { window.localStorage.removeItem(name); } catch { /* the journal is gone; other tabs notice on their next save */ }
}

function newId() {
  try { return globalThis.crypto.randomUUID(); }
  catch { return Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, "0")).join(""); }
}

export function makeEntry(input: { kind: EntryKind; title: string; text: string; from?: JournalEntry["from"] }, now = new Date()): JournalEntry {
  const at = now.toISOString();
  return {
    id: newId(),
    kind: input.kind,
    title: input.title.replace(/\s+/g, " ").trim().slice(0, MAX_ENTRY_TITLE),
    text: input.text.slice(0, MAX_ENTRY_TEXT),
    created: at,
    updated: at,
    from: input.from && SITE_PATH.test(input.from.href) && input.from.title.trim()
      ? { title: input.from.title.trim().slice(0, 160), href: input.from.href } : null,
  };
}

// A copy the person downloaded to keep: readable JSON, never encrypted, so they can open it anywhere.
export const COPY_KIND = "pac-journal-copy-v1";
export function journalCopy(unit: UnitId, data: NotebookData) {
  return JSON.stringify({ kind: COPY_KIND, unit, entries: data.entries }, null, 2);
}
/** Entries from a downloaded copy, validated one by one. Never replaces an entry that is already here. */
export function readJournalCopy(text: string, existing: NotebookData): { added: JournalEntry[]; skipped: number } {
  const value = parse(text);
  if (!object(value) || value.kind !== COPY_KIND || (value.unit !== "dsd" && value.unit !== "dhs") || !Array.isArray(value.entries) ||
      value.entries.length > MAX_ENTRIES) throw new NotebookError("invalid");
  const have = new Set(existing.entries.map(entry => entry.id));
  const added: JournalEntry[] = [];
  let skipped = 0;
  for (const item of value.entries) {
    if (!validEntry(item) || have.has(item.id)) { skipped++; continue; }
    have.add(item.id);
    added.push(item);
  }
  return { added, skipped };
}
