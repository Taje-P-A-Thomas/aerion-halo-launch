import { after, before, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { payDeposit } from "../lib/server/deposits.ts";
import { cancelReservation, createReservation } from "../lib/server/reservations.ts";
import { freshPool, skip } from "./support/db.mjs";

const ID = "5O190127TN364715T";
const ID2 = "7A123456BC7890123";
const quiet = () => {};

function fakeVerify(answer = { ok: true, status: "verified" }) {
  const calls = [];
  const fn = async (orderId, amount) => {
    calls.push({ orderId, amount });
    return typeof answer === "function" ? answer() : answer;
  };
  return { fn, calls };
}

describe("PayPal sandbox deposits on server reservations", { skip }, () => {
  let db;
  let r;
  before(async () => (db = await freshPool("test_deposits")));
  after(async () => db?.end());
  beforeEach(async () => {
    await db.query("DELETE FROM reservations");
    r = await createReservation(db, { finish: "sand", qty: 1, stereo: true, email: "pay@example.com" }, null);
  });
  const pay = (v, over = {}) =>
    payDeposit(db, { code: r.code, email: "pay@example.com", orderId: ID, ...over }, v.fn, quiet);

  test("the deposit asked of PayPal comes from the stored reservation, and a confirmed one is marked paid", async () => {
    const v = fakeVerify();
    const paid = await pay(v);
    assert.deepEqual(v.calls, [{ orderId: ID, amount: 100 }]);
    assert.equal(paid.depositStatus, "paid");
    assert.equal(paid.depositPaid, 100);
    assert.equal(paid.paypalOrderId, ID);
    await assert.rejects(pay(fakeVerify(), { orderId: ID2 }), { status: 409, code: "already_paid" });
  });

  test("an order PayPal refuses leaves the reservation unpaid", async () => {
    await assert.rejects(pay(fakeVerify({ ok: false, reason: "amount" })), { status: 402 });
    const { rows } = await db.query("SELECT deposit_status, paypal_order_id FROM reservations");
    assert.deepEqual(rows[0], { deposit_status: "none", paypal_order_id: null });
  });

  test("when PayPal can't be asked, the deposit is kept as not confirmed and can be checked again", async () => {
    const first = await pay(fakeVerify({ ok: true, status: "unverified", reason: "x" }));
    assert.equal(first.depositStatus, "unverified");
    assert.equal(first.depositPaid, 0);
    assert.equal((await pay(fakeVerify())).depositStatus, "paid");
  });

  test("one PayPal order can pay for one reservation only", async () => {
    await pay(fakeVerify());
    const other = await createReservation(
      db,
      { finish: "sand", qty: 1, stereo: false, email: "two@example.com" },
      null,
    );
    const v = fakeVerify();
    await assert.rejects(payDeposit(db, { code: other.code, email: "two@example.com", orderId: ID }, v.fn, quiet), {
      status: 409,
      code: "order_used",
    });
    assert.equal(v.calls.length, 0);
  });

  test("a cancelled reservation, a wrong email or a bad order id never reach PayPal", async () => {
    const v = fakeVerify();
    await assert.rejects(pay(v, { orderId: "short" }), { status: 400 });
    await assert.rejects(pay(v, { email: "else@example.com" }), { status: 404 });
    await cancelReservation(db, r.code, { email: "pay@example.com" });
    await assert.rejects(pay(v), { status: 409, code: "cancelled" });
    assert.equal(v.calls.length, 0);
  });
});
