import test from "node:test";
import assert from "node:assert/strict";
import { buildMossfallWaterfallData } from "./mossfall-waterfall.js";

test("Mossfall waterfall geometry is finite and spans its sampled terrain drop", () => {
  const data = buildMossfallWaterfallData();
  assert.ok(Number.isFinite(data.drop));
  assert.ok(data.drop >= 0);
  if (!data.empty) {
    assert.ok(data.drop >= 1.5);
    assert.equal(data.positions.length, 12);
    assert.equal(data.uvs.length, 8);
    assert.equal(data.indices.length, 6);
    assert.ok(data.positions.every(Number.isFinite));
    assert.ok(data.indices.every(index => Number.isInteger(index) && index >= 0 && index < 4));
    const top = Math.max(data.positions[1], data.positions[4]);
    const bottom = Math.min(data.positions[7], data.positions[10]);
    assert.ok(top > bottom);
  } else {
    assert.deepEqual(data.positions, []);
    assert.deepEqual(data.indices, []);
  }
});

test("Mossfall waterfall rejects invalid dimensions and drop thresholds", () => {
  assert.throws(() => buildMossfallWaterfallData({ width: 1 }));
  assert.throws(() => buildMossfallWaterfallData({ minimumDrop: 0 }));
});
