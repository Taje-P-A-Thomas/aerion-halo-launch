// A throwaway Postgres schema per test file, so files can run side by side on one test database.
// Without TEST_DATABASE_URL (as on a machine with no Postgres) the database tests are skipped.

import pg from "pg";
import { migrate } from "../../lib/server/db.ts";

export const TEST_URL = process.env.TEST_DATABASE_URL || "";
export const skip = TEST_URL ? false : "TEST_DATABASE_URL is not set";

/** A pool on a fresh, migrated schema called `name`. */
export async function freshPool(name) {
  const admin = new pg.Client({ connectionString: TEST_URL });
  await admin.connect();
  await admin.query(`DROP SCHEMA IF EXISTS ${name} CASCADE`);
  await admin.query(`CREATE SCHEMA ${name}`);
  await admin.end();
  const pool = new pg.Pool({ connectionString: TEST_URL, max: 6, options: `-c search_path=${name}` });
  await migrate(pool);
  return pool;
}

/** A tiny stand-in user object, as auth.userForToken returns. */
export const asUser = (row, role = "customer") => ({ id: String(row.id), email: row.email, name: "", role });
