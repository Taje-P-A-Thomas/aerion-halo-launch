import { test } from "node:test";
import assert from "node:assert/strict";
import { sceneSide, sectionAtView } from "../lib/sceneView.ts";

test("follows the section spanning the middle band of the viewport", () => {
  // Viewport 1000px tall: the band runs from 450px to 550px.
  const sections = [
    { top: -3000, bottom: -1200 }, // hero, scrolled past
    { top: -1200, bottom: -100 }, // finishes, scrolled past
    { top: -40, bottom: 1300 }, // reserve, opened at #reserve
    { top: 1300, bottom: 2000 }, // FAQ, still below
  ];
  assert.equal(sectionAtView(sections, 1000), 2);
});

test("prefers the later section when two share the band, like the triggers do", () => {
  const sections = [
    { top: -500, bottom: 520 },
    { top: 520, bottom: 1400 },
  ];
  assert.equal(sectionAtView(sections, 1000), 1);
});

test("answers -1 when no section is in the band", () => {
  assert.equal(sectionAtView([], 800), -1);
  assert.equal(sectionAtView([{ top: 600, bottom: 900 }], 1000), -1);
});

test("names the side the speaker sits on", () => {
  assert.equal(sceneSide(-1.55), "left");
  assert.equal(sceneSide(1.45), "right");
  assert.equal(sceneSide(0), "center");
});
