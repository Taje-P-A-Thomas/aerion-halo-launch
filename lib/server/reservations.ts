// Reservations and launch stock. The server owns every rule: prices and totals come from the
// launch_stock table, stock is checked under a row lock so two visitors can't buy the last unit,
// and a reservation can only be read or cancelled with its code and email, or by its signed-in owner.

import { randomInt } from "node:crypto";
import type { Pool } from "pg";
import { finishes, type FinishId } from "../store";
import { depositFor, makeCode, totalFor, unitsFor } from "../reserve";
import { inTransaction, type Db } from "./db";
import { ApiError } from "./http";
import type { DepositStatus, FinishStock, ReservationView, StockStatus, User } from "../apiTypes";

/** At most this many active reservations per email; the demo account recycles its oldest instead. */
export const ACTIVE_PER_EMAIL = 3;
/** Remaining units at or below this count show as "almost gone". */
export const LOW_STOCK = 25;

export type { FinishStock, ReservationView, StockStatus } from "../apiTypes";

export type ReservationRow = {
  id: string;
  code: string;
  finish: FinishId;
  qty: number;
  stereo: boolean;
  units: number;
  unit_price: number;
  total: number;
  deposit_due: number;
  deposit_status: DepositStatus;
  deposit_paid: number;
  paypal_order_id: string | null;
  status: "active" | "cancelled";
  email: string;
  user_id: string | null;
  created_at: Date;
  cancelled_at: Date | null;
};

const finishName = (id: string) => finishes.find((f) => f.id === id)?.name ?? id;

export function toView(r: ReservationRow): ReservationView {
  return {
    code: r.code,
    finish: r.finish,
    finishName: finishName(r.finish),
    qty: r.qty,
    stereo: r.stereo,
    units: r.units,
    unitPrice: r.unit_price,
    total: r.total,
    depositDue: r.deposit_due,
    depositStatus: r.deposit_status,
    depositPaid: r.deposit_paid,
    paypalOrderId: r.paypal_order_id,
    status: r.status,
    email: r.email,
    createdAt: new Date(r.created_at).toISOString(),
    cancelledAt: r.cancelled_at ? new Date(r.cancelled_at).toISOString() : null,
  };
}

export function stockStatus(remaining: number): StockStatus {
  return remaining <= 0 ? "sold_out" : remaining <= LOW_STOCK ? "low" : "available";
}

type StockRow = { finish: FinishId; name: string; price: number; total: number; sold_before: number; reserved: string };

const STOCK_SQL = `
  SELECT s.finish, s.name, s.price, s.total, s.sold_before,
         COALESCE(SUM(r.units) FILTER (WHERE r.status = 'active'), 0) AS reserved
  FROM launch_stock s LEFT JOIN reservations r ON r.finish = s.finish`;

function toStock(r: StockRow): FinishStock {
  const reserved = r.sold_before + Number(r.reserved);
  const remaining = Math.max(0, r.total - reserved);
  return {
    id: r.finish,
    name: r.name,
    price: r.price,
    total: r.total,
    reserved,
    remaining,
    status: stockStatus(remaining),
  };
}

/** Live stock for every finish, in the page's finish order. */
export async function listStock(db: Db): Promise<FinishStock[]> {
  const { rows } = await db.query<StockRow>(`${STOCK_SQL} GROUP BY s.finish`);
  const order = finishes.map((f) => f.id as string);
  return rows.map(toStock).sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
}

/** Stock for one finish. Inside a transaction, `lock` holds its row until commit. */
export async function stockFor(db: Db, finish: FinishId, lock = false): Promise<FinishStock> {
  if (lock) await db.query(`SELECT finish FROM launch_stock WHERE finish = $1 FOR UPDATE`, [finish]);
  const { rows } = await db.query<StockRow>(`${STOCK_SQL} WHERE s.finish = $1 GROUP BY s.finish`, [finish]);
  if (!rows[0]) throw new ApiError(400, "Choose a finish.", "finish_invalid");
  return toStock(rows[0]);
}

const serverCode = () => makeCode(() => randomInt(0, 1 << 30) / (1 << 30));

export type NewReservation = { finish: FinishId; qty: number; stereo: boolean; email: string };

