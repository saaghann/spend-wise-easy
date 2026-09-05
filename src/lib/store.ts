import { useSyncExternalStore } from "react";

/**
 * Tiny persistent store used by SpendWise.
 * Data lives in localStorage today; swap `read`/`write` for API calls later.
 */
export function createPersistentStore<T>(key: string, initial: T) {
  let value: T = initial;
  let loaded = false;
  const listeners = new Set<() => void>();

  const notify = () => listeners.forEach((l) => l());

  const load = () => {
    if (loaded || typeof window === "undefined") return;
    loaded = true;
    try {
      const raw = window.localStorage.getItem(key);
      value = raw ? ({ ...initial, ...JSON.parse(raw) } as T) : { ...initial };
    } catch {
      value = { ...initial };
    }
    notify();
  };

  const set = (next: T) => {
    value = next;
    if (typeof window !== "undefined") {
      window.localStorage.setItem(key, JSON.stringify(next));
    }
    notify();
  };

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    load();
    return () => listeners.delete(listener);
  };

  return {
    get: () => value,
    set,
    subscribe,
    isLoaded: () => loaded,
    use: () =>
      useSyncExternalStore(
        subscribe,
        () => value,
        () => initial,
      ),
  };
}
