// Browser-side calls for the reservation flow. Each one talks to this site's API and returns the
// API result, so the components can show the right state (or fall back to the device when offline).

import { api, type ApiResult } from "./api";
import type { FinishStock, ReservationView } from "./apiTypes";
import { applyStock } from "./stockStore";
import type { PaymentStatus } from "./paypalVerify";
import type { FinishId } from "./store";

type WithStock = { reservation: ReservationView; stock: FinishStock };

function keepStock<T extends { stock?: FinishStock }>(r: ApiResult<T>) {
  if (r.ok && r.data.stock) applyStock(r.data.stock);
  else if (!r.ok && r.body.stock && typeof r.body.stock === "object") applyStock(r.body.stock as FinishStock);
  return r;
}

export async function createReservation(
  input: { finish: FinishId; qty: number; stereo: boolean; email: string },
  token: string | null,
) {
  return keepStock(await api<WithStock>("/api/reservations", { method: "POST", body: input, token }));
}

export function findReservation(code: string, email: string) {
  return api<{ reservation: ReservationView }>("/api/reservations/find", { method: "POST", body: { code, email } });
}

export async function cancelReservation(code: string, email: string, token: string | null) {
  return keepStock(
    await api<WithStock>("/api/reservations/cancel", {
      method: "POST",
      body: { code, email: email || undefined },
      token,
    }),
  );
}

export function payDeposit(code: string, email: string, orderId: string) {
  return api<{ reservation: ReservationView; payment: PaymentStatus }>("/api/deposit", {
    method: "POST",
    body: { code, email, orderId },
    timeoutMs: 15000,
  });
}

/** On-device mode: the server only checks the PayPal order and stores nothing. */
export function checkDepositOnly(orderId: string, qty: number, stereo: boolean) {
  return api<{ payment: PaymentStatus; units: number; deposit: number }>("/api/deposit", {
    method: "POST",
    body: { orderId, qty, stereo },
    timeoutMs: 15000,
  });
}

export async function joinWaitlist(finish: FinishId, email: string) {
  return api<{ finish: FinishId; finishName: string; place: number }>("/api/waitlist", {
    method: "POST",
    body: { finish, email },
  });
}

export function myReservations(token: string) {
  return api<{ reservations: ReservationView[] }>("/api/reservations", { token });
}
