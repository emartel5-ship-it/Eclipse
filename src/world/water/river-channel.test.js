import test from "node:test";
import assert from "node:assert/strict";
import {
  buildRiverChannelBedData,
  sampleRiverCurrentAt
} from "./river-channel.js";

const samples = [
  { x: 0, z: 0, height: 20, progress: 0 },
  { x: 10, z: 0, height: 18, progress: 0.5 },
  { x: 20, z: 0, height: 14, progress: 1 }
];

test("river channel bed creates a continuous five-lane bed over sampled terrain", () => {
  const bed = buildRiverChannelBedData(samples, {
    width: 6,
    sampleTerrainAt: (x, z) => ({ terrainHeight: 20 - x * 0.3 + Math.abs(z) * 0.08 })
  });
  assert.equal(bed.empty, false);
  assert.equal(bed.sampleCount, samples.length);
  assert.equal(bed.laneCount, 5);
  assert.equal(bed.positions.length, samples.length * 5 * 3);
  assert.equal(bed.uvs.length, samples.length * 5 * 2);
  assert.equal(bed.indices.length, (samples.length - 1) * 4 * 6);
  assert.ok(bed.positions.every(Number.isFinite));
  assert.ok(bed.uvs.every(Number.isFinite));
  assert.ok(bed.indices.every(index =>
    Number.isInteger(index) && index >= 0 && index < bed.positions.length / 3
  ));
});

test("river channel bed rejects invalid geometry inputs", () => {
  assert.throws(() => buildRiverChannelBedData(samples, { width: 0, sampleTerrainAt: () => ({ terrainHeight: 1 }) }));
  assert.throws(() => buildRiverChannelBedData(samples, { sampleTerrainAt: null }));
});

test("river current follows the channel downhill and strengthens with grade", () => {
  const gentle = sampleRiverCurrentAt(samples, 5, 0, { gradeScale: 7 });
  const fast = sampleRiverCurrentAt(samples, 15, 0, { gradeScale: 7 });
  assert.ok(gentle);
  assert.ok(fast);
  assert.ok(gentle.directionX > 0.99);
  assert.ok(Math.abs(gentle.directionZ) < 1e-9);
  assert.ok(fast.speed > gentle.speed);
  assert.equal(fast.height, 16);
});

test("river current fades outside the channel influence width", () => {
  assert.equal(sampleRiverCurrentAt(samples, 10, 30, { influenceWidth: 12 }), null);
  assert.equal(sampleRiverCurrentAt([], 0, 0), null);
});
