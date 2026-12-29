import { after, before, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  ACTIVE_PER_EMAIL,
  cancelReservation,
  createReservation,
  findReservation,
  listStock,
  myReservations,
  stockFor,
} from "../lib/server/reservations.ts";
import { joinWaitlist } from "../lib/server/waitlist.ts";
import { freshPool, skip } from "./support/db.mjs";

const maya = { id: "0", email: "maya@example.com", name: "", role: "customer" };
const order = (over = {}) => ({ finish: "graphite", qty: 1, stereo: false, email: "guest@example.com", ...over });

describe("reservations and launch stock", { skip }, () => {
  let db;
  before(async () => {
    db = await freshPool("test_reservations");
    const { rows } = await db.query(
      "INSERT INTO users (email, password_salt, password_hash) VALUES ('maya@example.com', 'x', 'x'), ('theo@example.com', 'x', 'x') RETURNING id",
    );
    maya.id = String(rows[0].id);
  });
  after(async () => db?.end());
  beforeEach(async () => {
    await db.query("DELETE FROM waitlist; DELETE FROM reservations");
    await db.query("UPDATE launch_stock SET total = 600, sold_before = 412 WHERE finish = 'graphite'");
    await db.query("UPDATE launch_stock SET total = 300, sold_before = 300 WHERE finish = 'ocean'");
  });

  test("the seeded batch has stock in every finish but Ocean", async () => {
    const stock = await listStock(db);
    assert.deepEqual(
      stock.map((s) => [s.id, s.remaining, s.status]),
      [
        ["graphite", 188, "available"],
        ["sand", 149, "available"],
        ["coral", 18, "low"],
        ["ocean", 0, "sold_out"],
      ],
    );
  });

  test("the server prices the order itself and takes the units off the stock", async () => {
    const r = await createReservation(db, order({ finish: "coral", qty: 2, stereo: true, total: 1 }), null);
    assert.match(r.code, /^HALO-[A-HJ-NP-Z2-9]{6}$/);
    assert.equal(r.units, 4);
    assert.equal(r.unitPrice, 369);
    assert.equal(r.total, 369 * 4 - 80);
    assert.equal(r.depositDue, 200);
    assert.equal(r.depositStatus, "none");
    assert.equal((await stockFor(db, "coral")).remaining, 14);
  });

  test("a sold-out finish is refused with the live stock, and asking for too many says how many are left", async () => {
    await assert.rejects(createReservation(db, order({ finish: "ocean" }), null), (e) => {
      assert.equal(e.status, 409);
      assert.equal(e.code, "sold_out");
      assert.equal(e.extra.stock.remaining, 0);
      return true;
    });
    await db.query("UPDATE launch_stock SET sold_before = 597 WHERE finish = 'graphite'");
    await assert.rejects(createReservation(db, order({ qty: 4 }), null), { status: 409, code: "not_enough" });
  });

  test("two visitors can't both get the last units", async () => {
    await db.query("UPDATE launch_stock SET sold_before = 597 WHERE finish = 'graphite'");
    const tries = await Promise.allSettled(
      Array.from({ length: 6 }, (_, i) => createReservation(db, order({ email: `v${i}@example.com` }), null)),
    );
    assert.equal(tries.filter((t) => t.status === "fulfilled").length, 3);
    assert.equal((await stockFor(db, "graphite")).remaining, 0);
  });

  test("find needs the code and the email it was made with", async () => {
    const r = await createReservation(db, order(), null);
    assert.equal((await findReservation(db, r.code, "GUEST@example.com")).code, r.code);
    await assert.rejects(findReservation(db, r.code, "someone@example.com"), { status: 404 });
    await assert.rejects(findReservation(db, "HALO-ZZZZZZ", "guest@example.com"), { status: 404 });
  });

  test("cancelling gives the units back, once", async () => {
    const r = await createReservation(db, order({ qty: 3 }), null);
    assert.equal((await stockFor(db, "graphite")).remaining, 185);
    await assert.rejects(cancelReservation(db, r.code, { email: "other@example.com" }), { status: 404 });
    const c = await cancelReservation(db, r.code, { email: "guest@example.com" });
    assert.equal(c.status, "cancelled");
    assert.ok(c.cancelledAt);
    assert.equal((await stockFor(db, "graphite")).remaining, 188);
    await assert.rejects(cancelReservation(db, r.code, { email: "guest@example.com" }), { status: 409 });
  });

  test("signed in, a reservation uses the account's email and only that account sees or cancels it", async () => {
    const r = await createReservation(db, order({ email: "ignored@example.com" }), maya);
    assert.equal(r.email, "maya@example.com");
    assert.deepEqual(
      (await myReservations(db, maya)).map((x) => x.code),
      [r.code],
    );
    const theo = { ...maya, id: String(Number(maya.id) + 1), email: "theo@example.com" };
    assert.equal((await myReservations(db, theo)).length, 0);
    await assert.rejects(cancelReservation(db, r.code, { user: theo }), { status: 404 });
    assert.equal((await cancelReservation(db, r.code, { user: maya })).status, "cancelled");
  });

  test(`each email can hold ${ACTIVE_PER_EMAIL} active reservations`, async () => {
    for (let i = 0; i < ACTIVE_PER_EMAIL; i++) await createReservation(db, order(), null);
    await assert.rejects(createReservation(db, order({ email: "GUEST@example.com" }), null), { code: "too_many" });
  });

  test("the shared demo account recycles its oldest reservation instead of filling up", async () => {
    const { rows } = await db.query(
      "INSERT INTO users (email, password_salt, password_hash, role) VALUES ('demo@aerion-halo.example', 'x', 'x', 'demo') ON CONFLICT DO NOTHING RETURNING id",
    );
    const demo = { id: String(rows[0].id), email: "demo@aerion-halo.example", name: "", role: "demo" };
    const made = [];
    for (let i = 0; i < ACTIVE_PER_EMAIL + 2; i++) made.push(await createReservation(db, order(), demo));
    const mine = await myReservations(db, demo);
    assert.equal(mine.filter((r) => r.status === "active").length, ACTIVE_PER_EMAIL);
    assert.equal(mine.find((r) => r.code === made[0].code).status, "cancelled");
  });

  test("the waitlist is only for sold-out finishes, keeps one place per email and gives the place", async () => {
    await assert.rejects(joinWaitlist(db, "graphite", "a@example.com"), { status: 409, code: "in_stock" });
    assert.equal((await joinWaitlist(db, "ocean", "a@example.com")).place, 1);
    assert.equal((await joinWaitlist(db, "ocean", "b@example.com")).place, 2);
    assert.equal((await joinWaitlist(db, "ocean", "A@example.com")).place, 1);
    const { rows } = await db.query("SELECT count(*)::int AS n FROM waitlist");
    assert.equal(rows[0].n, 2);
  });
});
