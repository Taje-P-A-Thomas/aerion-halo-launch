import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  DEMO_EMAIL,
  checkPassword,
  hashPassword,
  ownerEmails,
  requireUser,
  signIn,
  signInDemo,
  signOut,
  signUp,
  userForToken,
} from "../lib/server/auth.ts";
import { hit } from "../lib/server/rateLimit.ts";
import { freshPool, skip } from "./support/db.mjs";

const none = new Set();

test("passwords hash with a per-user salt and check in constant time", async () => {
  const a = await hashPassword("correct horse");
  const b = await hashPassword("correct horse");
  assert.notEqual(a.salt, b.salt);
  assert.notEqual(a.hash, b.hash);
  assert.equal(await checkPassword("correct horse", a.salt, a.hash), true);
  assert.equal(await checkPassword("wrong horse", a.salt, a.hash), false);
});

test("OWNER_EMAILS is a comma-separated, case-insensitive list", () => {
  assert.deepEqual([...ownerEmails({ OWNER_EMAILS: " A@x.com, b@Y.com ,," })], ["a@x.com", "b@y.com"]);
  assert.equal(ownerEmails({}).size, 0);
});

describe("accounts and sessions", { skip }, () => {
  let db;
  before(async () => (db = await freshPool("test_auth")));
  after(async () => db?.end());

  test("sign up, then sign in with any letter case; wrong passwords are refused", async () => {
    const { user, token } = await signUp(db, "maya@example.com", "s3cret-pass", "Maya", none);
    assert.equal(user.role, "customer");
    assert.equal(token.length, 43);
    await assert.rejects(signUp(db, "MAYA@example.com", "another-pass", "", none), { status: 409 });
    const again = await signIn(db, "Maya@Example.com", "s3cret-pass", none);
    assert.equal(again.user.id, user.id);
    await assert.rejects(signIn(db, "maya@example.com", "nope-nope", none), { status: 401 });
    await assert.rejects(signIn(db, "nobody@example.com", "s3cret-pass", none), { status: 401 });
  });

  test("only the SHA-256 of a session token is stored, and signing out ends it", async () => {
    const { token } = await signUp(db, "theo@example.com", "s3cret-pass", "", none);
    const { rows } = await db.query("SELECT token_hash FROM sessions");
    assert.ok(rows.every((r) => r.token_hash !== token));
    assert.ok(rows.some((r) => r.token_hash === createHash("sha256").update(token).digest("hex")));
    assert.equal((await userForToken(db, token, none)).email, "theo@example.com");
    await signOut(db, token);
    assert.equal(await userForToken(db, token, none), null);
    await assert.rejects(requireUser(db, token, none), { status: 401 });
  });

  test("expired sessions don't count", async () => {
    const { token } = await signUp(db, "old@example.com", "s3cret-pass", "", none);
    await db.query("UPDATE sessions SET expires_at = now() - interval '1 minute'");
    assert.equal(await userForToken(db, token, none), null);
  });

  test("sessions last 30 days", async () => {
    await signUp(db, "fresh@example.com", "s3cret-pass", "", none);
    const { rows } = await db.query(
      "SELECT round(extract(epoch FROM expires_at - created_at) / 86400) AS days FROM sessions ORDER BY created_at DESC LIMIT 1",
    );
    assert.equal(Number(rows[0].days), 30);
  });

  test("an email in OWNER_EMAILS signs in as the owner", async () => {
    await signUp(db, "boss@example.com", "s3cret-pass", "", none);
    const { user } = await signIn(db, "boss@example.com", "s3cret-pass", new Set(["boss@example.com"]));
    assert.equal(user.role, "owner");
  });

  test("the demo account signs in with one tap but never with a password", async () => {
    const a = await signInDemo(db);
    const b = await signInDemo(db);
    assert.equal(a.user.id, b.user.id);
    assert.equal(a.user.role, "demo");
    assert.equal(a.user.email, DEMO_EMAIL);
    await assert.rejects(signUp(db, DEMO_EMAIL, "s3cret-pass", "", none), { status: 409 });
    await assert.rejects(signIn(db, DEMO_EMAIL, "anything-at-all", none), { status: 401 });
    // The demo role can't be gained through OWNER_EMAILS either.
    assert.equal((await userForToken(db, a.token, new Set([DEMO_EMAIL]))).role, "demo");
  });

  test("the rate limit allows 10 tries in the window, then answers 429", async () => {
    const limit = { max: 10, windowMinutes: 10 };
    for (let i = 0; i < 10; i++) await hit(db, "signin:ip-a", limit);
    await assert.rejects(hit(db, "signin:ip-a", limit), { status: 429 });
    await hit(db, "signin:ip-b", limit);
    await db.query("UPDATE rate_hits SET at = now() - interval '11 minutes' WHERE bucket = 'signin:ip-a'");
    await hit(db, "signin:ip-a", limit);
  });
});
