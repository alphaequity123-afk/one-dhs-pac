import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  blankNotebook, createNotebook, journalCopy, makeEntry, MIN_NOTEBOOK_PASSPHRASE, notebookExists, notebookStorageKey,
  readJournalCopy, removeNotebook, unlockNotebook, validEntry, type JournalEntry, type NotebookData,
} from "@/lib/private-notebook";

// Ported from the December 2026 private folio tests, with journal entries in place of folio drafts.
const phrase = " birch canyon sunrise otter ";
const dsd = notebookStorageKey("dsd");
const dhs = notebookStorageKey("dhs");
const entry = (text = "A private reflection 🦉", id = "entry-0001-abcd"): JournalEntry => ({
  id, kind: "reflection", title: "My meeting", text, created: "2026-12-20T10:00:00.000Z", updated: "2026-12-20T10:00:00.000Z",
  from: { title: "Plain language", href: "/practice/plain-language" },
});
const sample = (text?: string): NotebookData => ({ entries: [entry(text)], advised: false });
const empty: NotebookData = blankNotebook();
const records = new Map<string, string>();
const markers = new Map<string, string>();
const getItem = vi.fn((name: string) => markers.get(name) ?? null);
const setItem = vi.fn((name: string, value: string) => { markers.set(name, value); });
const removeItem = vi.fn((name: string) => { markers.delete(name); });

// In-memory IndexedDB for the Node tests. Web Crypto below is the real implementation.
function open() {
  const database = {
    close() {},
    transaction() {
      const tx = {
        onabort() {}, oncomplete() {},
        aborted: false,
        abort() { this.aborted = true; this.onabort(); },
        objectStore() {
          let write = false;
          const finish = (request: { onsuccess(): void }, change: () => void) => {
            write = true;
            queueMicrotask(() => {
              request.onsuccess();
              if (tx.aborted) return;
              change();
              tx.oncomplete();
            });
            return request;
          };
          return {
            get(name: string) {
              const request = { result: records.get(name), onsuccess() {} };
              queueMicrotask(() => {
                request.onsuccess();
                if (!write && !tx.aborted) tx.oncomplete();
              });
              return request;
            },
            put(value: string, name: string) { return finish({ onsuccess() {} }, () => records.set(name, value)); },
            delete(name: string) { return finish({ onsuccess() {} }, () => records.delete(name)); },
          };
        },
      };
      return tx;
    },
  };
  const request = { result: database, onsuccess() {} };
  queueMicrotask(() => request.onsuccess());
  return request;
}

