import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createNotebook, hasNotebook, MIN_NOTEBOOK_PASSPHRASE, notebookExists, notebookStorageKey,
  NotebookError, unlockNotebook, type NotebookData,
} from "@/lib/private-notebook";

const phrase = " birch canyon sunrise otter ";
const dsd = notebookStorageKey("dsd");
const dhs = notebookStorageKey("dhs");
const sample = (draft = "A private draft 🦉"): NotebookData => ({
  folio: [{
    unit: "One DSD", id: "folio-17", packetId: "meeting-access", savedAt: "Dec 17, 2026",
    title: "My meeting", status: "Open", reviewDate: "", draft, reflection: "A folio thought",
  }],
  reflections: {
    "level-1": { levelId: "level-1", note: "A personal reflection", feelingSteady: true, updatedAt: "Dec 17, 2026" },
  },
});
const empty: NotebookData = { folio: [], reflections: {} };
const records = new Map<string, string>();
const markers = new Map<string, string>();
const getItem = vi.fn((name: string) => markers.get(name) ?? null);
const setItem = vi.fn((name: string, value: string) => { markers.set(name, value); });

// In-memory storage for the Node tests. Web Crypto below is the real implementation.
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
          return {
            get(name: string) {
              const request = { result: records.get(name), onsuccess() {} };
              queueMicrotask(() => {
                request.onsuccess();
                if (!write && !tx.aborted) tx.oncomplete();
              });
              return request;
            },
            put(value: string, name: string) {
              write = true;
              const request = { onsuccess() {} };
              queueMicrotask(() => {
                request.onsuccess();
                if (tx.aborted) return;
                records.set(name, value);
                tx.oncomplete();
              });
              return request;
            },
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
    crypto: globalThis.crypto, localStorage: { getItem, setItem },
    indexedDB: { open }, location: { origin: "https://example.test" },
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe("local notebook", () => {
  it("uses real Web Crypto and stores only encrypted data with a fresh IV on each write", async () => {
    const derive = vi.spyOn(window.crypto.subtle, "deriveKey");
    expect(hasNotebook("dsd")).toBe(false);
    const data = sample("A private draft 🦉".repeat(1500));
    const book = await createNotebook("dsd", phrase, data);
    expect(derive).toHaveBeenCalledWith(
      expect.objectContaining({ name: "PBKDF2", hash: "SHA-256", iterations: 600_000 }),
      expect.anything(), { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"],
    );
    expect(hasNotebook("dsd")).toBe(true);
    expect(hasNotebook("dhs")).toBe(false);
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
      for (const secret of [phrase, "A private draft", "A folio thought", "A personal reflection", "My meeting"]) {
        expect(raw).not.toContain(secret);
      }
    }
    expect(getItem.mock.calls.every(([key]) => [dsd, dhs].includes(key))).toBe(true);
    expect(setItem.mock.calls.map(([, value]) => value)).toEqual([first.iv, second.iv]);
  });

  it("separates application units and origins even if someone copies the encrypted record", async () => {
    await createNotebook("dsd", phrase, empty);
    await createNotebook("dhs", phrase, empty);
    const first = records.get(dsd)!;
    expect(JSON.parse(first).salt).not.toBe(JSON.parse(records.get(dhs)!).salt);
    records.set(dhs, first);
    await expect(unlockNotebook("dhs", phrase)).rejects.toMatchObject({ code: "unlock" });
    vi.stubGlobal("window", { ...window, location: { origin: "https://another.test" } });
    await expect(unlockNotebook("dsd", phrase)).rejects.toMatchObject({ code: "unlock" });
    expect(setItem).toHaveBeenCalledTimes(2);
  });

  it("counts characters, preserves spaces and fails closed on a wrong phrase or tampering", async () => {
    for (const bad of ["🦉".repeat(MIN_NOTEBOOK_PASSPHRASE - 1), " ".repeat(20), "short"]) {
      await expect(createNotebook("dsd", bad, empty)).rejects.toMatchObject({ code: "passphrase" });
    }
    await createNotebook("dsd", phrase, empty);
    await expect(unlockNotebook("dsd", phrase.trim())).rejects.toMatchObject({ code: "unlock" });
    const envelope = JSON.parse(records.get(dsd)!);
    const bytes = atob(envelope.ciphertext);
    envelope.ciphertext = btoa(String.fromCharCode(bytes.charCodeAt(0) ^ 1) + bytes.slice(1));
    records.set(dsd, JSON.stringify(envelope));
    await expect(unlockNotebook("dsd", phrase)).rejects.toMatchObject({ code: "unlock" });
    expect(setItem).toHaveBeenCalledTimes(1);
  });

  it("distinguishes absent and malformed records and never replaces a damaged notebook", async () => {
    await expect(unlockNotebook("dsd", phrase)).rejects.toMatchObject({ code: "missing" });
    for (const raw of ["", "null", "{}", '{"v":2}', '{"v":1,"salt":"bad","iv":"bad","ciphertext":"bad"}']) {
      records.set(dsd, raw);
      expect(await notebookExists("dsd")).toBe(true);
      await expect(unlockNotebook("dsd", phrase)).rejects.toMatchObject({ code: "invalid" });
      await expect(createNotebook("dsd", phrase, empty)).rejects.toMatchObject({ code: "exists" });
      expect(records.get(dsd)).toBe(raw);
    }
    getItem.mockImplementationOnce(() => { throw new Error("blocked"); });
    expect(() => hasNotebook("dsd")).toThrow(NotebookError);
    expect(setItem).not.toHaveBeenCalled();
  });

  it("rejects snapshots with malformed, duplicate, foreign-unit or unknown fields", async () => {
    const book = await createNotebook("dsd", phrase, empty);
    const item = sample().folio[0];
    const reflection = sample().reflections["level-1"];
    for (const payload of [
      { ...sample(), other: "extra" }, { ...empty, folio: [item, item] },
      { ...empty, folio: [{ ...item, unit: "One DHS" }] },
      { ...empty, folio: [{ ...item, packetId: "constructor" }] },
      { ...empty, folio: [{ ...item, status: "Invalid" }] },
      { ...empty, folio: [{ ...item, draft: 15 }] },
      { ...empty, reflections: { "level-2": reflection } },
      { ...empty, reflections: { "level-1": { ...reflection, feelingSteady: 1 } } },
      { ...empty, reflections: { ["__proto__"]: { ...reflection, levelId: "__proto__" } } },
    ]) {
      await expect(book.save(payload as NotebookData)).rejects.toMatchObject({ code: "invalid" });
    }
    expect(book.data).toEqual(empty);
    expect(setItem).toHaveBeenCalledTimes(1);
  });

  it("takes snapshots at call time and commits rapid changes in order", async () => {
    const book = await createNotebook("dsd", phrase, empty);
    const last = sample("Last");
    const firstSave = book.save(sample("First"));
    const lastSave = book.save(last);
    last.folio[0].draft = "Changed after the call";
    await Promise.all([firstSave, lastSave]);
    expect(book.data).toEqual(sample("Last"));
    expect((await unlockNotebook("dsd", phrase)).data).toEqual(sample("Last"));
    expect(setItem).toHaveBeenCalledTimes(3);
  });

  it("preserves the winning tab on competing creation, edits and removal", async () => {
    const creations = await Promise.allSettled([createNotebook("dsd", phrase, empty), createNotebook("dsd", phrase, empty)]);
    const winners = creations.filter(c => c.status === "fulfilled");
    expect(winners).toHaveLength(1);
    expect(creations.find(c => c.status === "rejected")?.reason).toMatchObject({ code: "exists" });
    const first = winners[0].value;
    const other = await unlockNotebook("dsd", phrase);
    await first.save(sample("Keep this"));
    const good = records.get(dsd);
    await expect(other.save(sample("Stale"))).rejects.toMatchObject({ code: "conflict" });
    expect(records.get(dsd)).toBe(good);
    expect(other.data).toEqual(empty);
    records.delete(dsd);
    await expect(first.save(empty)).rejects.toMatchObject({ code: "conflict" });
    expect(records.has(dsd)).toBe(false);
  });

  it("keeps the previous data on database or marker failure and permits a retry", async () => {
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

  it("uses the actual record when a marker is missing or stale", async () => {
    markers.set(dsd, "stale");
    expect(hasNotebook("dsd")).toBe(true);
    expect(await notebookExists("dsd")).toBe(false);
    await createNotebook("dsd", phrase, sample());
    markers.clear();
    expect(hasNotebook("dsd")).toBe(false);
    expect(await notebookExists("dsd")).toBe(true);
    expect((await unlockNotebook("dsd", phrase)).data).toEqual(sample());
    await expect(createNotebook("dsd", phrase, empty)).rejects.toMatchObject({ code: "exists" });
  });

  it("does not fall back to plaintext if browser storage or cryptography is unavailable", async () => {
    vi.stubGlobal("window", { ...window, indexedDB: undefined });
    await expect(notebookExists("dsd")).rejects.toMatchObject({ code: "storage" });
    vi.stubGlobal("window", { ...window, indexedDB: { open }, crypto: undefined });
    await expect(createNotebook("dsd", phrase, sample())).rejects.toMatchObject({ code: "unavailable" });
    expect(records.size).toBe(0);
    expect(setItem).not.toHaveBeenCalled();
  });
});
