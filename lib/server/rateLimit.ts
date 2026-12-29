// A sliding-window rate limit kept in Postgres, so it holds across serverless instances.

import type { Db } from "./db";
import { ApiError } from "./http";

export type Limit = { max: number; windowMinutes: number };

export const LIMITS = {
  signIn: { max: 10, windowMinutes: 10 },
  demo: { max: 30, windowMinutes: 10 },
  lookup: { max: 30, windowMinutes: 10 },
  reserve: { max: 20, windowMinutes: 60 },
  waitlist: { max: 20, windowMinutes: 60 },
} satisfies Record<string, Limit>;

/**
 * Counts one hit for `bucket` and throws a 429 when there have already been `max` hits in the window.
 * Old hits for the bucket are cleared on the way, so the table stays small.
 */
export async function hit(db: Db, bucket: string, { max, windowMinutes }: Limit) {
  await db.query(`DELETE FROM rate_hits WHERE bucket = $1 AND at < now() - make_interval(mins => $2)`, [
    bucket,
    windowMinutes,
  ]);
  const { rows } = await db.query<{ n: string }>(`SELECT count(*) AS n FROM rate_hits WHERE bucket = $1`, [bucket]);
  if (Number(rows[0]?.n ?? 0) >= max)
    throw new ApiError(429, `Too many tries. Please wait ${windowMinutes} minutes and try again.`, "rate_limited");
  await db.query(`INSERT INTO rate_hits (bucket) VALUES ($1)`, [bucket]);
}
