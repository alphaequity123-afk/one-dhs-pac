import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  blankNotebook, journalCopy, makeEntry, notebookStorageKey, openNotebook, readJournalCopy, removeNotebook, validEntry,
  type JournalEntry, type Notebook, type NotebookData,
} from "@/lib/private-notebook";

// Ported from the December 2026 private folio tests. No passphrase: the key is made in the browser,
// non-extractable, and kept in IndexedDB as a CryptoKey. Web Crypto here is the real implementation.
const dsd = notebookStorageKey("dsd");
const dhs = notebookStorageKey("dhs");
const entry = (text = "A private reflection 🦉", id = "entry-0001-abcd"): JournalEntry => ({
  id, kind: "reflection", title: "My meeting", text, created: "2026-12-20T10:00:00.000Z", updated: "2026-12-20T10:00:00.000Z",
  from: { title: "Plain language", href: "/practice/plain-language" },
});
const sample = (text?: string): NotebookData => ({ entries: [entry(text)], advised: false });
const empty: NotebookData = blankNotebook();
const stores = { notebooks: new Map<string, unknown>(), keys: new Map<string, unknown>() };
const records = stores.notebooks;
const keys = stores.keys;
const markers = new Map<string, string>();
const getItem = vi.fn((name: string) => markers.get(name) ?? null);
const setItem = vi.fn((name: string, value: string) => { markers.set(name, value); });
const removeItem = vi.fn((name: string) => { markers.delete(name); });
// An older test journal, sealed with a passphrase before December 21, 2026.
const OLD = JSON.stringify({ v: 1, salt: btoa("s".repeat(16)), iv: btoa("i".repeat(12)), ciphertext: btoa("c".repeat(40)) });

// In-memory IndexedDB for the Node tests: transactions run one at a time, writes commit together at the end
// or not at all, and stored values are structured clones, as in a browser.
let queue = Promise.resolve();
function transaction() {
  const ready = queue;
  let release = () => {};
  queue = new Promise<void>(resolve => { release = resolve; });
  let pending = 0;
  let staged: (() => void)[] = [];
  const tx = {
    onabort() {}, oncomplete() {},
    aborted: false,
    abort() { if (this.aborted) return; this.aborted = true; staged = []; this.onabort(); release(); },
    objectStore(name: keyof typeof stores) {
      const map = stores[name];
      const request = (read: () => unknown, change?: () => void) => {
        const req = { result: undefined as unknown, onsuccess() {} };
        pending++;
        if (change) staged.push(change);
        void ready.then(() => queueMicrotask(() => {
          pending--;
          if (tx.aborted) return;
          req.result = read();
          req.onsuccess();
          if (pending === 0 && !tx.aborted) { staged.forEach(apply => apply()); tx.oncomplete(); release(); }
        }));
        return req;
      };
      return {
        get: (key: string) => request(() => map.get(key)),
        put: (value: unknown, key: string) => { const copy = structuredClone(value); return request(() => undefined, () => map.set(key, copy)); },
        delete: (key: string) => request(() => undefined, () => map.delete(key)),
      };
    },
  };
  return tx;
}
function open() {
  const request = { result: { close() {}, transaction }, onsuccess() {} };
  queueMicrotask(() => request.onsuccess());
  return request;
}

