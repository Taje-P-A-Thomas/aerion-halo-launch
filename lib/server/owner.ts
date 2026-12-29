// The owner view: totals per finish, the reservation list, a CSV export and restocking.
// The demo account sees the same view read-only, with customer emails masked.

import type { FinishId } from "../store";
import type { Db } from "./db";
import { ApiError } from "./http";
import type { FinishTotals, OwnerPage, ReservationView, User } from "../apiTypes";
import { listStock, toView, type ReservationRow } from "./reservations";

export const PAGE_SIZE = 25;
export const EXPORT_LIMIT = 5000;

/** Owners and the demo account may look; only owners may change anything. */
export function requireOwnerView(user: User) {
  if (user.role !== "owner" && user.role !== "demo")
    throw new ApiError(403, "This page is for the Aerion team.", "not_owner");
}

export function requireOwner(user: User) {
  if (user.role !== "owner")
    throw new ApiError(403, "The demo owner view is read-only. Sign in as the owner to change stock.", "read_only");
}

/** "t•••@gmail.com": enough to tell rows apart without showing a visitor's address to the demo. */
export function maskEmail(email: string) {
  const [local, domain = ""] = email.split("@");
  return `${local.slice(0, 1)}•••@${domain}`;
}

const viewFor = (user: User) => (r: ReservationRow) => {
  const v = toView(r);
  return user.role === "owner" ? v : { ...v, email: maskEmail(v.email) };
};

export async function ownerSummary(db: Db) {
  const stock = await listStock(db);
  const { rows } = await db.query<{
    finish: FinishId;
    active: string;
    cancelled: string;
    value: string;
    deposits: string;
  }>(
    `SELECT finish,
            count(*) FILTER (WHERE status = 'active') AS active,
            count(*) FILTER (WHERE status = 'cancelled') AS cancelled,
            COALESCE(SUM(total) FILTER (WHERE status = 'active'), 0) AS value,
            COALESCE(SUM(deposit_paid) FILTER (WHERE status = 'active'), 0) AS deposits
     FROM reservations GROUP BY finish`,
  );
  const { rows: waits } = await db.query<{ finish: FinishId; n: string }>(
    `SELECT finish, count(*) AS n FROM waitlist GROUP BY finish`,
  );
  const finishes: FinishTotals[] = stock.map((s) => {
    const r = rows.find((x) => x.finish === s.id);
    return {
      ...s,
      active: Number(r?.active ?? 0),
      cancelled: Number(r?.cancelled ?? 0),
      value: Number(r?.value ?? 0),
      depositsPaid: Number(r?.deposits ?? 0),
      waitlist: Number(waits.find((w) => w.finish === s.id)?.n ?? 0),
    };
  });
  const sum = (k: "active" | "value" | "depositsPaid" | "waitlist" | "remaining") =>
    finishes.reduce((n, f) => n + f[k], 0);
  return {
    finishes,
    totals: {
      active: sum("active"),
      value: sum("value"),
      depositsPaid: sum("depositsPaid"),
      waitlist: sum("waitlist"),
      remaining: sum("remaining"),
    },
  };
}

export type ListFilter = { finish?: FinishId; status?: "active" | "cancelled"; page: number };

function where(f: Omit<ListFilter, "page">) {
  const parts: string[] = [];
  const values: unknown[] = [];
  if (f.finish) parts.push(`finish = $${values.push(f.finish)}`);
  if (f.status) parts.push(`status = $${values.push(f.status)}`);
  return { sql: parts.length ? `WHERE ${parts.join(" AND ")}` : "", values };
}

export async function ownerReservations(db: Db, user: User, filter: ListFilter): Promise<OwnerPage> {
  const w = where(filter);
  const { rows: count } = await db.query<{ n: string }>(`SELECT count(*) AS n FROM reservations ${w.sql}`, w.values);
  const { rows } = await db.query<ReservationRow>(
    `SELECT * FROM reservations ${w.sql} ORDER BY created_at DESC LIMIT ${PAGE_SIZE} OFFSET $${w.values.length + 1}`,
    [...w.values, (filter.page - 1) * PAGE_SIZE],
  );
  const total = Number(count[0]?.n ?? 0);
  return {
    reservations: rows.map(viewFor(user)),
    page: filter.page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    total,
  };
}

/** One CSV cell: quoted, and a leading = + - @ neutralised so a spreadsheet won't run it as a formula. */
export function csvCell(v: unknown) {
  let s = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

const COLUMNS = [
  "code",
  "status",
  "finishName",
  "qty",
  "stereo",
  "units",
  "unitPrice",
  "total",
  "depositDue",
  "depositStatus",
  "depositPaid",
  "paypalOrderId",
  "email",
  "createdAt",
  "cancelledAt",
] as const satisfies readonly (keyof ReservationView)[];

export async function ownerCsv(db: Db, user: User, filter: Omit<ListFilter, "page">) {
  const w = where(filter);
  const { rows } = await db.query<ReservationRow>(
    `SELECT * FROM reservations ${w.sql} ORDER BY created_at DESC LIMIT ${EXPORT_LIMIT}`,
    w.values,
  );
  const lines = [COLUMNS.join(",")];
  for (const v of rows.map(viewFor(user))) lines.push(COLUMNS.map((c) => csvCell(v[c])).join(","));
  return lines.join("\r\n") + "\r\n";
}

/** Sets how many units of a finish the launch batch has. It can't drop below what's already spoken for. */
export async function setStock(db: Db, user: User, finish: FinishId, total: unknown) {
  requireOwner(user);
  if (typeof total !== "number" || !Number.isInteger(total) || total < 0 || total > 100_000)
    throw new ApiError(400, "Enter a whole number of speakers, up to 100,000.", "total_invalid");
  const stock = (await listStock(db)).find((s) => s.id === finish);
  if (!stock) throw new ApiError(400, "Choose a finish.", "finish_invalid");
  if (total < stock.reserved)
    throw new ApiError(409, `${stock.reserved} ${stock.name} speakers are already spoken for.`, "below_reserved");
  await db.query(`UPDATE launch_stock SET total = $1, updated_at = now() WHERE finish = $2`, [total, finish]);
  return (await listStock(db)).find((s) => s.id === finish)!;
}
