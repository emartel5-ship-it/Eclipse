import test from "node:test";
import assert from "node:assert/strict";
import { buildFixedWorldSurfaceGridData } from "./fixed-world-surface-grid.js";
import { sampleFixedWorldSurfaceAt } from "./fixed-world-surface-sampler.js";
import { FOREST_KINGDOM_ROUTE } from "./region-routes.js";
import { TERRAIN_SURFACE_PALETTES } from "./terrain-surface-style.js";

const worldBounds = {
  minX: -2000,
  maxX: 2000,
  minZ: -2000,
  maxZ: 2000
};

test("authored landmarks resolve to their intended fixed surface regions", () => {
  const landmarks = [
    { id: "elder-tree", x: -1420, z: 80, regionId: "ancient-forest" },
    { id: "mossfall", x: -520, z: 80, regionId: "ancient-forest" },
    { id: "northwatch-peak", x: 1120, z: -1510, regionId: "highlands" },
    { id: "old-village", x: 720, z: 780, regionId: "forgotten-kingdom" },
    { id: "eclipse-sanctum", x: -880, z: -1210, regionId: "eclipse-sanctuary" }
  ];

  for (const landmark of landmarks) {
    const surface = sampleFixedWorldSurfaceAt(landmark.x, landmark.z);
    assert.ok(surface, landmark.id + " should have an authored surface");
    assert.equal(surface.regionId, landmark.regionId, landmark.id);
    assert.ok(Number.isFinite(surface.surfaceHeight), landmark.id);
  }
});

test("fixed-world grid builds finite terrain data at coarse and finer resolutions", () => {
  for (const cellSize of [100, 50]) {
    const grid = buildFixedWorldSurfaceGridData({
      bounds: worldBounds,
      cellSize
    });

    assert.ok(grid.acceptedCells > 0, "should emit grounded cells at " + cellSize + "m");
    assert.ok(grid.rejectedCells > 0, "should reject unassigned/boundary cells at " + cellSize + "m");
    assert.ok(grid.positions.length <= grid.acceptedCells * 12);
    assert.equal(grid.indices.length, grid.acceptedCells * 6);
    assert.equal(grid.colors.length, grid.positions.length);
    assert.equal(grid.normals.length, grid.positions.length);
    assert.ok(grid.normals.every(Number.isFinite));
    assert.ok(grid.colors.every(channel => Number.isFinite(channel) && channel >= 0 && channel <= 1));
    assert.ok(grid.positions.every(Number.isFinite));
    assert.ok(grid.indices.every(index =>
      Number.isInteger(index) && index >= 0 && index < grid.positions.length / 3
    ));

    for (let i = 0; i < grid.positions.length; i += 3) {
      const [x, y, z] = grid.positions.slice(i, i + 3);
      const surface = sampleFixedWorldSurfaceAt(x, z);
      assert.ok(surface, "every emitted vertex must remain on an assigned surface");
      assert.ok(Math.abs(surface.surfaceHeight - y) < 1e-5,
        "mesh vertex height must match the shared surface sampler");
    }
  }
});

test("authored road mesh can bridge the Forest–Kingdom polygon gap without inventing base terrain", () => {
  const gap = FOREST_KINGDOM_ROUTE.points.find(point => point.id === "gap-center");
  assert.ok(gap);

  const grid = buildFixedWorldSurfaceGridData({
    bounds: {
      minX: gap.x - 2,
      maxX: gap.x + 2,
      minZ: gap.z - 2,
      maxZ: gap.z + 2
    },
    cellSize: 4
  });

  assert.equal(grid.acceptedCells, 1);
  assert.deepEqual(grid.emittedDomains, ["route:" + FOREST_KINGDOM_ROUTE.id]);

  const underlying = sampleFixedWorldSurfaceAt(gap.x, gap.z);
  assert.equal(underlying.surfaceType, "road");
  assert.equal(underlying.regionId, null);
  assert.equal(underlying.baseTerrainHeight, null);
  assert.ok(grid.positions.every(Number.isFinite));
});


test("fixed world terrain grid carries distinct region-aware surface colors", () => {
  const grid = buildFixedWorldSurfaceGridData({
    bounds: worldBounds,
    cellSize: 100
  });
  const uniqueColors = new Set();
  for (let i = 0; i < grid.colors.length; i += 3) {
    uniqueColors.add(grid.colors.slice(i, i + 3).join(","));
  }
  assert.ok(uniqueColors.size >= 8);
  assert.ok(grid.colors.length > 0);
});

test("road bridge grid receives the dedicated gravel palette", () => {
  const gap = FOREST_KINGDOM_ROUTE.points.find(point => point.id === "gap-center");
  const grid = buildFixedWorldSurfaceGridData({
    bounds: {
      minX: gap.x - 2,
      maxX: gap.x + 2,
      minZ: gap.z - 2,
      maxZ: gap.z + 2
    },
    cellSize: 4
  });
  assert.deepEqual(
    grid.colors,
    Array.from({ length: 4 }, () => TERRAIN_SURFACE_PALETTES["road-gravel"].color).flat()
  );
});
