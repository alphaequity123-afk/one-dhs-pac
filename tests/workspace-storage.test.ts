// Ported unchanged from the December 2026 welcome: practice notes on shared devices never reach browser storage.
import { afterEach, describe, expect, it, vi } from "vitest";
import { workspaceStorage } from "../components/use-workspace-storage";
import { isShared } from "../public/profile.js";

function browserStore() {
  const data = new Map([["work", "personal"]]);
  return {
    getItem: vi.fn((key: string) => data.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => { data.set(key, value); }),
    removeItem: vi.fn((key: string) => { data.delete(key); }),
  };
}

describe.each(["local", "session"] as const)("%s learning records", scope => {
  afterEach(() => vi.unstubAllGlobals());

  it("uses the existing storage and key on personal browsers", () => {
    const browser = { localStorage: browserStore(), sessionStorage: browserStore() };
    vi.stubGlobal("window", browser);
    vi.stubGlobal("localStorage", browser.localStorage);
    const store = workspaceStorage(scope, isShared());
    expect(store.getItem("work")).toBe("personal");
    store.setItem("work", "new");
    expect(browser[scope === "session" ? "sessionStorage" : "localStorage"].getItem("work")).toBe("new");
    expect(browser[scope === "session" ? "localStorage" : "sessionStorage"].getItem("work")).toBe("personal");
    store.removeItem("work");
    expect(store.getItem("work")).toBeNull();
  });

  it("keeps the current page usable with storage blocked and starts fresh on the next page", () => {
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("blocked"); } });
    vi.stubGlobal("window", {
      get localStorage() { throw new Error("blocked"); },
      get sessionStorage() { throw new Error("blocked"); },
    });
    const visit = workspaceStorage(scope, isShared());
    expect(visit.shared).toBe(true);
    expect(visit.getItem("work")).toBeNull();
    visit.setItem("work", "answer");
    expect(visit.getItem("work")).toBe("answer");
    expect(workspaceStorage(scope, isShared()).getItem("work")).toBeNull();
    visit.removeItem("work");
    expect(visit.getItem("work")).toBeNull();
  });

  it.each(["dsd", "dhs"])("protects delayed reads, saves and resets through a profile switch in %s", unit => {
    const browser = { localStorage: browserStore(), sessionStorage: browserStore() };
    const records = scope === "local" ? browser.localStorage : browser.sessionStorage;
    vi.stubGlobal("window", browser);
    vi.stubGlobal("document", { body: { dataset: { program: unit } } });
    vi.stubGlobal("localStorage", browser.localStorage);
    const earlier = workspaceStorage(scope, isShared());
    const key = `one-${unit}-welcome-v1`;
    browser.localStorage.setItem(key, JSON.stringify({ mode: "shared" }));
    expect(earlier.getItem("work")).toBeNull();
    earlier.setItem("work", "late save");
    earlier.removeItem("work");
    const temporary = workspaceStorage(scope, isShared());
    expect(temporary.shared).toBe(true);
    browser.localStorage.setItem(key, JSON.stringify({ mode: "personal", name: "" }));
    temporary.setItem("work", "from shared page");
    temporary.removeItem("work");
    expect(records.getItem).not.toHaveBeenCalledWith("work");
    expect(records.setItem).not.toHaveBeenCalledWith("work", expect.anything());
    expect(records.removeItem).not.toHaveBeenCalledWith("work");
    expect(workspaceStorage(scope, isShared()).getItem("work")).toBe("personal");
  });
});
