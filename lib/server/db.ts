// Postgres connection and schema for the reservation backend.
// One small pool per server instance (serverless functions keep it warm between requests).
// The schema is created on first use with idempotent statements, and the launch stock is seeded once.

import { Pool, type PoolClient, type QueryResultRow } from "pg";
import { finishes } from "../store";

/** Anything that can run a parameterised query: the pool or a client inside a transaction. */
export type Db = {
  query: <R extends QueryResultRow = QueryResultRow>(text: string, values?: unknown[]) => Promise<{ rows: R[] }>;
};

/** Raised when DATABASE_URL isn't set, so routes can answer 503 and the page falls back to on-device mode. */
export class NoDatabaseError extends Error {
  constructor() {
    super("DATABASE_URL is not set");
    this.name = "NoDatabaseError";
  }
}

/** Launch stock per finish for the first batch: total made, and units already spoken for before this site. */
export const LAUNCH_STOCK: Record<string, { total: number; soldBefore: number }> = {
  graphite: { total: 600, soldBefore: 412 },
  sand: { total: 400, soldBefore: 251 },
  coral: { total: 250, soldBefore: 232 },
  ocean: { total: 300, soldBefore: 300 },
};

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  email TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  password_salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'owner', 'demo')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_key ON users (lower(email));

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions (user_id);

CREATE TABLE IF NOT EXISTS rate_hits (
  bucket TEXT NOT NULL,
  at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS rate_hits_bucket_at_idx ON rate_hits (bucket, at);

CREATE TABLE IF NOT EXISTS launch_stock (
  finish TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  price INTEGER NOT NULL CHECK (price > 0),
  total INTEGER NOT NULL CHECK (total >= 0),
  sold_before INTEGER NOT NULL DEFAULT 0 CHECK (sold_before >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS reservations (
  id BIGSERIAL PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  finish TEXT NOT NULL REFERENCES launch_stock(finish),
  qty INTEGER NOT NULL CHECK (qty BETWEEN 1 AND 4),
  stereo BOOLEAN NOT NULL,
  units INTEGER NOT NULL CHECK (units BETWEEN 1 AND 8),
  unit_price INTEGER NOT NULL,
  total INTEGER NOT NULL CHECK (total >= 0),
  deposit_due INTEGER NOT NULL CHECK (deposit_due >= 0),
  email TEXT NOT NULL,
  user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'cancelled')),
  deposit_status TEXT NOT NULL DEFAULT 'none' CHECK (deposit_status IN ('none', 'paid', 'unverified')),
  deposit_paid INTEGER NOT NULL DEFAULT 0 CHECK (deposit_paid >= 0),
  paypal_order_id TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  cancelled_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS reservations_finish_status_idx ON reservations (finish, status);
CREATE INDEX IF NOT EXISTS reservations_email_idx ON reservations (lower(email));
CREATE INDEX IF NOT EXISTS reservations_user_idx ON reservations (user_id);

CREATE TABLE IF NOT EXISTS waitlist (
  id BIGSERIAL PRIMARY KEY,
  finish TEXT NOT NULL REFERENCES launch_stock(finish),
  email TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS waitlist_finish_email_key ON waitlist (finish, lower(email));
`;

/** Creates the tables if they're missing and seeds the launch stock rows that aren't there yet. */
export async function migrate(db: Db) {
  await db.query(SCHEMA);
  for (const f of finishes) {
    const stock = LAUNCH_STOCK[f.id];
    await db.query(
      `INSERT INTO launch_stock (finish, name, price, total, sold_before) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (finish) DO NOTHING`,
      [f.id, f.name, f.price, stock.total, stock.soldBefore],
    );
  }
}

let pool: Pool | null = null;
let ready: Promise<void> | null = null;

function isLocal(url: string) {
  try {
    const host = new URL(url).hostname;
    return host === "localhost" || host === "127.0.0.1" || host === "::1";
  } catch {
    return false;
  }
}

/** A pool for `url`, sized for serverless (max 3), with TLS unless it's a local database. */
export function createPool(url: string) {
  return new Pool({
    connectionString: url,
    max: 3,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 8_000,
    ssl: isLocal(url) ? false : true,
  });
}

/** The shared pool, with the schema ready. Throws NoDatabaseError when DATABASE_URL isn't set. */
export async function getDb(env: Record<string, string | undefined> = process.env): Promise<Pool> {
  const url = (env.DATABASE_URL || "").trim();
  if (!url) throw new NoDatabaseError();
  if (!pool) pool = createPool(url);
  if (!ready) {
    const p = pool;
    // A transaction-scoped lock (it works through Neon's pooler too), so two cold starts don't race on CREATE TABLE.
    ready = inTransaction(p, async (c) => {
      await c.query(`SELECT pg_advisory_xact_lock(7212026)`);
      await migrate(c);
    }).catch((e) => {
      ready = null;
      throw e;
    });
  }
  await ready;
  return pool;
}

/** Runs `fn` in a transaction on its own client, committing on success and rolling back on any error. */
export async function inTransaction<T>(pool: Pool, fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const out = await fn(client);
    await client.query("COMMIT");
    return out;
  } catch (e) {
    await client.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

/** Closes the shared pool (used by tests and scripts; serverless instances just end). */
export async function closeDb() {
  const p = pool;
  pool = null;
  ready = null;
  await p?.end();
}
