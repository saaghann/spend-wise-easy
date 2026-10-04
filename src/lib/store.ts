import { useSyncExternalStore } from "react";

/**
 * Tiny in-memory store. Data is loaded from Lovable Cloud for the signed-in
 * user (see cloud-data.ts) and cleared on sign-out — never shared between users.
 */
export function createStore<T>(initial: T) {
  let value: T = initial;
  const listeners = new Set<() => void>();
  const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => listeners.delete(l);
  };
  return {
    get: () => value,
    set: (next: T) => {
      value = next;
      listeners.forEach((l) => l());
    },
    reset: () => {
      value = initial;
      listeners.forEach((l) => l());
    },
    use: () =>
      useSyncExternalStore(
        subscribe,
        () => value,
        () => initial,
      ),
  };
}

/** True once the signed-in user's data has been fetched. */
export const loadedStore = createStore(false);
export const useDataLoaded = () => loadedStore.use();
