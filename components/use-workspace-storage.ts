"use client";

import { useMemo, useSyncExternalStore } from "react";
import { isShared, onProfileChange } from "@/public/profile.js";

type Scope = "local" | "session";

/** One mounted practice page or lesson owns this memory. Never copy it into browser storage. */
export function workspaceStorage(scope: Scope, shared: boolean) {
  const memory = new Map<string, string>();
  function storage() {
    // Check again at the point of use. A delayed write may run during a switch in another tab.
    if (shared || isShared()) return null;
    return scope === "local" ? window.localStorage : window.sessionStorage;
  }
  return {
    shared,
    mode: shared ? "temporary" : "personal",
    getItem(key: string) {
      const store = storage();
      return store ? store.getItem(key) : memory.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      const store = storage();
      if (store) store.setItem(key, value);
      else memory.set(key, value);
    },
    removeItem(key: string) {
      const store = storage();
      if (store) store.removeItem(key);
      else memory.delete(key);
    },
  };
}

export type WorkspaceStorage = ReturnType<typeof workspaceStorage>;

export function useWorkspaceStorage(scope: Scope) {
  const shared = useSyncExternalStore(onProfileChange, isShared, () => false);
  return useMemo(() => workspaceStorage(scope, shared), [scope, shared]);
}
