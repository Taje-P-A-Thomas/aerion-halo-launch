import { test } from "node:test";
import assert from "node:assert/strict";
import {
  arrowStep,
  finishes,
  getFinish,
  setFinish,
  setRingMode,
  stepFinish,
  stillFor,
  store,
  subscribe,
} from "../lib/store.ts";

test("four finishes with unique ids, hex colours and prices", () => {
  assert.equal(finishes.length, 4);
  assert.equal(new Set(finishes.map((f) => f.id)).size, 4);
  for (const f of finishes) {
    assert.match(f.fabric, /^#[0-9a-f]{6}$/i);
    assert.match(f.accent, /^#[0-9a-f]{6}$/i);
    assert.ok(f.price > 0);
  }
});

test("still pictures: graphite uses the default, others their own file", () => {
  assert.equal(stillFor("graphite"), "/halo-still.webp");
  assert.equal(stillFor("coral"), "/halo-still-coral.webp");
});

test("setFinish changes the finish and tells subscribers", () => {
  let calls = 0;
  const off = subscribe(() => calls++);
  setFinish("ocean");
  assert.equal(store.finish, "ocean");
  assert.equal(getFinish().name, "Ocean");
  assert.equal(calls, 1);
  off();
  setFinish("sand");
  assert.equal(calls, 1, "unsubscribed listener is not called");
  setFinish("graphite");
});

test("setRingMode changes the mode and tells subscribers", () => {
  let calls = 0;
  const off = subscribe(() => calls++);
  setRingMode("aurora");
  assert.equal(store.ringMode, "aurora");
  assert.equal(calls, 1);
  off();
  setRingMode("pulse");
});

test("getFinish falls back to the first finish for an unknown id", () => {
  store.finish = "nope";
  assert.equal(getFinish().id, "graphite");
  store.finish = "graphite";
});

test("arrow keys step through finishes and wrap round", () => {
  assert.equal(arrowStep("ArrowRight"), 1);
  assert.equal(arrowStep("ArrowDown"), 1);
  assert.equal(arrowStep("ArrowLeft"), -1);
  assert.equal(arrowStep("ArrowUp"), -1);
  assert.equal(arrowStep("Enter"), 0);
  assert.equal(stepFinish("graphite", 1).id, "sand");
  assert.equal(stepFinish("graphite", -1).id, "ocean");
  assert.equal(stepFinish("ocean", 1).id, "graphite");
});
