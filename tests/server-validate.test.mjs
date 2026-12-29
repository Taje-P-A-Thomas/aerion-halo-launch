import { test } from "node:test";
import assert from "node:assert/strict";
import * as v from "../lib/server/validate.ts";
import { csvCell, maskEmail } from "../lib/server/owner.ts";
import { stockStatus } from "../lib/server/reservations.ts";

test("emails are trimmed, lower-cased and checked", () => {
  assert.equal(v.email("  Maya@Example.COM "), "maya@example.com");
  for (const bad of ["", "maya", "maya@", "@x.com", "a b@c.com", 42, null])
    assert.throws(() => v.email(bad), { status: 400 });
});

test("passwords need 8 to 200 characters", () => {
  assert.equal(v.password("12345678"), "12345678");
  assert.throws(() => v.password("1234567"), { status: 400 });
  assert.throws(() => v.password("x".repeat(201)), { status: 400 });
});

test("reservation codes are found in any letter case, and misreadable letters are refused", () => {
  assert.equal(v.code(" halo-7kq2mx "), "HALO-7KQ2MX");
  for (const bad of ["HALO-7KQ2M", "HALO-7KQ2MO", "HALO-1KQ2MX", "7KQ2MX", ""]) assert.throws(() => v.code(bad));
});

test("finish, quantity and stereo are checked", () => {
  assert.equal(v.finish("coral"), "coral");
  assert.throws(() => v.finish("gold"));
  assert.equal(v.qty(4), 4);
  for (const bad of [0, 5, 1.5, "2"]) assert.throws(() => v.qty(bad));
  assert.throws(() => v.stereo("yes"));
});

test("page numbers fall back to 1", () => {
  assert.equal(v.page("3"), 3);
  for (const bad of [null, "0", "-1", "x", "2.5", "99999999"]) assert.equal(v.page(bad), 1);
});

test("stock shows low at 25 or fewer and sold out at 0", () => {
  assert.equal(stockStatus(26), "available");
  assert.equal(stockStatus(25), "low");
  assert.equal(stockStatus(0), "sold_out");
});

test("the demo sees masked emails", () => {
  assert.equal(maskEmail("maya@example.com"), "m•••@example.com");
});

test("CSV cells are quoted and can't run as spreadsheet formulas", () => {
  assert.equal(csvCell('say "hi"'), '"say ""hi"""');
  assert.equal(csvCell("=HYPERLINK(1)"), `"'=HYPERLINK(1)"`);
  assert.equal(csvCell("-2"), `"'-2"`);
  assert.equal(csvCell(null), '""');
  assert.equal(csvCell(349), '"349"');
});
