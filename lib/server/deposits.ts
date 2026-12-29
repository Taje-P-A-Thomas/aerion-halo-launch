// Marks a server reservation's PayPal (sandbox) test deposit as paid, after asking PayPal itself.
// The deposit is worked out from the stored reservation, never from what the browser sends, and
// each PayPal order id can pay for one reservation only (a unique column, so it holds across servers).

import type { PaypalCheck } from "../paypalVerify";
import type { Db } from "./db";
import { ApiError } from "./http";
import { findReservation, toView, type ReservationRow } from "./reservations";

export type Verify = (orderId: string, amount: number) => Promise<PaypalCheck>;

/** PayPal order ids are upper-case letters and digits (17 today); allow some room. */
export const ORDER_ID = /^[A-Z0-9]{8,32}$/;

export async function payDeposit(
  db: Db,
  input: { code: string; email: string; orderId: string },
  verify: Verify,
  log: (msg: string) => void = console.warn,
) {
  if (!ORDER_ID.test(input.orderId)) throw new ApiError(400, "The PayPal order id is missing.", "order_invalid");
  const r = await findReservation(db, input.code, input.email);
  if (r.status !== "active")
    throw new ApiError(409, "That reservation is cancelled, so it can't take a deposit.", "cancelled");
  if (r.deposit_status === "paid")
    throw new ApiError(409, "The deposit for this reservation is already paid.", "already_paid");
  const { rows: used } = await db.query<{ id: string }>(
    `SELECT id FROM reservations WHERE paypal_order_id = $1 AND id <> $2`,
    [input.orderId, r.id],
  );
  if (used[0]) throw new ApiError(409, "That PayPal payment has already been used for a reservation.", "order_used");

  const check = await verify(input.orderId, r.deposit_due);
  if (!check.ok) {
    log(`PayPal order ${input.orderId} refused: ${check.reason}`);
    throw new ApiError(402, "PayPal did not confirm this payment for this deposit.", "not_confirmed");
  }
  if (check.status === "unverified") log(`PayPal order ${input.orderId} not verified: ${check.reason}`);
  const paid = check.status === "verified";
  try {
    const { rows } = await db.query<ReservationRow>(
      `UPDATE reservations SET deposit_status = $1, deposit_paid = $2, paypal_order_id = $3
       WHERE id = $4 AND status = 'active' AND deposit_status <> 'paid' RETURNING *`,
      [paid ? "paid" : "unverified", paid ? r.deposit_due : 0, input.orderId, r.id],
    );
    if (!rows[0]) throw new ApiError(409, "The deposit for this reservation is already paid.", "already_paid");
    return toView(rows[0]);
  } catch (e) {
    if ((e as { code?: string }).code === "23505")
      throw new ApiError(409, "That PayPal payment has already been used for a reservation.", "order_used");
    throw e;
  }
}
