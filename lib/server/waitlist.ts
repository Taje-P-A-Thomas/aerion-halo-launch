// The waitlist for a finish that has sold out: one place per email per finish.

import type { FinishId } from "../store";
import type { Db } from "./db";
import { ApiError } from "./http";
import { stockFor } from "./reservations";

/** Adds `email` to the waitlist for a sold-out finish and returns its place in the queue. */
export async function joinWaitlist(db: Db, finish: FinishId, email: string) {
  const stock = await stockFor(db, finish);
  if (stock.remaining > 0)
    throw new ApiError(409, `${stock.name} is still available, so you can reserve it now.`, "in_stock", { stock });
  await db.query(
    `INSERT INTO waitlist (finish, email) VALUES ($1, $2) ON CONFLICT (finish, (lower(email))) DO NOTHING`,
    [finish, email],
  );
  const { rows } = await db.query<{ place: string }>(
    `SELECT count(*) AS place FROM waitlist
     WHERE finish = $1 AND created_at <= (SELECT created_at FROM waitlist WHERE finish = $1 AND lower(email) = lower($2))`,
    [finish, email],
  );
  return { finish, finishName: stock.name, place: Number(rows[0]?.place ?? 1) };
}
