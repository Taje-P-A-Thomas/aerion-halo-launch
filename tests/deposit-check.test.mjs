import { test } from "node:test";
import assert from "node:assert/strict";
import { checkDeposit } from "../lib/depositCheck.ts";

const ID = "5O190127TN364715T";
const quiet = () => {};

// A stand-in for the PayPal check that records what it was asked and gives a set answer.
function fakeVerify(answer = { ok: true, status: "verified" }) {
  const calls = [];
  const fn = async (orderId, amount) => {
    calls.push({ orderId, amount });
    return answer;
  };
  return { fn, calls };
}

const run = (body, verify, used = new Set()) =>
  checkDeposit(body, { verify: verify.fn, paypalOn: true, used, log: quiet });

test("the server works out the deposit itself and asks PayPal for exactly that", async () => {
  const v = fakeVerify();
  const r = await run({ orderId: ID, qty: 2, stereo: true, deposit: 1 }, v);
  assert.deepEqual(r, { status: 200, body: { payment: "verified", units: 4, deposit: 200 } });
  assert.deepEqual(v.calls, [{ orderId: ID, amount: 200 }]);
});

test("unverified when PayPal can't be asked: reservation kept, deposit not counted", async () => {
  const r = await run(
    { orderId: ID, qty: 1, stereo: false },
    fakeVerify({ ok: true, status: "unverified", reason: "x" }),
  );
  assert.deepEqual(r, { status: 200, body: { payment: "unverified", units: 1, deposit: 50 } });
});

test("refused when PayPal says the order doesn't pay this deposit", async () => {
  const used = new Set();
  const r = await run({ orderId: ID, qty: 1, stereo: false }, fakeVerify({ ok: false, reason: "amount" }), used);
  assert.equal(r.status, 402);
  assert.equal(used.has(ID), false);
});

test("each PayPal order id is accepted once", async () => {
  const used = new Set();
  const v = fakeVerify();
  assert.equal((await run({ orderId: ID, qty: 1, stereo: false }, v, used)).status, 200);
  assert.equal((await run({ orderId: ID, qty: 1, stereo: false }, v, used)).status, 409);
  assert.equal(v.calls.length, 1);
});

test("bad requests never reach PayPal", async () => {
  const v = fakeVerify();
  for (const body of [
    null,
    {},
    { orderId: "short", qty: 1, stereo: false },
    { orderId: "lower-case-id-123", qty: 1, stereo: false },
    { orderId: ID, qty: 0, stereo: false },
    { orderId: ID, qty: 5, stereo: false },
    { orderId: ID, qty: 1.5, stereo: false },
    { orderId: ID, qty: "2", stereo: false },
    { orderId: ID, qty: 1 },
  ])
    assert.equal((await run(body, v)).status, 400, JSON.stringify(body));
  assert.equal(v.calls.length, 0);
});

test("with PayPal switched off, the check does nothing", async () => {
  const v = fakeVerify();
  const r = await checkDeposit({ orderId: ID, qty: 1, stereo: false }, { verify: v.fn, paypalOn: false, log: quiet });
  assert.equal(r.status, 503);
  assert.equal(v.calls.length, 0);
});
