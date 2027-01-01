import test from "node:test";
import assert from "node:assert/strict";
import {
  buildRiverBankData,
  buildRiverChannelBedData,
  sampleRiverCurrentAt
} from "./river-channel.js";

const samples = [
  { x: 0, z: 0, height: 20, progress: 0, waterHalfWidth: 3.1 },
  { x: 10, z: 0, height: 18, progress: 0.5, waterHalfWidth: 3.4 },
  { x: 20, z: 0, height: 14, progress: 1, waterHalfWidth: 2.9 }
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


test("river current exposes the sampled waterline and interpolated water width", () => {
  const current = sampleRiverCurrentAt(samples, 5, 0, { waterOffset: 1.4 });
  assert.ok(current);
  assert.equal(current.waterHeight, current.height + 1.4);
  assert.ok(current.waterHalfWidth > 3.1 && current.waterHalfWidth < 3.4);
});

test("riverbanks form two connected, irregular shoreline strips with vertex tones", () => {
  const banks = buildRiverBankData(samples, {
    width: 6,
    seed: 23,
    sampleTerrainAt: (x, z) => ({ terrainHeight: 10 + Math.abs(z) * 0.03 })
  });
  assert.equal(banks.empty, false);
  assert.equal(banks.sampleCount, samples.length);
  assert.equal(banks.positions.length, samples.length * 2 * 4 * 3);
  assert.equal(banks.colors.length, banks.positions.length);
  assert.ok(banks.indices.length > 0);
  assert.ok(banks.positions.every(Number.isFinite));
  assert.ok(banks.colors.every(value => value >= 0 && value <= 1));
  assert.ok(banks.indices.every(index =>
    Number.isInteger(index) && index >= 0 && index < banks.positions.length / 3
  ));

  const leftInner = banks.positions.slice(0, 3);
  const rightInner = banks.positions.slice(12, 15);
  assert.ok(Math.hypot(
    leftInner[0] - rightInner[0],
    leftInner[2] - rightInner[2]
  ) > 5, "left and right inner bank vertices must be spatially separated");
});

test("riverbank builder rejects missing terrain sampling", () => {
  assert.throws(() => buildRiverBankData(samples, { sampleTerrainAt: null }));
});
