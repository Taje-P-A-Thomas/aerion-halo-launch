// The reservation the page shows on its ticket, from the server or (offline) made on the device.
// It's also kept in localStorage as the offline copy. Pure helpers, so they can be tested.

import type { DepositStatus, ReservationStatus, ReservationView } from "./apiTypes";
import { finishes, type FinishId } from "./store";

export type Ticket = {
  code: string;
  finish: FinishId;
  finishName: string;
  units: number;
  total: number;
  createdAt: string;
  email: string;
  depositDue: number;
  depositStatus: DepositStatus;
  depositPaid: number;
  paypalOrderId: string | null;
  status: ReservationStatus;
  /** "server": saved in the database and can be found by code + email. "device": this browser only. */
  source: "server" | "device";
};

export const TICKET_KEY = "aerion-reservation";

export function fromServer(r: ReservationView): Ticket {
  return {
    code: r.code,
    finish: r.finish,
    finishName: r.finishName,
    units: r.units,
    total: r.total,
    createdAt: r.createdAt,
    email: r.email,
    depositDue: r.depositDue,
    depositStatus: r.depositStatus,
    depositPaid: r.depositPaid,
    paypalOrderId: r.paypalOrderId,
    status: r.status,
    source: "server",
  };
}

type Legacy = {
  code?: unknown;
  finish?: unknown;
  qty?: unknown;
  total?: unknown;
  at?: unknown;
  deposit?: unknown;
  paypalOrderId?: unknown;
  paymentStatus?: unknown;
};

/**
 * Reads the saved copy: today's Ticket, or the older shape this page saved before it had a server
 * ({ code, finish: name, qty: units, total, at, deposit?, paypalOrderId?, paymentStatus? }).
 */
export function parseSaved(raw: string | null): Ticket | null {
  if (!raw) return null;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!v || typeof v !== "object") return null;
  const t = v as Partial<Ticket> & Legacy;
  if (typeof t.code !== "string") return null;
  if (t.source === "server" || t.source === "device") return t as Ticket;
  const f = finishes.find((x) => x.name === String(t.finish) || x.id === String(t.finish)) ?? finishes[0];
  const units = typeof t.qty === "number" ? t.qty : 1;
  const deposit = typeof t.deposit === "number" ? t.deposit : 0;
  const verified = t.paymentStatus === "verified";
  return {
    code: t.code,
    finish: f.id,
    finishName: f.name,
    units,
    total: typeof t.total === "number" ? t.total : units * f.price,
    createdAt: typeof t.at === "string" ? t.at : new Date().toISOString(),
    email: "",
    depositDue: deposit,
    depositStatus: deposit ? (verified ? "paid" : "unverified") : "none",
    depositPaid: verified ? deposit : 0,
    paypalOrderId: typeof t.paypalOrderId === "string" ? t.paypalOrderId : null,
    status: "active",
    source: "device",
  };
}

export function loadTicket(): Ticket | null {
  try {
    return parseSaved(localStorage.getItem(TICKET_KEY));
  } catch {
    return null;
  }
}

export function storeTicket(t: Ticket | null) {
  try {
    if (t) localStorage.setItem(TICKET_KEY, JSON.stringify(t));
    else localStorage.removeItem(TICKET_KEY);
  } catch {}
}
