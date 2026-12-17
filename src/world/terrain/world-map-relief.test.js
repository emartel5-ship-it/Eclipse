import test from "node:test";
import assert from "node:assert/strict";
import { sampleWorldElevation } from "./world-map-relief.js";

test("world relief samples authored terrain at regional centres", () => {
  assert.equal(sampleWorldElevation(-1000, 350), 31);
  assert.equal(sampleWorldElevation(875, -1050), 275);
  assert.equal(sampleWorldElevation(1000, 1000), 46);
  assert.equal(sampleWorldElevation(-875, -1000), 48);
});
test("world relief interpolates smoothly between authored samples", () => {
  const a = sampleWorldElevation(-1000, 350);
  const b = sampleWorldElevation(-937.5, 350);
  assert.ok(Number.isFinite(b));
  assert.ok(Math.abs(b - a) < 20);
});
test("world relief returns null outside authored coverage", () => {
  assert.equal(sampleWorldElevation(2200, 2200), null);
  assert.equal(sampleWorldElevation(NaN, 0), null);
});
