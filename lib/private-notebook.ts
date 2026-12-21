import type { UnitId } from "./unit";

/**
 * A person's journal: reflections, notes and practice drafts, kept only in this browser and encrypted
 * with a passphrase that only the person knows (Web Crypto: PBKDF2-SHA-256, 600,000 rounds, AES-GCM-256).
 * The key is derived in memory when the journal opens and is never stored or sent. Lose the passphrase
 * and the journal cannot be opened by anyone, including us; the person is told so before they choose one.
 * Ported from the December 2026 private folio, with the folio's shape replaced by journal entries.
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

export const MIN_NOTEBOOK_PASSPHRASE = 15;
export const MAX_ENTRIES = 200;
export const MAX_ENTRY_TEXT = 20_000;
export const MAX_ENTRY_TITLE = 120;
export const ENTRY_KINDS: Record<EntryKind, string> = { journal: "Journal entry", reflection: "Reflection", draft: "Practice draft" };

type ErrorCode = "unavailable" | "storage" | "exists" | "missing" | "invalid" | "passphrase" | "unlock" | "conflict";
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

/** Whether this browser can keep an encrypted journal at all: Web Crypto in a secure context, and IndexedDB. */
export function notebookSupported() {
  try {
    return typeof window !== "undefined" && window.isSecureContext !== false && !!window.crypto?.subtle && !!window.indexedDB;
  } catch { return false; }
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let request: IDBOpenDBRequest;
    try { request = window.indexedDB.open(DATABASE, 1); }
    catch { return reject(new NotebookError("storage")); }
    let blocked = false;
    request.onupgradeneeded = () => request.result.createObjectStore("notebooks");
    request.onerror = () => reject(new NotebookError("storage"));
    request.onblocked = () => { blocked = true; reject(new NotebookError("storage")); };
    request.onsuccess = () => blocked ? request.result.close() : resolve(request.result);
  });
}

// IndexedDB serializes read/write transactions across tabs. localStorage alone can return
// stale values in a second tab, so its change marker never authorizes an overwrite.
type Update = { expected: string | null; sealed: string | null; marker: string };
async function record(unit: UnitId, update?: Update): Promise<string | null> {
  const name = notebookStorageKey(unit);
  let db: IDBDatabase | undefined;
  try {
    db = await openDatabase();
    const tx = db.transaction("notebooks", update ? "readwrite" : "readonly");
    return await new Promise<string | null>((resolve, reject) => {
      const store = tx.objectStore("notebooks");
      let failure: ErrorCode = "storage";
      let current: string | null = null;
      tx.onabort = () => reject(new NotebookError(failure));
      tx.oncomplete = () => resolve(current);
      const request = store.get(name);
      request.onsuccess = () => {
        if (request.result !== undefined && typeof request.result !== "string") {
          failure = "invalid";
          return tx.abort();
        }
        current = request.result ?? null;
        if (!update) return;
        if (current !== update.expected) {
          failure = update.expected === null ? "exists" : "conflict";
          return tx.abort();
        }
        const write = update.sealed === null ? store.delete(name) : store.put(update.sealed, name);
        write.onsuccess = () => {
          // Tell other tabs without copying any data. Abort when storage is denied.
          try {
            if (update.sealed === null) window.localStorage.removeItem(name);
            else window.localStorage.setItem(name, update.marker);
          } catch { if (update.sealed !== null) tx.abort(); }
        };
      };
    });
  } catch (error) {
    if (error instanceof NotebookError) throw error;
    throw new NotebookError("storage");
  } finally { db?.close(); }
}

export async function notebookExists(unit: UnitId) {
  return (await record(unit)) !== null;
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
  // Capture the full update synchronously, before derivation, encryption or queued writes.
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

// v1 fixes the algorithm and cost. Never accept a KDF, iteration count or key from storage.
function envelope(raw: string) {
  const value = parse(raw);
  if (!object(value) || Object.keys(value).length !== 4 || value.v !== 1) throw new NotebookError("invalid");
  return { salt: bytes(value.salt, 16), iv: bytes(value.iv, 12), ciphertext: bytes(value.ciphertext) };
}

export function passphraseProblem(passphrase: string) {
  // With the u flag, the class matches only unpaired surrogates, which cannot be encoded reliably.
  return typeof passphrase !== "string" || !passphrase.trim() || /[\uD800-\uDFFF]/u.test(passphrase) ||
    Array.from(passphrase).length < MIN_NOTEBOOK_PASSPHRASE;
}

async function derive(passphrase: string, salt: Uint8Array<ArrayBuffer>) {
  if (passphraseProblem(passphrase)) throw new NotebookError("passphrase");
  const secret = new TextEncoder().encode(passphrase.normalize("NFC"));
  try {
    const subtle = window.crypto.subtle;
    const material = await subtle.importKey("raw", secret, "PBKDF2", false, ["deriveKey"]);
    return await subtle.deriveKey(
      { name: "PBKDF2", salt, iterations: 600_000, hash: "SHA-256" }, material,
      { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"],
    );
  } catch { throw new NotebookError("unavailable"); }
  finally { secret.fill(0); }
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

async function seal(unit: UnitId, key: CryptoKey, salt: Uint8Array, text: string) {
  const iv = random(12);
  const clear = new TextEncoder().encode(text);
  try {
    const encrypted = await window.crypto.subtle.encrypt(params(unit, iv), key, clear);
    const marker = base64(iv);
    const sealed = JSON.stringify({ v: 1, salt: base64(salt), iv: marker, ciphertext: base64(new Uint8Array(encrypted)) });
    return { sealed, marker };
  } catch { throw new NotebookError("unavailable"); }
  finally { clear.fill(0); }
}

function session(unit: UnitId, key: CryptoKey, salt: Uint8Array, raw: string, data: NotebookData): Notebook {
  let tail = Promise.resolve();
  return {
    get data() { return data; },
    async save(next) {
      const update = snapshot(next);
      const pending = tail.then(async () => {
        const encrypted = await seal(unit, key, salt, update.text);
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

export async function createNotebook(unit: UnitId, passphrase: string, data: NotebookData = blankNotebook()): Promise<Notebook> {
  const initial = snapshot(data);
  const salt = random(16);
  const key = await derive(passphrase, salt);
  const encrypted = await seal(unit, key, salt, initial.text);
  await record(unit, { expected: null, ...encrypted });
  return session(unit, key, salt, encrypted.sealed, initial.data);
}

export async function unlockNotebook(unit: UnitId, passphrase: string): Promise<Notebook> {
  const raw = await record(unit);
  if (raw === null) throw new NotebookError("missing");
  const { salt, iv, ciphertext } = envelope(raw);
  const key = await derive(passphrase, salt);
  let clear: Uint8Array;
  try { clear = new Uint8Array(await window.crypto.subtle.decrypt(params(unit, iv), key, ciphertext)); }
  catch { throw new NotebookError("unlock"); }
  try {
    const data = decode(new TextDecoder().decode(clear));
    if (await record(unit) !== raw) throw new NotebookError("conflict");
    return session(unit, key, salt, raw, data);
  } finally { clear.fill(0); }
}

/** Remove the encrypted journal from this browser. Only after the person confirms; it cannot be undone. */
export async function removeNotebook(unit: UnitId) {
  const raw = await record(unit);
  if (raw === null) return;
  await record(unit, { expected: raw, sealed: null, marker: "" });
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
