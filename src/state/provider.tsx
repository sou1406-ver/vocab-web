"use client";

import { createContext, Fragment, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { useStore } from "zustand";
import { createAppStore, connectBrowserStore, memoryPersistence } from "./store";
import { CloudProvider } from "./cloud-provider";
import { startContentEdits } from "./content-sync";
import { clearTestMode, createTestStore, readTestMode } from "./test-mode";
import type { Snapshot } from "../domain/types";

const TestModeBar = dynamic(() => import("../components/TestModeBar").then((module) => module.TestModeBar));

const StoreContext = createContext<ReturnType<typeof createAppStore> | null>(null);
const SandboxContext = createContext(false);
interface TestMode {
  on: boolean;
  /** Runs the whole site on this made-up snapshot, in this tab only. */
  open: (snapshot: Snapshot) => void;
  exit: () => void;
}
const TestModeContext = createContext<TestMode | null>(null);
export function AppProvider({ children }: { children: ReactNode }) {
  const [store] = useState(createAppStore);
  const [test, setTest] = useState<ReturnType<typeof createTestStore> | null>(null);
  useEffect(() => {
    // Admin content edits (cached) apply before the store opens, so screens never show stale words.
    startContentEdits(store);
    void store.getState().init();
    // A test left open in this tab survives a reload.
    const saved = readTestMode();
    if (saved) setTest(createTestStore(saved));
    return connectBrowserStore(store);
  }, [store]);
  const open = useCallback((snapshot: Snapshot) => {
    clearTestMode();
    setTest(createTestStore(snapshot));
  }, []);
  const exit = useCallback(() => {
    clearTestMode();
    setTest(null);
  }, []);
  const testMode = useMemo(() => ({ on: Boolean(test), open, exit }), [test, open, exit]);
  // The account and cloud sync always keep the real store; only the screens switch to the test one.
  return (
    <TestModeContext.Provider value={testMode}>
      <CloudProvider store={store} testing={Boolean(test)}>
        <StoreContext.Provider value={test?.store ?? store}>
          <Fragment key={test?.id ?? "real"}>{children}</Fragment>
          {test && <TestModeBar />}
        </StoreContext.Provider>
      </CloudProvider>
    </TestModeContext.Provider>
  );
}
export function useTestMode() {
  const mode = useContext(TestModeContext);
  if (!mode) throw new Error("Thiếu AppProvider.");
  return mode;
}
// Screens inside read and write an in-memory snapshot: no IndexedDB, no cloud sync, no other tabs.
export function SandboxProvider({ initial, children }: { initial: Snapshot; children: ReactNode }) {
  const [store] = useState(() => createAppStore(memoryPersistence(initial)));
  useEffect(() => {
    void store.getState().init();
  }, [store]);
  return (
    <SandboxContext.Provider value={true}>
      <StoreContext.Provider value={store}>{children}</StoreContext.Provider>
    </SandboxContext.Provider>
  );
}
export function useApp() {
  const store = useContext(StoreContext);
  if (!store) throw new Error("Thiếu AppProvider.");
  return useStore(store);
}
export const useSandbox = () => useContext(SandboxContext);
// The raw store, for code that must act outside React renders (e.g. applying freshly saved content edits).
export function useAppStore() {
  const store = useContext(StoreContext);
  if (!store) throw new Error("Thiếu AppProvider.");
  return store;
}
