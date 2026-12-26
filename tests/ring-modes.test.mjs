import { test } from "node:test";
import assert from "node:assert/strict";
import { binFor, idleBarTarget, ringModes, withPointer } from "../lib/ringModes.ts";

test("three light ring modes, each with a name and a description", () => {
  assert.deepEqual(
    ringModes.map((m) => m.id),
    ["pulse", "aurora", "calm"],
  );
  for (const m of ringModes) {
    assert.ok(m.name.length > 0);
    assert.ok(m.text.endsWith("."));
  }
});

test("idle bar heights stay in a sensible range for every mode", () => {
  for (const m of ringModes) {
    for (let t = 0; t < 5; t += 0.37) {
      for (let i = 0; i < 48; i++) {
        const h = idleBarTarget(m.id, i, 48, t);
        assert.ok(Number.isFinite(h));
        // Aurora can dip just below zero; the canvas draws every bar at least 3px tall.
        assert.ok(h > -0.1 && h < 1, `${m.id} bar ${i} at ${t}: ${h}`);
      }
    }
  }
});

test("calm is gentler than pulse and aurora", () => {
  const peak = (mode) => {
    let max = 0;
    for (let t = 0; t < 3; t += 0.05) for (let i = 0; i < 48; i++) max = Math.max(max, idleBarTarget(mode, i, 48, t));
    return max;
  };
  assert.ok(peak("calm") <= 0.26 + 1e-9);
  assert.ok(peak("pulse") > peak("calm"));
  assert.ok(peak("aurora") > peak("calm"));
});

test("bars under the pointer rise, capped at full height", () => {
  assert.ok(Math.abs(withPointer(0.2, 0.5, 0.5) - 0.65) < 1e-9);
  assert.ok(withPointer(0.2, 0, 1) < 0.21);
  assert.equal(withPointer(0.9, 0.5, 0.5), 1);
});

test("analyser bins grow from the bass end", () => {
  assert.equal(binFor(0), 1);
  assert.equal(binFor(1), 91);
  assert.ok(binFor(0.25) < binFor(0.5));
});
