import type { Snapshot } from "../domain/types";
import { validateSnapshot } from "../data/validation";
import { createAppStore, memoryPersistence } from "./store";

const KEY = "vocab:test-mode:v1";
/** Never "guest" or "user:…", so guest notices, ranking and cloud sync leave these screens alone. */
const PROFILE = "test:";

const save = (snapshot: Snapshot) => {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(snapshot));
  } catch {
    // Without room or permission the test still runs; a reload then ends it.
  }
};
export function readTestMode(): Snapshot | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? validateSnapshot(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}
/** Forgets the test and what its screens stored on this device (daily sets, word of the day). */
export function clearTestMode() {
  try {
    sessionStorage.removeItem(KEY);
    for (const key of Object.keys(localStorage)) if (key.includes(`:${PROFILE}`)) localStorage.removeItem(key);
  } catch {
    /* Nothing was stored. */
  }
}

/** The real store code on a snapshot kept in this tab: no IndexedDB, no other tabs, no cloud. */
export function createTestStore(snapshot: Snapshot) {
  const id = crypto.randomUUID();
  const memory = memoryPersistence(snapshot);
  save(snapshot);
  const store = createAppStore({
    read: memory.read,
    change: async (reduce, profile) => {
      const next = await memory.change(reduce, profile);
      save(next);
      return next;
    },
  });
  void store.getState().switchProfile(`${PROFILE}${id}`);
  return { id, store };
}
