import { useSyncExternalStore } from "react";

// US English on the server and for the first browser render (so the two match), then the
// visitor's own language for numbers and money.
const noop = () => () => {};
export function useLocaleTag(): string {
  return useSyncExternalStore(
    noop,
    () => navigator.language || "en-US",
    () => "en-US",
  );
}

/** Whole US dollars, written the way the given locale writes them. */
export function usd(n: number, tag = "en-US"): string {
  return new Intl.NumberFormat(tag, { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}
