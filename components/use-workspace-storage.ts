"use client";

import { useMemo, useSyncExternalStore } from "react";
import { isShared, onProfileChange } from "@/public/profile.js";

type Scope = "local" | "session";

/**
 * Where a practice page keeps its notes. On a personal browser: the same storage and keys as before.
 * On a shared device, or when the browser keeps nothing, the notes live only in this open page's memory.
 */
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

const subscribe = (update: () => void) => onProfileChange(update);
const sharedNow = () => isShared();

export function useWorkspaceStorage(scope: Scope) {
  const shared = useSyncExternalStore(subscribe, sharedNow, () => false);
  return useMemo(() => workspaceStorage(scope, shared), [scope, shared]);
}

/** True on a shared device or a browser that keeps nothing; false while rendering on the server. */
export function useSharedDevice() {
  return useSyncExternalStore(subscribe, sharedNow, () => false);
}
