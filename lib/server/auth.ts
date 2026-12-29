// Accounts and sessions: email + password (scrypt with a per-user salt), random session tokens of
// which only the SHA-256 hash is stored, 30-day expiry, and a shared demo account.
// Passwords and tokens are never logged.

import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { Db } from "./db";
import { ApiError } from "./http";
import type { Role, User } from "../apiTypes";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

export const SESSION_DAYS = 30;
export const DEMO_EMAIL = "demo@aerion-halo.example";
export type { Role, User } from "../apiTypes";

/** Hashes a password with a fresh 16-byte salt. Both are stored as hex. */
export async function hashPassword(pw: string, salt = randomBytes(16)) {
  const hash = await scrypt(pw, salt, 64);
  return { salt: salt.toString("hex"), hash: hash.toString("hex") };
}

/** Checks a password against a stored salt and hash in constant time. */
export async function checkPassword(pw: string, saltHex: string, hashHex: string) {
  const expected = Buffer.from(hashHex, "hex");
  const got = await scrypt(pw, Buffer.from(saltHex, "hex"), expected.length || 64);
  return expected.length === got.length && timingSafeEqual(expected, got);
}

export const tokenHash = (token: string) => createHash("sha256").update(token).digest("hex");

/** Emails listed in OWNER_EMAILS (comma-separated) see the full owner view. */
export function ownerEmails(env: Record<string, string | undefined> = process.env) {
  return new Set(
    (env.OWNER_EMAILS || "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
  );
}

type Row = { id: string; email: string; name: string; role: Role };

function toUser(r: Row, owners: Set<string>): User {
  const role: Role = r.role === "demo" ? "demo" : owners.has(r.email.toLowerCase()) ? "owner" : r.role;
  return { id: String(r.id), email: r.email, name: r.name, role };
}

/** Starts a session for `userId` and returns the raw token (sent once to the browser, never stored). */
export async function createSession(db: Db, userId: string) {
  const token = randomBytes(32).toString("base64url");
  await db.query(
    `INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + make_interval(days => $3))`,
    [tokenHash(token), userId, SESSION_DAYS],
  );
  // Tidy up this user's expired sessions while we're here.
  await db.query(`DELETE FROM sessions WHERE user_id = $1 AND expires_at < now()`, [userId]);
  return token;
}

export async function signUp(db: Db, email: string, password: string, name: string, owners = ownerEmails()) {
  if (email.toLowerCase() === DEMO_EMAIL)
    throw new ApiError(409, "That address is kept for the demo account. Use Try the demo instead.", "email_taken");
  const { salt, hash } = await hashPassword(password);
  const { rows } = await db.query<Row>(
    `INSERT INTO users (email, name, password_salt, password_hash) VALUES ($1, $2, $3, $4)
     ON CONFLICT ((lower(email))) DO NOTHING
     RETURNING id, email, name, role`,
    [email, name, salt, hash],
  );
  if (!rows[0]) throw new ApiError(409, "There's already an account with that email. Sign in instead.", "email_taken");
  const user = toUser(rows[0], owners);
  return { user, token: await createSession(db, user.id) };
}

export async function signIn(db: Db, email: string, password: string, owners = ownerEmails()) {
  const { rows } = await db.query<Row & { password_salt: string; password_hash: string }>(
    `SELECT id, email, name, role, password_salt, password_hash FROM users WHERE lower(email) = lower($1)`,
    [email],
  );
  const r = rows[0];
  // Hash even when there's no such user, so the reply time doesn't reveal which emails have accounts.
  const ok = r
    ? await checkPassword(password, r.password_salt, r.password_hash)
    : (await hashPassword(password), false);
  if (!r || !ok || r.role === "demo")
    throw new ApiError(401, "That email and password don't match.", "bad_credentials");
  const user = toUser(r, owners);
  return { user, token: await createSession(db, user.id) };
}

/** Signs into the shared demo account, creating it the first time. It has no usable password. */
export async function signInDemo(db: Db) {
  const { salt, hash } = await hashPassword(randomBytes(24).toString("hex"));
  const { rows } = await db.query<Row>(
    `INSERT INTO users (email, name, password_salt, password_hash, role) VALUES ($1, 'Demo visitor', $2, $3, 'demo')
     ON CONFLICT ((lower(email))) DO UPDATE SET role = 'demo'
     RETURNING id, email, name, role`,
    [DEMO_EMAIL, salt, hash],
  );
  const user = toUser(rows[0], new Set());
  return { user, token: await createSession(db, user.id) };
}

/** The signed-in user for a raw token, or null when it's missing, unknown or expired. */
export async function userForToken(db: Db, token: string | null, owners = ownerEmails()): Promise<User | null> {
  if (!token) return null;
  const { rows } = await db.query<Row>(
    `SELECT u.id, u.email, u.name, u.role FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [tokenHash(token)],
  );
  return rows[0] ? toUser(rows[0], owners) : null;
}

/** Like userForToken, but a 401 when nobody is signed in. */
export async function requireUser(db: Db, token: string | null, owners = ownerEmails()) {
  const user = await userForToken(db, token, owners);
  if (!user) throw new ApiError(401, "Please sign in again.", "signed_out");
  return user;
}

export async function signOut(db: Db, token: string | null) {
  if (token) await db.query(`DELETE FROM sessions WHERE token_hash = $1`, [tokenHash(token)]);
}