beforeEach(() => {
  records.clear();
  markers.clear();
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

describe("the journal is encrypted in this browser", () => {
  it("uses real Web Crypto and stores only encrypted data, with a fresh IV on each write", async () => {
    const derive = vi.spyOn(window.crypto.subtle, "deriveKey");
    const data = sample("A private reflection 🦉".repeat(500));
    const book = await createNotebook("dsd", phrase, data);
    expect(derive).toHaveBeenCalledWith(
      expect.objectContaining({ name: "PBKDF2", hash: "SHA-256", iterations: 600_000 }),
      expect.anything(), { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"],
    );
    const first = JSON.parse(records.get(dsd)!);
    expect(Object.keys(first).sort()).toEqual(["ciphertext", "iv", "salt", "v"]);
    expect(atob(first.salt)).toHaveLength(16);
    expect(atob(first.iv)).toHaveLength(12);
    await book.save(data);
    const second = JSON.parse(records.get(dsd)!);
    expect(second.iv).not.toBe(first.iv);
    expect(second.ciphertext).not.toBe(first.ciphertext);
    expect(second.salt).toBe(first.salt);
    expect((await unlockNotebook("dsd", phrase)).data).toEqual(data);
    for (const [name, raw] of [...records, ...setItem.mock.calls]) {
      expect(name).toBe(dsd);
      for (const secret of [phrase.trim(), "A private reflection", "My meeting", "Plain language"]) expect(raw).not.toContain(secret);
    }
    // localStorage only ever holds a change marker (the IV), never data.
    expect(setItem.mock.calls.map(([, value]) => value)).toEqual([first.iv, second.iv]);
  });

  it("separates application units and sites even if someone copies the encrypted record", async () => {
    await createNotebook("dsd", phrase, empty);
    await createNotebook("dhs", phrase, empty);
    const first = records.get(dsd)!;
    expect(JSON.parse(first).salt).not.toBe(JSON.parse(records.get(dhs)!).salt);
    records.set(dhs, first);
    await expect(unlockNotebook("dhs", phrase)).rejects.toMatchObject({ code: "unlock" });
    vi.stubGlobal("window", { ...window, location: { origin: "https://another.test" } });
    await expect(unlockNotebook("dsd", phrase)).rejects.toMatchObject({ code: "unlock" });
  });

  it("counts characters, preserves spaces and fails closed on a wrong phrase or tampering", async () => {
    for (const bad of ["🦉".repeat(MIN_NOTEBOOK_PASSPHRASE - 1), " ".repeat(20), "short"])
      await expect(createNotebook("dsd", bad, empty)).rejects.toMatchObject({ code: "passphrase" });
    await createNotebook("dsd", phrase, empty);
    await expect(unlockNotebook("dsd", phrase.trim())).rejects.toMatchObject({ code: "unlock" });
    const envelope = JSON.parse(records.get(dsd)!);
    const bytes = atob(envelope.ciphertext);
    envelope.ciphertext = btoa(String.fromCharCode(bytes.charCodeAt(0) ^ 1) + bytes.slice(1));
    records.set(dsd, JSON.stringify(envelope));
    await expect(unlockNotebook("dsd", phrase)).rejects.toMatchObject({ code: "unlock" });
  });

  it("never replaces a damaged journal, and says it is invalid rather than missing", async () => {
    await expect(unlockNotebook("dsd", phrase)).rejects.toMatchObject({ code: "missing" });
    for (const raw of ["", "null", "{}", '{"v":2}', '{"v":1,"salt":"bad","iv":"bad","ciphertext":"bad"}']) {
      records.set(dsd, raw);
      expect(await notebookExists("dsd")).toBe(true);
      await expect(unlockNotebook("dsd", phrase)).rejects.toMatchObject({ code: "invalid" });
      await expect(createNotebook("dsd", phrase, empty)).rejects.toMatchObject({ code: "exists" });
      expect(records.get(dsd)).toBe(raw);
    }
    expect(setItem).not.toHaveBeenCalled();
  });

  it("rejects malformed, duplicate or unknown fields before anything reaches the page", async () => {
    const book = await createNotebook("dsd", phrase, empty);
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
    const book = await createNotebook("dsd", phrase, empty);
    const last = sample("Last");
    const firstSave = book.save(sample("First"));
    const lastSave = book.save(last);
    last.entries[0].text = "Changed after the call";
    await Promise.all([firstSave, lastSave]);
    expect(book.data).toEqual(sample("Last"));
    expect((await unlockNotebook("dsd", phrase)).data).toEqual(sample("Last"));
  });

  it("keeps the winning tab on competing creation and edits", async () => {
    const creations = await Promise.allSettled([createNotebook("dsd", phrase, empty), createNotebook("dsd", phrase, empty)]);
    const winners = creations.filter(c => c.status === "fulfilled");
    expect(winners).toHaveLength(1);
    const first = (winners[0] as PromiseFulfilledResult<Awaited<ReturnType<typeof createNotebook>>>).value;
    const other = await unlockNotebook("dsd", phrase);
    await first.save(sample("Keep this"));
    const good = records.get(dsd);
    await expect(other.save(sample("Stale"))).rejects.toMatchObject({ code: "conflict" });
    expect(records.get(dsd)).toBe(good);
  });

  it("keeps earlier data on a storage failure and allows a retry", async () => {
    const book = await createNotebook("dsd", phrase, empty);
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
    await expect(notebookExists("dsd")).rejects.toMatchObject({ code: "storage" });
    vi.stubGlobal("window", { ...window, indexedDB: { open }, crypto: undefined });
    await expect(createNotebook("dsd", phrase, sample())).rejects.toMatchObject({ code: "unavailable" });
    expect(records.size).toBe(0);
    expect(setItem).not.toHaveBeenCalled();
  });

  it("removes the journal only when asked, and clears its marker", async () => {
    await createNotebook("dsd", phrase, sample());
    await removeNotebook("dsd");
    expect(records.has(dsd)).toBe(false);
    expect(markers.has(dsd)).toBe(false);
    await expect(unlockNotebook("dsd", phrase)).rejects.toMatchObject({ code: "missing" });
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
