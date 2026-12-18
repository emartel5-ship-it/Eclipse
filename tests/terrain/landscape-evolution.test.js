import test from "node:test";
import assert from "node:assert/strict";
import { analyzeLandscapeDrainage, evolveLandscape } from "../../src/world/terrain/landscape-evolution.js";

function makeBasin(columns, rows) {
  const heights = new Float32Array(columns * rows);
  for (let z = 0; z < rows; z++) {
    for (let x = 0; x < columns; x++) {
      const dx = (x - (columns - 1) * 0.5) / columns;
      const dz = (z - (rows - 1) * 0.5) / rows;
      heights[z * columns + x] = 18 + dx * dx * 120 + dz * dz * 90;
    }
  }
  return heights;
}

test("priority-flood drainage routes every cell and conserves accumulated runoff", () => {
  const columns = 25, rows = 21;
  const heights = makeBasin(columns, rows);
  const result = analyzeLandscapeDrainage(heights, {
    columns, rows, width: 2400, depth: 1800
  });
  assert.equal(result.rawFlowAccumulation.length, columns * rows);
  assert.ok(Array.from(result.rawFlowAccumulation).every(
    value => Number.isFinite(value) && value >= 1
  ));
  const boundaryFlow = [];
  for (let z = 0; z < rows; z++) for (let x = 0; x < columns; x++) {
    if (x === 0 || z === 0 || x === columns - 1 || z === rows - 1) {
      boundaryFlow.push(result.rawFlowAccumulation[z * columns + x]);
    }
  }
  assert.ok(boundaryFlow.some(value => value > 1));
  assert.equal(Math.max(...result.flowAccumulation), 1);
  assert.ok(Array.from(result.filledHeight).every(Number.isFinite));
  const center = Math.floor(rows / 2) * columns + Math.floor(columns / 2);
  assert.ok(result.filledHeight[center] > heights[center],
    "routing-only depression filling should not require changing the source terrain");
});

test("landscape evolution is deterministic and leaves its input untouched", () => {
  const columns = 27, rows = 23;
  const input = makeBasin(columns, rows);
  const baseline = input.slice();
  const options = { columns, rows, width: 2700, depth: 1900, iterations: 3 };
  const first = evolveLandscape(input, options);
  const second = evolveLandscape(input, options);
  assert.deepEqual(first.height, second.height);
  assert.deepEqual(first.flowAccumulation, second.flowAccumulation);
  assert.deepEqual(input, baseline);
  assert.ok(first.height.some((value, index) => value !== input[index]));
});

test("landscape evolution reports finite, near-conservative sediment accounting", () => {
  const columns = 29, rows = 25;
  const result = evolveLandscape(makeBasin(columns, rows), {
    columns, rows, width: 2800, depth: 2200, iterations: 4
  });
  const budget = result.sedimentBudget;
  assert.ok(budget.erodedVolume >= 0);
  assert.ok(budget.depositedVolume >= 0);
  assert.ok(budget.exportedVolume >= 0);
  assert.ok(Number.isFinite(budget.balanceError));
  const scale = Math.max(1, budget.erodedVolume);
  assert.ok(Math.abs(budget.balanceError) / scale < 1e-5);
  assert.ok(Array.from(result.height).every(Number.isFinite));
  assert.ok(Array.from(result.slope).every(value => Number.isFinite(value) && value >= 0));
});

test("landscape evolution validates dimensions, relief data and physical extent", () => {
  assert.throws(() => analyzeLandscapeDrainage(new Float32Array(8), {
    columns: 3, rows: 3
  }), /valid Float32/);
  const invalid = new Float32Array(9);
  invalid[4] = Number.NaN;
  assert.throws(() => evolveLandscape(invalid, { columns: 3, rows: 3 }), /finite elevations/);
  assert.throws(() => analyzeLandscapeDrainage(new Float32Array(9), {
    columns: 3, rows: 3, width: 0
  }), /positive and finite/);
});
