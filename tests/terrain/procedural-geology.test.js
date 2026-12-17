import test from "node:test";
import assert from "node:assert/strict";
import { generateProceduralTerrain } from "../../src/world/terrain/procedural-geology.js";

test("procedural geology is deterministic for a fixed seed", () => {
  const a = generateProceduralTerrain({
    columns: 33, rows: 29, seed: 417, dropletCount: 500, thermalIterations: 3
  });
  const b = generateProceduralTerrain({
    columns: 33, rows: 29, seed: 417, dropletCount: 500, thermalIterations: 3
  });
  assert.deepEqual(a.heights, b.heights);
  assert.deepEqual(a.stats, b.stats);
});

test("different seeds produce different geological forms", () => {
  const a = generateProceduralTerrain({
    columns: 25, rows: 25, seed: 1, hydraulicErosion: false, thermalIterations: 0
  });
  const b = generateProceduralTerrain({
    columns: 25, rows: 25, seed: 2, hydraulicErosion: false, thermalIterations: 0
  });
  assert.notDeepEqual(a.heights, b.heights);
});

test("generator returns finite relief and requested world dimensions", () => {
  const result = generateProceduralTerrain({
    width: 4000, depth: 4000, columns: 41, rows: 37,
    seed: 99, dropletCount: 1200, thermalIterations: 4
  });
  assert.equal(result.width, 4000);
  assert.equal(result.depth, 4000);
  assert.equal(result.columns, 41);
  assert.equal(result.rows, 37);
  assert.equal(result.heights.length, 41 * 37);
  assert.ok(Number.isFinite(result.stats.min));
  assert.ok(Number.isFinite(result.stats.max));
  assert.ok(result.stats.max > result.stats.min);
  assert.ok(Array.from(result.heights).every(Number.isFinite));
});

test("generator rejects unsafe grid dimensions", () => {
  assert.throws(() => generateProceduralTerrain({ columns: 2 }), /dimensions/);
});
