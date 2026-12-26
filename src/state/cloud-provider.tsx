"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { StoreApi } from "zustand/vanilla";
import type { AppState } from "./store";
import { emptySnapshot } from "../domain/learning";
import type { AccountProfile } from "../domain/account";
import type { AccountUser } from "../lib/firebase";
import { deviceId, readAccount, readSnapshot, updateAccount } from "../data/repository";
import { generationOf, importChange, materialize } from "../data/sync";
import { connectAccountSync, type SyncStatus } from "./cloud-sync";
import { hasStoredAuthUser } from "../lib/auth-presence";

type ProfileModule = typeof import("../data/account-profile");
type FirebaseModule = typeof import("../lib/firebase");
interface CloudState {
  user: AccountUser | null;
  account: AccountProfile | null;
  loading: boolean;
  working: boolean;
  status: SyncStatus;
  error: string;
  guestAvailable: boolean;
}
interface CloudActions {
  login: () => Promise<void>;
  /** Loads Firebase ahead of a visible sign-in button, so the Google popup opens straight from the click. */
  prepare: () => void;
  setUsername: (name: string) => Promise<void>;
  setLeaderboardHidden: (hidden: boolean) => Promise<void>;
  logout: () => Promise<void>;
  decideGuest: (merge: boolean) => Promise<void>;
  retry: () => void;
  acceptRestored: () => Promise<void>;
}
const CloudContext = createContext<(CloudState & CloudActions) | null>(null);
export function CloudProvider({
  store,
  testing = false,
  children,
}: {
  store: StoreApi<AppState>;
  /** Test mode: the account stays signed in, but nothing on it may change. */
  testing?: boolean;
  children: ReactNode;
}) {
  const [state, setState] = useState<CloudState>({
    user: null,
    account: null,
    loading: true,
    working: false,
    status: "connecting",
    error: "",
    guestAvailable: false,
  });
  const service = useRef<FirebaseModule | null>(null);
  const profiles = useRef<ProfileModule | null>(null);
  const sync = useRef<ReturnType<typeof connectAccountSync> | null>(null);
  const lifetime = useRef(0);
  const action = useRef(false);
  const connectRef = useRef<(() => Promise<void>) | null>(null);
  // Stable so components can list it in effect dependencies without re-running them every render.
  const prepare = useCallback(() => void connectRef.current?.(), []);
  useEffect(() => {
    let active = true;
    // The ref is a generation counter, not a DOM node: cleanup bumps it so in-flight work from this run is ignored.
    const generation = lifetime;
    let request = 0;
    let unsubscribe: (() => void) | undefined;
    let stopProfile: (() => void) | undefined;
    const restoreGuest = () =>
      store.getState().profileKey === "guest" ? Promise.resolve() : store.getState().switchProfile("guest");
    let connecting: Promise<void> | undefined;
    const connect = () =>
      (connecting ??= Promise.all([import("../lib/firebase"), import("../data/account-profile")])
        .then(([firebase, accountApi]) => {
          if (!active) return;
          service.current = firebase;
          profiles.current = accountApi;
          unsubscribe = firebase.observeUser(
            (user) => {
              const ticket = ++request;
              lifetime.current++;
              sync.current?.stop();
              sync.current = null;
              stopProfile?.();
              stopProfile = undefined;
              setState((previous) => ({
                ...previous,
                user,
                account: null,
                // A guest already shown as ready stays ready while Firebase confirms there is no user.
                loading: user ? true : previous.loading,
                error: "",
                guestAvailable: false,
                working: false,
                status: "connecting",
              }));
              // Cancel a previous profile load without opening a new account before
              // its unique username has been confirmed. Guest data stays on this device.
              void restoreGuest().then(() => {
                if (!active || ticket !== request || user) return;
                setState((previous) => ({ ...previous, loading: false, status: "synced" }));
              });
              if (!user) return;
              const profileKey = `user:${user.uid}`;
              let named: AccountProfile | null = null;
              let opened = false;
              let opening = false;
              const openAccount = async () => {
                if (opened || opening || !named || !active || ticket !== request) return;
                opening = true;
                try {
                  await store.getState().switchProfile(profileKey);
                  if (!active || ticket !== request || !named) return;
                  if (!store.getState().ready) throw new Error(store.getState().error);
                  const account = await readAccount(profileKey);
                  const guest = await readSnapshot();
                  if (!active || ticket !== request || !named) return;
                  const guestAvailable =
                    !account.guestDecision &&
                    Boolean(
                      Object.keys(guest.progress).length ||
                        guest.events.length ||
                        guest.customWords.length ||
                        guest.savedWords?.length ||
                        guest.imports.length,
                    );
                  opened = true;
                  setState((previous) => ({ ...previous, account: named, loading: false, guestAvailable }));
                  sync.current = connectAccountSync(
                    store,
                    firebase.firestoreTransport(user.uid),
                    profileKey,
                    (status, error) => {
                      if (active && ticket === request)
                        setState((previous) => ({
                          ...previous,
                          status,
                          error: error ? firebase.cloudError(error) : "",
                        }));
                    },
                  );
                } catch (error) {
                  if (active && ticket === request)
                    setState((previous) => ({ ...previous, loading: false, error: firebase.cloudError(error) }));
                } finally {
                  opening = false;
                }
              };
              stopProfile = accountApi.watchAccountProfile(
                user.uid,
                (profile) => {
                  if (!active || ticket !== request) return;
                  named = profile;
                  if (!profile) {
                    opened = false;
                    sync.current?.stop();
                    sync.current = null;
                    store.setState({ ready: false, busy: false, data: emptySnapshot() });
                    setState((previous) => ({
                      ...previous,
                      account: null,
                      loading: false,
                      guestAvailable: false,
                      status: "connecting",
                    }));
                    return;
                  }
                  setState((previous) => ({ ...previous, account: profile, loading: !opened, error: "" }));
                  void openAccount();
                },
                (error) => {
                  if (active && ticket === request)
                    setState((previous) => ({ ...previous, loading: false, error: firebase.cloudError(error) }));
                },
              );
            },
            (error) => {
              if (!active) return;
              request++;
              lifetime.current++;
              sync.current?.stop();
              sync.current = null;
              stopProfile?.();
              stopProfile = undefined;
              void restoreGuest();
              setState((previous) => ({
                ...previous,
                user: null,
                account: null,
                loading: false,
                error: firebase.cloudError(error),
              }));
            },
          );
        })
        .catch(() => {
          if (!active) return;
          void restoreGuest();
          setState((previous) => ({
            ...previous,
            user: null,
            account: null,
            loading: false,
            error: "Chưa tải được đăng nhập. Bạn vẫn có thể học trên máy; tải lại trang để thử lại.",
          }));
        }));
    connectRef.current = connect;
    // The learning store opens IndexedDB first, so its own error and retry flow sees any storage failure.
    let stopWaiting: (() => void) | undefined;
    const storeOpened = new Promise<void>((resolve) => {
      const opened = (state: AppState) => state.ready || Boolean(state.error);
      if (opened(store.getState())) return resolve();
      stopWaiting = store.subscribe((state) => {
        if (!opened(state)) return;
        stopWaiting?.();
        resolve();
      });
    });
    // Guests who never signed in on this browser skip the Firebase download until a sign-in button appears.
    void storeOpened.then(hasStoredAuthUser).then((stored) => {
      if (!active) return;
      if (stored) {
        void connect();
        return;
      }
      void restoreGuest().then(() => {
        if (active && !service.current) setState((previous) => ({ ...previous, loading: false, status: "synced" }));
      });
    });
    return () => {
      stopWaiting?.();
      connectRef.current = null;
      active = false;
      request++;
      generation.current++;
      unsubscribe?.();
      stopProfile?.();
      sync.current?.stop();
    };
  }, [store]);
  const run = async (work: (firebase: FirebaseModule) => Promise<unknown>) => {
    if (!service.current || action.current) return;
    const ticket = lifetime.current;
    action.current = true;
    setState((previous) => ({ ...previous, working: true, error: "" }));
    try {
      await work(service.current);
    } catch (error) {
      if (ticket === lifetime.current)
        setState((previous) => ({ ...previous, error: service.current!.cloudError(error) }));
    } finally {
      action.current = false;
      if (ticket === lifetime.current) setState((previous) => ({ ...previous, working: false }));
    }
  };
  const runOnAccount: typeof run = async (work) => {
    if (!testing) return run(work);
    setState((previous) => ({ ...previous, error: "Đang ở chế độ thử. Hãy thoát chế độ thử để đổi tài khoản thật." }));
  };
  const actions: CloudActions = {
    login: async () => {
      // Normally prepared already; if not, load first (the browser may then ask to allow the popup).
      if (!service.current) await connectRef.current?.();
      await run((firebase) => firebase.loginGoogle());
    },
    prepare,
    setUsername: (name) =>
      runOnAccount(async () => {
        const uid = state.user?.uid;
        if (!uid || !profiles.current) return;
        await profiles.current.claimUsername(uid, name);
      }),
    setLeaderboardHidden: (hidden) =>
      runOnAccount(async () => {
        const uid = state.user?.uid;
        if (!uid || !state.account || !profiles.current) return;
        await profiles.current.setLeaderboardHidden(uid, hidden);
      }),
    logout: () => run((firebase) => firebase.logoutGoogle()),
    retry: () => sync.current?.retry(),
    decideGuest: (merge) =>
      runOnAccount(async () => {
        const profile = store.getState().profileKey;
        const ticket = lifetime.current;
        if (!profile.startsWith("user:")) return;
        const guest = merge ? await readSnapshot() : null;
        const result = await updateAccount(profile, (record) => {
          if (record.guestDecision) return record;
          const pending = guest
            ? [
                ...record.pending,
                importChange(guest, crypto.randomUUID(), deviceId(), generationOf(record.confirmed, record.pending)),
              ]
            : record.pending;
          const data = materialize(record.confirmed, pending);
          return {
            ...record,
            pending,
            guestDecision: true,
            snapshot: { ...data, session: record.snapshot.session, parked: record.snapshot.parked },
          };
        });
        if (ticket === lifetime.current && store.getState().profileKey === profile) {
          if (result.snapshot.revision >= store.getState().data.revision) store.setState({ data: result.snapshot });
          setState((previous) => ({ ...previous, guestAvailable: false }));
          sync.current?.retry();
        }
      }),
    acceptRestored: () =>
      runOnAccount(async () => {
        const profile = store.getState().profileKey;
        const ticket = lifetime.current;
        if (!profile.startsWith("user:")) return;
        const result = await updateAccount(profile, (record) => {
          const snapshot = materialize(record.confirmed);
          return { ...record, pending: [], snapshot };
        });
        if (ticket === lifetime.current && store.getState().profileKey === profile) {
          if (result.snapshot.revision >= store.getState().data.revision) store.setState({ data: result.snapshot });
          sync.current?.retry();
        }
      }),
  };
  return <CloudContext.Provider value={{ ...state, ...actions }}>{children}</CloudContext.Provider>;
}
export function useCloud() {
  const context = useContext(CloudContext);
  if (!context) throw new Error("Thiếu CloudProvider.");
  return context;
}
