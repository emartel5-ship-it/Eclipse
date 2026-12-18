import test from "node:test";
import assert from "node:assert/strict";
import { generateProceduralTerrain, sampleProceduralTerrainHeight, toHeightmapRows } from "../../src/world/terrain/procedural-geology.js";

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

test("generated terrain exposes normalized drainage and physical slope fields", () => {
  const terrain = generateProceduralTerrain({
    columns: 31, rows: 27, width: 4000, depth: 4000,
    seed: 812, dropletCount: 400, thermalIterations: 2
  });
  assert.equal(terrain.flowAccumulation.length, 31 * 27);
  assert.equal(terrain.slope.length, 31 * 27);
  assert.ok(Array.from(terrain.flowAccumulation).every(
    value => Number.isFinite(value) && value >= 0 && value <= 1
  ));
  assert.ok(Array.from(terrain.slope).every(
    value => Number.isFinite(value) && value >= 0
  ));
  assert.ok(Math.max(...terrain.flowAccumulation) === 1);
});

test("generated heightfield converts to the row-major format used by terrain grids", () => {
  const terrain = generateProceduralTerrain({
    columns: 9, rows: 7, seed: 33,
    hydraulicErosion: false, thermalIterations: 0,
    calculateDrainage: false
  });
  const rows = toHeightmapRows(terrain);
  assert.equal(rows.length, 7);
  assert.equal(rows[0].length, 9);
  assert.equal(rows[6][8], terrain.heights[62]);
  assert.equal(terrain.toHeightmapRows()[3][4], terrain.heights[31]);
});

test("height sampling uses centered world coordinates and rejects outside points", () => {
  const terrain = generateProceduralTerrain({
    columns: 17, rows: 13, width: 4000, depth: 2000,
    seed: 4, hydraulicErosion: false, thermalIterations: 0,
    calculateDrainage: false
  });
  assert.equal(
    sampleProceduralTerrainHeight(terrain, -2000, -1000),
    terrain.heights[0]
  );
  assert.equal(
    sampleProceduralTerrainHeight(terrain, 2000, 1000),
    terrain.heights[terrain.heights.length - 1]
  );
  assert.equal(sampleProceduralTerrainHeight(terrain, 2001, 0), null);
});

test("procedural geology can opt into the isolated multi-flow landscape solver", () => {
  const terrain = generateProceduralTerrain({
    columns: 35, rows: 31, width: 3400, depth: 3000,
    seed: 712, erosionMethod: "landscape", landscapeIterations: 2,
    thermalIterations: 0
  });
  assert.equal(terrain.metadata.erosionMethod, "landscape");
  assert.ok(terrain.sedimentBudget);
  assert.ok(Number.isFinite(terrain.sedimentBudget.balanceError));
  assert.equal(terrain.flowAccumulation.length, 35 * 31);
  assert.equal(terrain.slope.length, 35 * 31);
  assert.ok(Array.from(terrain.heights).every(Number.isFinite));
});
