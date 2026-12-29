import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { createReservation, cancelReservation, stockFor } from "../lib/server/reservations.ts";
import { joinWaitlist } from "../lib/server/waitlist.ts";
import {
  ownerCsv,
  ownerReservations,
  ownerSummary,
  requireOwnerView,
  setStock,
  PAGE_SIZE,
} from "../lib/server/owner.ts";
import { freshPool, skip } from "./support/db.mjs";

const owner = { id: "1", email: "boss@example.com", name: "", role: "owner" };
const demo = { id: "2", email: "demo@aerion-halo.example", name: "", role: "demo" };
const customer = { id: "3", email: "c@example.com", name: "", role: "customer" };

describe("the owner view", { skip }, () => {
  let db;
  before(async () => {
    db = await freshPool("test_owner");
    for (let i = 0; i < 27; i++)
      await createReservation(db, { finish: "graphite", qty: 1, stereo: false, email: `v${i}@example.com` }, null);
    const r = await createReservation(db, { finish: "coral", qty: 2, stereo: true, email: "pair@example.com" }, null);
    await db.query("UPDATE reservations SET deposit_status = 'paid', deposit_paid = 200 WHERE code = $1", [r.code]);
    const gone = await createReservation(
      db,
      { finish: "sand", qty: 1, stereo: false, email: "gone@example.com" },
      null,
    );
    await cancelReservation(db, gone.code, { email: "gone@example.com" });
    await joinWaitlist(db, "ocean", "wait@example.com");
  });
  after(async () => db?.end());

  test("customers can't open it; the owner and the demo can", () => {
    assert.throws(() => requireOwnerView(customer), { status: 403 });
    requireOwnerView(owner);
    requireOwnerView(demo);
  });

  test("totals per finish count active reservations, reserved value, deposits and the waitlist", async () => {
    const { finishes, totals } = await ownerSummary(db);
    const by = Object.fromEntries(finishes.map((f) => [f.id, f]));
    assert.equal(by.graphite.active, 27);
    assert.equal(by.graphite.value, 27 * 349);
    assert.equal(by.coral.depositsPaid, 200);
    assert.equal(by.coral.remaining, 14);
    assert.equal(by.sand.active, 0);
    assert.equal(by.sand.cancelled, 1);
    assert.equal(by.ocean.waitlist, 1);
    assert.equal(totals.active, 28);
    assert.equal(totals.depositsPaid, 200);
  });

  test("the list pages 25 at a time, filters, and masks emails for the demo", async () => {
    const p1 = await ownerReservations(db, owner, { page: 1 });
    assert.equal(p1.total, 29);
    assert.equal(p1.pages, 2);
    assert.equal(p1.reservations.length, PAGE_SIZE);
    assert.equal((await ownerReservations(db, owner, { page: 2 })).reservations.length, 4);
    const coral = await ownerReservations(db, owner, { finish: "coral", page: 1 });
    assert.deepEqual(
      coral.reservations.map((r) => r.email),
      ["pair@example.com"],
    );
    const masked = await ownerReservations(db, demo, { finish: "coral", page: 1 });
    assert.deepEqual(
      masked.reservations.map((r) => r.email),
      ["p•••@example.com"],
    );
    assert.equal((await ownerReservations(db, owner, { status: "cancelled", page: 1 })).total, 1);
  });

  test("the CSV export has a header row, one line per reservation and masked emails for the demo", async () => {
    const csv = await ownerCsv(db, owner, {});
    const lines = csv.trim().split("\r\n");
    assert.match(lines[0], /^code,status,finishName/);
    assert.equal(lines.length, 30);
    assert.ok(csv.includes('"pair@example.com"'));
    const demoCsv = await ownerCsv(db, demo, { finish: "coral" });
    assert.ok(demoCsv.includes('"p•••@example.com"'));
    assert.ok(!demoCsv.includes("pair@example.com"));
  });

  test("only the owner restocks, never below what's spoken for, and a restock reopens a sold-out finish", async () => {
    await assert.rejects(setStock(db, demo, "ocean", 400), { status: 403 });
    await assert.rejects(setStock(db, owner, "ocean", 10), { status: 409 });
    await assert.rejects(setStock(db, owner, "ocean", -1), { status: 400 });
    const s = await setStock(db, owner, "ocean", 340);
    assert.equal(s.remaining, 40);
    assert.equal((await stockFor(db, "ocean")).status, "available");
  });
});
