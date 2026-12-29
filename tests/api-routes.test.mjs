// The route handlers end to end: real Requests in, JSON out, against the test database.

import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { closeDb } from "../lib/server/db.ts";
import * as stockRoute from "../app/api/stock/route.ts";
import * as reservationsRoute from "../app/api/reservations/route.ts";
import * as findRoute from "../app/api/reservations/find/route.ts";
import * as cancelRoute from "../app/api/reservations/cancel/route.ts";
import * as signupRoute from "../app/api/auth/signup/route.ts";
import * as demoRoute from "../app/api/auth/demo/route.ts";
import * as meRoute from "../app/api/auth/me/route.ts";
import * as signoutRoute from "../app/api/auth/signout/route.ts";
import * as summaryRoute from "../app/api/owner/summary/route.ts";
import * as exportRoute from "../app/api/owner/export/route.ts";
import * as stockSetRoute from "../app/api/owner/stock/route.ts";
import { TEST_URL, skip } from "./support/db.mjs";

const req = (method, body, token, path = "/api/x") =>
  new Request(`http://localhost${path}`, {
    method,
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": "203.0.113.7",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

test("with no DATABASE_URL every route answers 503 'offline', so the page stays on-device", async () => {
  const saved = process.env.DATABASE_URL;
  delete process.env.DATABASE_URL;
  try {
    const res = await stockRoute.GET(req("GET"));
    assert.equal(res.status, 503);
    assert.equal((await res.json()).code, "offline");
    const made = await reservationsRoute.POST(req("POST", { finish: "sand", qty: 1, stereo: false, email: "a@b.co" }));
    assert.equal(made.status, 503);
  } finally {
    if (saved !== undefined) process.env.DATABASE_URL = saved;
  }
});

test("bad input gets a 400 with a clear message before touching the database", async () => {
  const res = await reservationsRoute.POST(
    new Request("http://localhost/api/reservations", { method: "POST", body: "{" }),
  );
  assert.equal(res.status, 400);
  assert.equal((await res.json()).error, "Invalid JSON.");
});

describe("routes against Postgres", { skip }, () => {
  before(async () => {
    const admin = new pg.Client({ connectionString: TEST_URL });
    await admin.connect();
    await admin.query("DROP SCHEMA IF EXISTS test_routes CASCADE; CREATE SCHEMA test_routes");
    await admin.end();
    const url = new URL(TEST_URL);
    url.searchParams.set("options", "-c search_path=test_routes");
    process.env.DATABASE_URL = url.toString();
  });
  after(async () => {
    await closeDb();
    delete process.env.DATABASE_URL;
  });

  test("reserve, find, cancel without an account", async () => {
    const stock = await (await stockRoute.GET(req("GET"))).json();
    assert.equal(stock.finishes.length, 4);
    const made = await reservationsRoute.POST(
      req("POST", { finish: "sand", qty: 2, stereo: false, email: "Guest@Example.com" }),
    );
    assert.equal(made.status, 201);
    const { reservation, stock: after } = await made.json();
    assert.equal(reservation.total, 698);
    assert.equal(after.remaining, 147);
    const found = await findRoute.POST(
      req("POST", { code: reservation.code.toLowerCase(), email: "guest@example.com" }),
    );
    assert.equal((await found.json()).reservation.code, reservation.code);
    const wrong = await findRoute.POST(req("POST", { code: reservation.code, email: "x@example.com" }));
    assert.equal(wrong.status, 404);
    const cancelled = await cancelRoute.POST(req("POST", { code: reservation.code, email: "guest@example.com" }));
    assert.equal((await cancelled.json()).stock.remaining, 149);
  });

  test("sign up, reserve as the account, list mine, sign out", async () => {
    const res = await signupRoute.POST(req("POST", { email: "acct@example.com", password: "short" }));
    assert.equal(res.status, 400);
    const { token, user } = await (
      await signupRoute.POST(req("POST", { email: "acct@example.com", password: "long-enough" }))
    ).json();
    assert.equal(user.email, "acct@example.com");
    assert.equal((await (await meRoute.GET(req("GET", undefined, token))).json()).user.email, "acct@example.com");
    await reservationsRoute.POST(req("POST", { finish: "graphite", qty: 1, stereo: true }, token));
    const mine = await (await reservationsRoute.GET(req("GET", undefined, token))).json();
    assert.equal(mine.reservations.length, 1);
    assert.equal(mine.reservations[0].email, "acct@example.com");
    assert.equal((await summaryRoute.GET(req("GET", undefined, token))).status, 403);
    await signoutRoute.POST(req("POST", undefined, token));
    assert.equal((await meRoute.GET(req("GET", undefined, token))).status, 401);
  });

  test("the demo account opens a read-only owner view with a CSV export", async () => {
    const { token } = await (await demoRoute.POST(req("POST"))).json();
    const summary = await (await summaryRoute.GET(req("GET", undefined, token))).json();
    assert.equal(summary.readOnly, true);
    assert.equal(summary.finishes.length, 4);
    const csv = await exportRoute.GET(req("GET", undefined, token));
    assert.match(csv.headers.get("content-type"), /text\/csv/);
    assert.match(await csv.text(), /^code,status/);
    const restock = await stockSetRoute.POST(req("POST", { finish: "ocean", total: 400 }, token));
    assert.equal(restock.status, 403);
  });
});
