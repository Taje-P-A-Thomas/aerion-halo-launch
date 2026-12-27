import { test } from "node:test";
import assert from "node:assert/strict";
import { orderMatches, paypalApiBase, paypalCredentials, verifyPaypalOrder } from "../lib/paypalVerify.ts";

const ID = "5O190127TN364715T";
const env = { PAYPAL_CLIENT_ID: "client", PAYPAL_CLIENT_SECRET: "secret" };
const order = (over = {}) => ({
  id: ID,
  status: "COMPLETED",
  purchase_units: [
    { amount: { currency_code: "USD", value: "420.00" }, payments: { captures: [{ status: "COMPLETED" }] } },
  ],
  ...over,
});

// A stand-in for fetch that answers the token call, then the order call, and records both.
function fakeFetch(orderAnswer, tokenAnswer = () => Response.json({ access_token: "tok" })) {
  const calls = [];
  const fn = async (url, init = {}) => {
    calls.push({ url: String(url), init });
    if (String(url).endsWith("/v1/oauth2/token")) return tokenAnswer();
    return orderAnswer();
  };
  return { fn, calls };
}

test("uses the sandbox unless PAYPAL_ENV is live", () => {
  assert.equal(paypalApiBase({}), "https://api-m.sandbox.paypal.com");
  assert.equal(paypalApiBase({ PAYPAL_ENV: "Live" }), "https://api-m.paypal.com");
});

test("needs both a client ID and a secret; the public client ID counts", () => {
  assert.equal(paypalCredentials({}), null);
  assert.equal(paypalCredentials({ NEXT_PUBLIC_PAYPAL_CLIENT_ID: "pub" }), null);
  assert.deepEqual(paypalCredentials({ NEXT_PUBLIC_PAYPAL_CLIENT_ID: "pub", PAYPAL_CLIENT_SECRET: "s" }), {
    clientId: "pub",
    secret: "s",
  });
});

test("an order matches only when completed, in USD, for exactly the total", () => {
  assert.equal(orderMatches(order(), ID, 420), null);
  assert.match(orderMatches(order(), ID, 421), /amount/);
  assert.match(orderMatches(order({ id: "OTHER1234" }), ID, 420), /order id/);
  assert.match(orderMatches(order({ status: "APPROVED" }), ID, 420), /APPROVED/);
  const eur = order();
  eur.purchase_units[0].amount.currency_code = "EUR";
  assert.match(orderMatches(eur, ID, 420), /USD/);
  const two = order();
  two.purchase_units.push(two.purchase_units[0]);
  assert.match(orderMatches(two, ID, 420), /one purchase unit/);
  const declined = order();
  declined.purchase_units[0].payments.captures = [{ status: "DECLINED" }];
  assert.match(orderMatches(declined, ID, 420), /capture/);
});

test("verified: signs in with client credentials, then reads the order", async () => {
  const f = fakeFetch(() => Response.json(order()));
  assert.deepEqual(await verifyPaypalOrder(ID, 420, { env, fetchImpl: f.fn }), { ok: true, status: "verified" });
  assert.equal(f.calls[0].url, "https://api-m.sandbox.paypal.com/v1/oauth2/token");
  assert.equal(f.calls[0].init.method, "POST");
  assert.equal(f.calls[0].init.headers.authorization, `Basic ${Buffer.from("client:secret").toString("base64")}`);
  assert.equal(f.calls[0].init.body, "grant_type=client_credentials");
  assert.equal(f.calls[1].url, `https://api-m.sandbox.paypal.com/v2/checkout/orders/${ID}`);
  assert.equal(f.calls[1].init.headers.authorization, "Bearer tok");
});

test("rejected: PayPal says the order is unknown or does not pay this total", async () => {
  let f = fakeFetch(() => new Response("", { status: 404 }));
  assert.equal((await verifyPaypalOrder(ID, 420, { env, fetchImpl: f.fn })).ok, false);
  f = fakeFetch(() => Response.json(order()));
  assert.equal((await verifyPaypalOrder(ID, 999, { env, fetchImpl: f.fn })).ok, false);
});

test("unverified (reservation kept, deposit not counted) when PayPal cannot be asked", async () => {
  const unverified = (r) => assert.equal(r.ok && r.status, "unverified");
  const never = fakeFetch(() => assert.fail("PayPal should not be called"));
  unverified(await verifyPaypalOrder(ID, 420, { env: {}, fetchImpl: never.fn }));
  assert.equal(never.calls.length, 0);
  unverified(
    await verifyPaypalOrder(ID, 420, {
      env,
      fetchImpl: fakeFetch(
        () => Response.json(order()),
        () => new Response("", { status: 401 }),
      ).fn,
    }),
  );
  unverified(
    await verifyPaypalOrder(ID, 420, {
      env,
      fetchImpl: fakeFetch(
        () => Response.json(order()),
        () => Response.json({}),
      ).fn,
    }),
  );
  unverified(
    await verifyPaypalOrder(ID, 420, { env, fetchImpl: fakeFetch(() => new Response("", { status: 503 })).fn }),
  );
  const offline = async () => {
    throw new TypeError("fetch failed");
  };
  unverified(await verifyPaypalOrder(ID, 420, { env, fetchImpl: offline }));
});
