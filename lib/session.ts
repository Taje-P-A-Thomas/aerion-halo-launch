// The signed-in account, kept in localStorage so a visit remembers it. Only the session token
// and the public user details are stored; the server keeps just the token's hash.

import { useSyncExternalStore } from "react";
import type { User } from "./apiTypes";

export type Session = { token: string; user: User };

const KEY = "aerion-session";
const listeners = new Set<() => void>();
let cached: Session | null | undefined;

function read(): Session | null {
  if (cached !== undefined) return cached;
  try {
    const raw = localStorage.getItem(KEY);
    const s = raw ? (JSON.parse(raw) as Session) : null;
    cached = s && typeof s.token === "string" && s.user ? s : null;
  } catch {
    cached = null;
  }
  return cached;
}

export function saveSession(s: Session | null) {
  cached = s;
  try {
    if (s) localStorage.setItem(KEY, JSON.stringify(s));
    else localStorage.removeItem(KEY);
  } catch {}
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    cached = undefined;
    l();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

/** The current session, or null when signed out (and during server rendering). */
export function useSession() {
  return useSyncExternalStore(subscribe, read, () => null);
}
