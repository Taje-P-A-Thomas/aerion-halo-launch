// What POST /api/deposit does, kept apart from the route so it can be tested without a server.
// The browser sends the PayPal order id with the quantity and stereo choice; the server works out
// the deposit itself and asks PayPal whether that order really paid it.
//
// This site has no database: reservations live in the visitor's browser. So the server checks the
// payment and answers, but stores nothing. Each order id is accepted once per running server
// (remembered in memory), which stops a page from reusing an id straight away, but not across
// restarts or separate server instances.

import type { PaypalCheck, PaymentStatus } from "./paypalVerify";
import { depositFor, MAX_QTY, MIN_QTY, unitsFor } from "./reserve";

export type DepositAnswer =
  | { status: 200; body: { payment: PaymentStatus; units: number; deposit: number } }
  | { status: 400 | 402 | 409 | 503; body: { error: string } };

type Deps = {
  verify: (orderId: string, amount: number) => Promise<PaypalCheck>;
  paypalOn: boolean;
  used?: Set<string>;
  log?: (msg: string) => void;
};

const usedOrderIds = new Set<string>();

// PayPal order ids are upper-case letters and digits (17 today); allow some room.
export const ORDER_ID = /^[A-Z0-9]{8,32}$/;

export async function checkDeposit(body: unknown, { verify, paypalOn, used = usedOrderIds, log = console.warn }: Deps) {
  const fail = (status: 400 | 402 | 409 | 503, error: string): DepositAnswer => ({ status, body: { error } });
  if (!paypalOn) return fail(503, "PayPal is not switched on for this site.");
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const orderId = b.orderId;
  if (typeof orderId !== "string" || !ORDER_ID.test(orderId)) return fail(400, "The PayPal order id is missing.");
  const qty = b.qty;
  if (typeof qty !== "number" || !Number.isInteger(qty) || qty < MIN_QTY || qty > MAX_QTY)
    return fail(400, `Choose between ${MIN_QTY} and ${MAX_QTY} speakers.`);
  if (typeof b.stereo !== "boolean") return fail(400, "Say whether this is a stereo pair.");
  const units = unitsFor(qty, b.stereo);
  const deposit = depositFor(units);
  if (used.has(orderId)) return fail(409, "That PayPal payment has already been used for a reservation.");
  // Held before asking PayPal, so two requests with the same id can't both get through.
  used.add(orderId);
  const check = await verify(orderId, deposit);
  if (!check.ok) {
    used.delete(orderId);
    log(`PayPal order ${orderId} refused: ${check.reason}`);
    return fail(402, "PayPal did not confirm this payment for this deposit.");
  }
  if (check.status === "unverified") log(`PayPal order ${orderId} not verified: ${check.reason}`);
  return { status: 200, body: { payment: check.status, units, deposit } } satisfies DepositAnswer;
}
