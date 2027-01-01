import type { TokenPair } from "@/lib/types";

const ACCESS_KEY = "lingua.access_token";
const REFRESH_KEY = "lingua.refresh_token";

export interface SessionSnapshot {
  ready: boolean;
  accessToken: string | null;
  refreshToken: string | null;
}

const SERVER_SNAPSHOT: SessionSnapshot = {
  ready: false,
  accessToken: null,
  refreshToken: null,
};

let cached: SessionSnapshot | null = null;
const listeners = new Set<() => void>();

function readClientSnapshot(): SessionSnapshot {
  let accessToken: string | null = null;
  let refreshToken: string | null = null;
  let storageAvailable = true;
  try {
    accessToken = window.localStorage.getItem(ACCESS_KEY);
    refreshToken = window.localStorage.getItem(REFRESH_KEY);
  } catch {
    storageAvailable = false;
  }

  if (!storageAvailable) {
    // Keep an in-memory session when storage is blocked (privacy modes).
    if (cached?.ready) return cached;
    cached = { ready: true, accessToken: null, refreshToken: null };
    return cached;
  }

  if (
    cached?.ready &&
    cached.accessToken === accessToken &&
    cached.refreshToken === refreshToken
  ) {
    return cached;
  }

  cached = { ready: true, accessToken, refreshToken };
  return cached;
}

function emit(): void {
  for (const listener of listeners) listener();
}

export function subscribeSession(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (
      event.key === null ||
      event.key === ACCESS_KEY ||
      event.key === REFRESH_KEY
    ) {
      cached = null;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function getSessionSnapshot(): SessionSnapshot {
  return readClientSnapshot();
}

export function getServerSessionSnapshot(): SessionSnapshot {
  return SERVER_SNAPSHOT;
}

export function saveTokens(pair: TokenPair): void {
  try {
    window.localStorage.setItem(ACCESS_KEY, pair.access_token);
    window.localStorage.setItem(REFRESH_KEY, pair.refresh_token);
  } catch {
    // Keep the in-memory session even when persistence is blocked.
  }
  cached = {
    ready: true,
    accessToken: pair.access_token,
    refreshToken: pair.refresh_token,
  };
  emit();
}

export function removeTokens(): void {
  try {
    window.localStorage.removeItem(ACCESS_KEY);
    window.localStorage.removeItem(REFRESH_KEY);
  } catch {
    // Ignore storage errors; the in-memory session still clears.
  }
  cached = { ready: true, accessToken: null, refreshToken: null };
  emit();
}
