import { afterEach, describe, expect, it, vi } from "vitest";
import { readInsideUpdates } from "../lib/inside-updates";

const db = vi.hoisted(() => ({ query: vi.fn(), configured: vi.fn(() => true) }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ sql: () => db.query, databaseConfigured: db.configured }));

describe("Inside DSD updates", () => {
  afterEach(() => { vi.useRealTimers(); vi.clearAllMocks(); });
  it("keeps sharing available when there are no updates yet", async () => {
    db.query.mockResolvedValueOnce([]);
    expect(await readInsideUpdates()).toEqual({ available: true, updates: [] });
  });
  it("shows only the updates returned by the existing publication query", async () => {
    const updates = [{ id: 1, title: "A meeting change", summary: "Questions now go out a day ahead." }];
    db.query.mockResolvedValueOnce(updates);
    expect(await readInsideUpdates()).toEqual({ available: true, updates });
  });
  it("keeps the page usable without a connection", async () => {
    db.configured.mockReturnValueOnce(false);
    expect(await readInsideUpdates()).toEqual({ available: false, updates: [] });
    expect(db.query).not.toHaveBeenCalled();
    db.query.mockRejectedValueOnce(new Error("offline"));
    expect(await readInsideUpdates()).toEqual({ available: false, updates: [] });
  });
  it("cancels a stalled request and leaves the draft option available", async () => {
    vi.useFakeTimers();
    const cancel = vi.fn();
    db.query.mockReturnValueOnce(Object.assign(new Promise(() => {}), { cancel }));
    const pending = readInsideUpdates();
    await vi.advanceTimersByTimeAsync(3500);
    expect(await pending).toEqual({ available: false, updates: [] });
    expect(cancel).toHaveBeenCalledOnce();
  });
});