beforeEach(() => {
  records.clear();
  keys.clear();
  markers.clear();
  queue = Promise.resolve();
  vi.stubGlobal("window", {
    crypto: globalThis.crypto, localStorage: { getItem, setItem, removeItem },
    indexedDB: { open }, location: { origin: "https://example.test" },
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

// Decrypt a stored record directly with a given key, to show which key and binding it needs.
const raw = (text: string) => Uint8Array.from(atob(text), c => c.charCodeAt(0));
async function opens(key: unknown, record: unknown, name: string, origin = "https://example.test") {
  const { iv, ciphertext } = JSON.parse(record as string);
  const additionalData = new TextEncoder().encode(`${origin}/${name}`);
  try { await globalThis.crypto.subtle.decrypt({ name: "AES-GCM", iv: raw(iv), additionalData }, key as CryptoKey, raw(ciphertext)); return true; }
  catch { return false; }
}

describe("the journal opens without a passphrase and stays encrypted in this browser", () => {
  it("makes a non-extractable AES-GCM-256 key and keeps it in IndexedDB as a CryptoKey", async () => {
    const generate = vi.spyOn(window.crypto.subtle, "generateKey");
    const book = await openNotebook("dsd");
    expect(book.data).toEqual(empty);
    expect(generate).toHaveBeenCalledTimes(1);
    expect(generate).toHaveBeenCalledWith({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    const key = keys.get(dsd);
    expect(key).toBeInstanceOf(CryptoKey);
    expect(key).toMatchObject({ type: "secret", extractable: false, algorithm: { name: "AES-GCM", length: 256 } });
    expect((key as CryptoKey).usages.sort()).toEqual(["decrypt", "encrypt"]);
    // No script can read the key material out, in any format.
    for (const format of ["raw", "jwk"] as const) await expect(window.crypto.subtle.exportKey(format, key as CryptoKey)).rejects.toThrow();
    // Opening again uses the same key: no new key, nothing asked.
    await openNotebook("dsd");
    expect(generate).toHaveBeenCalledTimes(1);
  });

  it("keeps only ciphertext at rest, with a fresh IV on each write", async () => {
    const data = sample("A private reflection 🦉".repeat(500));
    const book = await openNotebook("dsd");
    await book.save(data);
    const first = JSON.parse(records.get(dsd) as string);
    expect(Object.keys(first).sort()).toEqual(["ciphertext", "iv", "v"]);
    expect(first.v).toBe(2);
    expect(atob(first.iv)).toHaveLength(12);
    await book.save(data);
    const second = JSON.parse(records.get(dsd) as string);
    expect(second.iv).not.toBe(first.iv);
    expect(second.ciphertext).not.toBe(first.ciphertext);
    expect((await openNotebook("dsd")).data).toEqual(data);
    for (const [name, raw] of [...records, ...setItem.mock.calls]) {
      expect(name).toBe(dsd);
      expect(typeof raw).toBe("string");
      for (const secret of ["A private reflection", "My meeting", "Plain language", "reflection", "entries"]) expect(raw).not.toContain(secret);
    }
    // localStorage only ever holds a change marker (the IV), never data or a key.
    expect(setItem.mock.calls.map(([, value]) => value)).toEqual([expect.any(String), first.iv, second.iv]);
    expect(Object.keys(Object.fromEntries(markers))).toEqual([dsd]);
  });

  it("gives each application unit its own key, and a copied record opens nowhere else", async () => {
    await (await openNotebook("dsd")).save(sample());
    await (await openNotebook("dhs")).save(sample());
    expect(await opens(keys.get(dsd), records.get(dsd), dsd)).toBe(true);
    expect(await opens(keys.get(dhs), records.get(dsd), dsd)).toBe(false);
    expect(await opens(keys.get(dsd), records.get(dhs), dhs)).toBe(false);
    expect(await opens(keys.get(dsd), records.get(dsd), dsd, "https://another.test")).toBe(false);
    // Even with the key copied too, the record is bound to its unit and its site.
    records.set(dhs, records.get(dsd));
    keys.set(dhs, keys.get(dsd));
    await expect(openNotebook("dhs")).rejects.toMatchObject({ code: "invalid" });
    vi.stubGlobal("window", { ...window, location: { origin: "https://another.test" } });
    await expect(openNotebook("dsd")).rejects.toMatchObject({ code: "invalid" });
  });

  it("fails closed on tampering, a missing key or a key that could be exported, and changes nothing", async () => {
    await (await openNotebook("dsd")).save(sample());
    const good = records.get(dsd) as string;
    const envelope = JSON.parse(good);
    const bytes = atob(envelope.ciphertext);
    envelope.ciphertext = btoa(String.fromCharCode(bytes.charCodeAt(0) ^ 1) + bytes.slice(1));
    records.set(dsd, JSON.stringify(envelope));
    await expect(openNotebook("dsd")).rejects.toMatchObject({ code: "invalid" });
    records.set(dsd, good);
    const key = keys.get(dsd);
    keys.delete(dsd);
    await expect(openNotebook("dsd")).rejects.toMatchObject({ code: "invalid" });
    keys.set(dsd, await window.crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]));
    await expect(openNotebook("dsd")).rejects.toMatchObject({ code: "invalid" });
    keys.set(dsd, "not a key");
    await expect(openNotebook("dsd")).rejects.toMatchObject({ code: "invalid" });
    keys.set(dsd, key);
    expect(records.get(dsd)).toBe(good);
    expect((await openNotebook("dsd")).data).toEqual(sample());
  });

  it("never replaces a damaged journal, and says it is invalid", async () => {
    for (const raw of ["", "null", "{}", '{"v":2}', '{"v":2,"iv":"bad","ciphertext":"bad"}', '{"v":3,"iv":"x","ciphertext":"y"}', 42]) {
      records.set(dsd, raw);
      await expect(openNotebook("dsd")).rejects.toMatchObject({ code: "invalid" });
      expect(records.get(dsd)).toBe(raw);
      expect(keys.has(dsd)).toBe(false);
    }
    expect(setItem).not.toHaveBeenCalled();
  });

  it("recognizes an older passphrase test journal, leaves it alone, and removes it only when asked", async () => {
    records.set(dsd, OLD);
    await expect(openNotebook("dsd")).rejects.toMatchObject({ code: "legacy" });
    expect(records.get(dsd)).toBe(OLD);
    expect(keys.has(dsd)).toBe(false);
    expect(setItem).not.toHaveBeenCalled();
    await removeNotebook("dsd");
    expect(records.has(dsd)).toBe(false);
    const book = await openNotebook("dsd");
    expect(book.data).toEqual(empty);
    expect(keys.get(dsd)).toBeInstanceOf(CryptoKey);
  });

  it("rejects malformed, duplicate or unknown fields before anything reaches the page", async () => {
    const book = await openNotebook("dsd");
    const item = entry();
    for (const payload of [
      { ...sample(), other: "extra" }, { ...empty, entries: [item, item] },
      { ...empty, entries: [{ ...item, kind: "constructor" }] },
      { ...empty, entries: [{ ...item, text: 15 }] },
      { ...empty, entries: [{ ...item, from: { title: "x", href: "https://evil.test/" } }] },
      { ...empty, entries: [{ ...item, from: { title: "x", href: "//evil.test" } }] },
      { ...empty, entries: [{ ...item, extra: true }] },
      { ...empty, entries: [{ ...item, created: "yesterday" }] },
      { entries: [], advised: "no" },
    ]) await expect(book.save(payload as NotebookData)).rejects.toMatchObject({ code: "invalid" });
    expect(book.data).toEqual(empty);
  });

  it("takes snapshots at call time and commits rapid changes in order", async () => {
    const book = await openNotebook("dsd");
    const last = sample("Last");
    const firstSave = book.save(sample("First"));
    const lastSave = book.save(last);
    last.entries[0].text = "Changed after the call";
    await Promise.all([firstSave, lastSave]);
    expect(book.data).toEqual(sample("Last"));
    expect((await openNotebook("dsd")).data).toEqual(sample("Last"));
  });

  it("makes one journal when two tabs open at once, and keeps the winning tab on competing edits", async () => {
    const generate = vi.spyOn(window.crypto.subtle, "generateKey");
    const [first, other] = await Promise.all([openNotebook("dsd"), openNotebook("dsd")]) as [Notebook, Notebook];
    expect(generate).toHaveBeenCalledTimes(2);
    expect(records.size).toBe(1);
    await first.save(sample("Keep this"));
    const good = records.get(dsd);
    await expect(other.save(sample("Stale"))).rejects.toMatchObject({ code: "conflict" });
    expect(records.get(dsd)).toBe(good);
    expect((await openNotebook("dsd")).data).toEqual(sample("Keep this"));
  });

  it("keeps earlier data on a storage failure and allows a retry", async () => {
    const book = await openNotebook("dsd");
    const good = records.get(dsd);
    vi.spyOn(window.indexedDB, "open").mockImplementationOnce(() => { throw new Error("blocked"); });
    await expect(book.save(sample())).rejects.toMatchObject({ code: "storage" });
    setItem.mockImplementationOnce(() => { throw new Error("quota"); });
    await expect(book.save(sample())).rejects.toMatchObject({ code: "storage" });
    expect(records.get(dsd)).toBe(good);
    expect(book.data).toEqual(empty);
    await book.save(sample());
    expect(book.data).toEqual(sample());
  });

  it("never falls back to plain text when storage or cryptography is unavailable", async () => {
    vi.stubGlobal("window", { ...window, indexedDB: undefined });
    await expect(openNotebook("dsd", sample())).rejects.toMatchObject({ code: "storage" });
    vi.stubGlobal("window", { ...window, indexedDB: { open }, crypto: undefined });
    await expect(openNotebook("dsd", sample())).rejects.toMatchObject({ code: "unavailable" });
    expect(records.size).toBe(0);
    expect(keys.size).toBe(0);
    expect(setItem).not.toHaveBeenCalled();
  });

  it("removes the journal and its key only when asked, and the next one has a new key", async () => {
    await (await openNotebook("dsd")).save(sample());
    const before = keys.get(dsd);
    await removeNotebook("dsd");
    expect(records.has(dsd)).toBe(false);
    expect(keys.has(dsd)).toBe(false);
    expect(markers.has(dsd)).toBe(false);
    const fresh = await openNotebook("dsd");
    expect(fresh.data).toEqual(empty);
    expect(await opens(keys.get(dsd), records.get(dsd), dsd)).toBe(true);
    expect(await opens(before, records.get(dsd), dsd)).toBe(false);
    await removeNotebook("dsd");
    await removeNotebook("dsd");
  });
});

describe("a downloaded copy can be brought back without overwriting", () => {
  it("adds only new, valid entries", () => {
    const here = sample();
    const fresh = makeEntry({ kind: "journal", title: "New", text: "Brought back" }, new Date("2026-12-20T12:00:00Z"));
    expect(validEntry(fresh)).toBe(true);
    const copy = JSON.parse(journalCopy("dsd", { entries: [here.entries[0], fresh, { ...fresh, id: "bad id!" } as JournalEntry], advised: true }));
    const result = readJournalCopy(JSON.stringify(copy), here);
    expect(result.added.map(e => e.id)).toEqual([fresh.id]);
    expect(result.skipped).toBe(2);
    expect(() => readJournalCopy('{"kind":"other"}', here)).toThrow();
    expect(() => readJournalCopy("not json", here)).toThrow();
  });
});