/** Creates a reservation if the finish has enough stock left. The server works out every price. */
export async function createReservation(pool: Pool, input: NewReservation, user: User | null) {
  const email = (user ? user.email : input.email).trim().toLowerCase();
  const units = unitsFor(input.qty, input.stereo);
  return inTransaction(pool, async (c) => {
    const stock = await stockFor(c, input.finish, true);
    if (stock.remaining < units) {
      const message =
        stock.remaining === 0
          ? `${stock.name} is sold out for the first batch. Join the waitlist and we'll hold your place.`
          : `Only ${stock.remaining} ${stock.name} ${stock.remaining === 1 ? "speaker is" : "speakers are"} left. Choose fewer.`;
      throw new ApiError(409, message, stock.remaining === 0 ? "sold_out" : "not_enough", { stock });
    }
    // One reservation at a time per email, so the per-email cap holds even across finishes.
    await c.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [email]);
    const { rows: active } = await c.query<{ id: string }>(
      `SELECT id FROM reservations WHERE lower(email) = $1 AND status = 'active' ORDER BY created_at ASC FOR UPDATE`,
      [email],
    );
    if (active.length >= ACTIVE_PER_EMAIL) {
      if (user?.role !== "demo")
        throw new ApiError(
          409,
          `You already have ${ACTIVE_PER_EMAIL} active reservations. Cancel one to make another.`,
          "too_many",
        );
      // The shared demo account keeps only its newest reservations, so it stays tidy for every visitor.
      const extra = active.slice(0, active.length - ACTIVE_PER_EMAIL + 1).map((r) => r.id);
      await c.query(`UPDATE reservations SET status = 'cancelled', cancelled_at = now() WHERE id = ANY($1)`, [extra]);
    }
    const total = totalFor(input.qty, input.stereo, stock.price);
    for (let attempt = 0; attempt < 6; attempt++) {
      const { rows } = await c.query<ReservationRow>(
        `INSERT INTO reservations (code, finish, qty, stereo, units, unit_price, total, deposit_due, email, user_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         ON CONFLICT (code) DO NOTHING RETURNING *`,
        [
          serverCode(),
          input.finish,
          input.qty,
          input.stereo,
          units,
          stock.price,
          total,
          depositFor(units),
          email,
          user?.id ?? null,
        ],
      );
      if (rows[0]) return toView(rows[0]);
    }
    throw new Error("Could not make a unique reservation code");
  });
}

/** A reservation by code and email, or 404. The same reply for a wrong code and a wrong email. */
export async function findReservation(db: Db, code: string, email: string) {
  const { rows } = await db.query<ReservationRow>(
    `SELECT * FROM reservations WHERE code = $1 AND lower(email) = lower($2)`,
    [code, email],
  );
  if (!rows[0]) throw new ApiError(404, "We couldn't find a reservation with that code and email.", "not_found");
  return rows[0];
}

/** Reservations made while signed in to this account, newest first. */
export async function myReservations(db: Db, user: User, limit = 20) {
  const { rows } = await db.query<ReservationRow>(
    `SELECT * FROM reservations WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2`,
    [user.id, limit],
  );
  return rows.map(toView);
}

/** Cancels an active reservation, which gives its units back to the launch stock. */
export async function cancelReservation(db: Db, code: string, who: { email?: string; user?: User | null }) {
  const { rows } = await db.query<ReservationRow>(
    `UPDATE reservations SET status = 'cancelled', cancelled_at = now()
     WHERE code = $1 AND status = 'active' AND (lower(email) = lower($2) OR user_id = $3)
     RETURNING *`,
    [code, who.email ?? "", who.user?.id ?? null],
  );
  if (rows[0]) return toView(rows[0]);
  const { rows: existing } = await db.query<{ status: string }>(
    `SELECT status FROM reservations WHERE code = $1 AND (lower(email) = lower($2) OR user_id = $3)`,
    [code, who.email ?? "", who.user?.id ?? null],
  );
  if (existing[0]?.status === "cancelled")
    throw new ApiError(409, "That reservation is already cancelled.", "already_cancelled");
  throw new ApiError(404, "We couldn't find a reservation with that code and email.", "not_found");
}
