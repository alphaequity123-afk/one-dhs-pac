import type { UnitId } from "./unit";
import type { FolioEntry } from "./consultative/work-packets";
import type { ProgramReflection } from "./consultative/living-program";

export type NotebookData = { folio: FolioEntry[]; reflections: Record<string, ProgramReflection> };
export type Notebook = { readonly data: NotebookData; save(next: NotebookData): Promise<void> };
export const MIN_NOTEBOOK_PASSPHRASE = 15;

type ErrorCode = "unavailable" | "storage" | "exists" | "missing" | "invalid" | "passphrase" | "unlock" | "conflict";
export class NotebookError extends Error {
  constructor(readonly code: ErrorCode) {
    super(code);
    this.name = "NotebookError";
  }
}

export function notebookStorageKey(unit: UnitId) {
  if (unit !== "dsd" && unit !== "dhs") throw new NotebookError("invalid");
  return `pac.privateNotebook.v1.${unit}`;
}

/** Synchronous hint only. notebookExists checks the actual record, including after a marker was cleared. */
export function hasNotebook(unit: UnitId) {
  const name = notebookStorageKey(unit);
  try { return window.localStorage.getItem(name) !== null; }
  catch { throw new NotebookError("storage"); }
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open("pac.privateNotebook", 1);
    let blocked = false;
    request.onupgradeneeded = () => request.result.createObjectStore("notebooks");
    request.onerror = () => reject(new NotebookError("storage"));
    request.onblocked = () => { blocked = true; reject(new NotebookError("storage")); };
    request.onsuccess = () => blocked ? request.result.close() : resolve(request.result);
  });
}

// IndexedDB serializes read/write transactions across tabs. localStorage alone can return
// stale values in a second renderer, so its change marker never authorizes an overwrite.
type Update = { expected: string | null; sealed: string; marker: string };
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
        const put = store.put(update.sealed, name);
        put.onsuccess = () => {
          // Signal other tabs without duplicating data. Abort on denied storage.
          try { window.localStorage.setItem(name, update.marker); }
          catch { tx.abort(); }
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

const packetIds: Record<FolioEntry["packetId"], true> = {
  "meeting-access": true, "plain-language-notice": true, "hard-conversation": true,
  "policy-walkthrough": true, "legislative-bill-analysis": true, "community-listening": true,
  "learning-lab-kit": true, "intercultural-encounter": true,
};
const statuses: Record<FolioEntry["status"], true> = {
  Open: true, "In progress": true, "Follow-up due": true, Completed: true,
};
const levels: Record<ProgramReflection["levelId"], true> = {
  "level-1": true, "level-2": true, "level-3": true, "level-4": true,
};

// Validate both imported snapshots and decrypted JSON before exposing any data to the UI.
function decode(unit: UnitId, text: string): NotebookData {
  const data = parse(text);
  if (!object(data) || Object.keys(data).length !== 2 || !Array.isArray(data.folio) ||
      !object(data.reflections)) throw new NotebookError("invalid");
  const ids = new Set<string>();
  const fields = ["id", "title", "packetId", "unit", "savedAt", "status", "reviewDate", "draft", "reflection"];
  for (const item of data.folio) {
    if (!object(item) || Object.keys(item).length !== fields.length ||
        !fields.every(field => typeof item[field] === "string") ||
        typeof item.id !== "string" || !item.id || ids.has(item.id) ||
        item.unit !== (unit === "dsd" ? "One DSD" : "One DHS") ||
        !Object.hasOwn(packetIds, String(item.packetId)) || !Object.hasOwn(statuses, String(item.status))) {
      throw new NotebookError("invalid");
    }
    ids.add(item.id);
  }
  for (const [id, item] of Object.entries(data.reflections)) {
    if (!Object.hasOwn(levels, id) || !object(item) || Object.keys(item).length !== 4 ||
        item.levelId !== id || typeof item.note !== "string" ||
        typeof item.updatedAt !== "string" || typeof item.feelingSteady !== "boolean") {
      throw new NotebookError("invalid");
    }
  }
  return data as NotebookData;
}

function snapshot(unit: UnitId, data: NotebookData) {
  // Capture the full update synchronously, before derivation, encryption or queued writes.
  let text: string;
  try { text = JSON.stringify(data); }
  catch { throw new NotebookError("invalid"); }
  return { text, data: decode(unit, text) };
}

function base64(bytes: Uint8Array) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return btoa(binary);
}

function bytes(value: unknown, length?: number) {
  if (typeof value !== "string") throw new NotebookError("invalid");
  let binary: string;
  try { binary = atob(value); }
  catch { throw new NotebookError("invalid"); }
  if ((length ? binary.length !== length : binary.length <= 16) || btoa(binary) !== value) {
    throw new NotebookError("invalid");
  }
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

async function derive(passphrase: string, salt: Uint8Array<ArrayBuffer>) {
  if (typeof passphrase !== "string" || !passphrase.trim() || /[\uD800-\uDFFF]/u.test(passphrase) ||
      Array.from(passphrase).length < MIN_NOTEBOOK_PASSPHRASE) throw new NotebookError("passphrase");
  const secret = new TextEncoder().encode(passphrase);
  try {
    const crypto = window.crypto.subtle;
    const material = await crypto.importKey("raw", secret, "PBKDF2", false, ["deriveKey"]);
    return await crypto.deriveKey(
      { name: "PBKDF2", salt, iterations: 600_000, hash: "SHA-256" }, material,
      { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"],
    );
  } catch { throw new NotebookError("unavailable"); }
  finally { secret.fill(0); }
}

function params(unit: UnitId, iv: Uint8Array<ArrayBuffer>) {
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
      const update = snapshot(unit, next);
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

export async function createNotebook(unit: UnitId, passphrase: string, data: NotebookData): Promise<Notebook> {
  const initial = snapshot(unit, data);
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
    const data = decode(unit, new TextDecoder().decode(clear));
    if (await record(unit) !== raw) throw new NotebookError("conflict");
    return session(unit, key, salt, raw, data);
  } finally { clear.fill(0); }
}
