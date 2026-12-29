import { test } from "node:test";
import assert from "node:assert/strict";
import { fromServer, parseSaved } from "../lib/ticket.ts";
import { isEmail } from "../lib/reserve.ts";

test("a ticket saved by the older on-device page still opens", () => {
  const t = parseSaved(
    JSON.stringify({
      code: "HALO-ABC234",
      finish: "Coral",
      qty: 2,
      total: 738,
      at: "2026-12-01T10:00:00.000Z",
      deposit: 100,
      paypalOrderId: "5O190127TN364715T",
      paymentStatus: "verified",
    }),
  );
  assert.equal(t.finish, "coral");
  assert.equal(t.units, 2);
  assert.equal(t.depositStatus, "paid");
  assert.equal(t.depositPaid, 100);
  assert.equal(t.source, "device");
  assert.equal(t.status, "active");
});

test("an unconfirmed older deposit stays not confirmed, and junk is ignored", () => {
  const t = parseSaved(JSON.stringify({ code: "HALO-ABC234", finish: "Sand", qty: 1, total: 349, deposit: 50 }));
  assert.equal(t.depositStatus, "unverified");
  assert.equal(t.depositPaid, 0);
  for (const raw of [null, "", "{", "42", "{}", JSON.stringify({ code: 7 })]) assert.equal(parseSaved(raw), null);
});

test("a server reservation becomes a server ticket and round-trips through storage", () => {
  const t = fromServer({
    code: "HALO-XYZ789",
    finish: "ocean",
    finishName: "Ocean",
    qty: 1,
    stereo: true,
    units: 2,
    unitPrice: 369,
    total: 698,
    depositDue: 100,
    depositStatus: "none",
    depositPaid: 0,
    paypalOrderId: null,
    status: "active",
    email: "maya@example.com",
    createdAt: "2026-12-29T10:00:00.000Z",
    cancelledAt: null,
  });
  assert.equal(t.source, "server");
  assert.deepEqual(parseSaved(JSON.stringify(t)), t);
});

test("the page checks emails the same way as the server", () => {
  assert.equal(isEmail(" maya@example.com "), true);
  for (const bad of ["", "maya", "a@b", "a b@c.com"]) assert.equal(isEmail(bad), false);
});
