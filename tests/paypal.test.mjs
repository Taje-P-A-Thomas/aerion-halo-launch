import { test } from "node:test";
import assert from "node:assert/strict";
import { capturedOrderId, depositOrder, isPaypalEnabled, paypalSdkUrl } from "../lib/paypal.ts";

test("PayPal is only on when a client ID is set", () => {
  assert.equal(isPaypalEnabled(undefined), false);
  assert.equal(isPaypalEnabled(""), false);
  assert.equal(isPaypalEnabled("   "), false);
  assert.equal(isPaypalEnabled("sb-client"), true);
});

test("the SDK URL encodes the client ID and asks for USD capture", () => {
  const url = new URL(paypalSdkUrl("abc&x=1"));
  assert.equal(url.origin, "https://www.paypal.com");
  assert.equal(url.pathname, "/sdk/js");
  assert.equal(url.searchParams.get("client-id"), "abc&x=1");
  assert.equal(url.searchParams.get("currency"), "USD");
  assert.equal(url.searchParams.get("intent"), "capture");
});

test("deposit orders use two decimals and a 127-character description", () => {
  const order = depositOrder("x".repeat(200), 150);
  assert.equal(order.intent, "CAPTURE");
  assert.equal(order.purchase_units.length, 1);
  assert.equal(order.purchase_units[0].description.length, 127);
  assert.deepEqual(order.purchase_units[0].amount, { currency_code: "USD", value: "150.00" });
});

test("only a COMPLETED capture with an id counts as paid", () => {
  assert.equal(capturedOrderId({ status: "COMPLETED", id: "5O190127TN364715T" }), "5O190127TN364715T");
  assert.equal(capturedOrderId({ status: "PENDING", id: "X" }), null);
  assert.equal(capturedOrderId({ status: "COMPLETED" }), null);
  assert.equal(capturedOrderId(null), null);
  assert.equal(capturedOrderId(undefined), null);
});
