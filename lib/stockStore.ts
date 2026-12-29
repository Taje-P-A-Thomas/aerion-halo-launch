// Live launch stock shared by every part of the page that shows it. Fetched from /api/stock on
// first use and every 30 seconds while the tab is visible. `live` is false when the server or its
// database can't be reached; the page then reserves on the device as it always did.

import { useEffect, useSyncExternalStore } from "react";
import { api } from "./api";
import type { FinishStock } from "./apiTypes";
import type { FinishId } from "./store";

export type StockState = { live: boolean; loaded: boolean; byFinish: Partial<Record<FinishId, FinishStock>> };

let state: StockState = { live: false, loaded: false, byFinish: {} };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Puts fresh numbers for one or more finishes into the shared state (e.g. from a reservation reply). */
export function applyStock(list: FinishStock[] | FinishStock) {
  const byFinish = { ...state.byFinish };
  for (const s of Array.isArray(list) ? list : [list]) byFinish[s.id] = s;
  state = { live: true, loaded: true, byFinish };
  emit();
}

let inFlight: Promise<void> | null = null;

export function refreshStock() {
  if (!inFlight)
    inFlight = api<{ finishes: FinishStock[] }>("/api/stock")
      .then((r) => {
        if (r.ok) applyStock(r.data.finishes);
        else if (r.offline) {
          state = { ...state, live: false, loaded: true };
          emit();
        }
      })
      .finally(() => {
        inFlight = null;
      });
  return inFlight;
}

let users = 0;
let timer: ReturnType<typeof setInterval> | null = null;

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** The live stock; the first component to use it starts the polling, the last one stops it. */
export function useStock() {
  useEffect(() => {
    users++;
    if (users === 1) {
      refreshStock();
      timer = setInterval(() => {
        if (document.visibilityState === "visible") refreshStock();
      }, 30000);
    }
    return () => {
      users--;
      if (users === 0 && timer) {
        clearInterval(timer);
        timer = null;
      }
    };
  }, []);
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => state,
  );
}
