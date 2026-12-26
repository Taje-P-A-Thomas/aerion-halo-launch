import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CODE_CHARS,
  DEPOSIT_PER_UNIT,
  MAX_QTY,
  MIN_QTY,
  STEREO_PAIR_DISCOUNT,
  clampQty,
  depositFor,
  makeCode,
  totalFor,
  unitsFor,
} from "../lib/reserve.ts";

test("reservation codes look like HALO- plus six unambiguous characters", () => {
  for (let i = 0; i < 200; i++) {
    const code = makeCode();
    assert.match(code, /^HALO-[A-Z2-9]{6}$/);
    for (const ch of code.slice(5)) assert.ok(CODE_CHARS.includes(ch), `unexpected ${ch}`);
    assert.doesNotMatch(code.slice(5), /[IO01]/);
  }
});

test("makeCode uses the random source it is given", () => {
  assert.equal(
    makeCode(() => 0),
    "HALO-AAAAAA",
  );
  assert.equal(
    makeCode(() => 0.9999),
    "HALO-999999",
  );
});

test("quantity stays between 1 and 4", () => {
  assert.equal(MIN_QTY, 1);
  assert.equal(MAX_QTY, 4);
  assert.equal(clampQty(0), 1);
  assert.equal(clampQty(-3), 1);
  assert.equal(clampQty(2), 2);
  assert.equal(clampQty(5), 4);
});

test("a stereo pair doubles the speakers in the order", () => {
  assert.equal(unitsFor(1, false), 1);
  assert.equal(unitsFor(3, false), 3);
  assert.equal(unitsFor(1, true), 2);
  assert.equal(unitsFor(4, true), 8);
});

test("totals apply $40 off each stereo pair", () => {
  assert.equal(STEREO_PAIR_DISCOUNT, 40);
  assert.equal(totalFor(1, false, 349), 349);
  assert.equal(totalFor(3, false, 369), 1107);
  assert.equal(totalFor(1, true, 349), 349 * 2 - 40);
  assert.equal(totalFor(2, true, 369), 369 * 4 - 80);
});

test("the deposit is $50 per speaker", () => {
  assert.equal(DEPOSIT_PER_UNIT, 50);
  assert.equal(depositFor(1), 50);
  assert.equal(depositFor(unitsFor(2, true)), 200);
});
