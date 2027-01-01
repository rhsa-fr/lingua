"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  getServerSessionSnapshot,
  getSessionSnapshot,
  removeTokens,
  saveTokens,
  subscribeSession,
} from "@/lib/session-store";
import type { TokenPair } from "@/lib/types";

interface SessionContextValue {
  accessToken: string | null;
  refreshToken: string | null;
  ready: boolean;
  setTokens: (pair: TokenPair) => void;
  clearSession: () => void;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const snapshot = useSyncExternalStore(
    subscribeSession,
    getSessionSnapshot,
    getServerSessionSnapshot,
  );

  const setTokens = useCallback((pair: TokenPair) => saveTokens(pair), []);
  const clearSession = useCallback(() => removeTokens(), []);

  const value = useMemo(
    () => ({
      accessToken: snapshot.accessToken,
      refreshToken: snapshot.refreshToken,
      ready: snapshot.ready,
      setTokens,
      clearSession,
    }),
    [snapshot, setTokens, clearSession],
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function useSession(): SessionContextValue {
  const context = useContext(SessionContext);
  if (!context) {
    throw new Error("useSession must be used inside SessionProvider");
  }
  return context;
}
