import test from "node:test";
import assert from "node:assert/strict";
import { buildConservativeSurfaceGridData } from "./surface-grid-data.js";

const bounds = { minX: 0, maxX: 20, minZ: 0, maxZ: 20 };

test("emits two triangles for a fully grounded single-region cell", () => {
  const result = buildConservativeSurfaceGridData({
    bounds,
    cellSize: 20,
    sampleSurface: (x, z) => ({
      surfaceType: "terrain",
      regionId: "forest",
      surfaceHeight: x * 0.1 + z * 0.2
    })
  });

  assert.equal(result.acceptedCells, 1);
  assert.equal(result.rejectedCells, 0);
  assert.equal(result.positions.length, 12);
  assert.equal(result.indices.length, 6);
  assert.equal(result.boundaryEdgeCount, 4);
  assert.deepEqual(result.boundaryEdgesByDomain, { "terrain:forest": 4 });
  assert.deepEqual(result.emittedDomains, ["terrain:forest"]);
  assert.ok(result.positions.every(Number.isFinite));
  assert.equal(result.normals.length, result.positions.length);
  assert.ok(result.normals.every(Number.isFinite));
  for (let i = 0; i < result.normals.length; i += 3) {
    assert.ok(Math.abs(Math.hypot(
      result.normals[i], result.normals[i + 1], result.normals[i + 2]
    ) - 1) < 1e-9);
    assert.ok(result.normals[i + 1] > 0, "terrain normals must face upward");
  }
});

test("rejects a cell whose probes cross a region ownership boundary", () => {
  const result = buildConservativeSurfaceGridData({
    bounds,
    cellSize: 20,
    sampleSurface: x => ({
      surfaceType: "terrain",
      regionId: x < 10 ? "forest" : "kingdom",
      surfaceHeight: 5
    })
  });

  assert.ok(result.acceptedCells > 0);
  assert.ok(result.rejectedCells > 0);
  assert.equal(result.subdividedCells, 1);
  assert.ok(result.visitedCells > 1);
  assert.equal(result.indices.length, result.acceptedCells * 6);
});

test("allows an explicitly authored road bridge across unassigned base terrain", () => {
  const result = buildConservativeSurfaceGridData({
    bounds,
    cellSize: 20,
    sampleSurface: () => ({
      surfaceType: "road",
      routeId: "forest-to-old-village",
      regionId: null,
      baseTerrainHeight: null,
      surfaceHeight: 23.5,
      heightSource: "authored-road-profile"
    })
  });

  assert.equal(result.acceptedCells, 1);
  assert.deepEqual(result.emittedDomains, ["route:forest-to-old-village"]);
});

test("refines a single unresolved shoulder probe into four grounded child cells", () => {
  let calls = 0;
  const result = buildConservativeSurfaceGridData({
    bounds,
    cellSize: 20,
    sampleSurface: () => {
      calls++;
      return {
        surfaceType: "shoulder",
        routeId: "forest-to-old-village",
        surfaceHeight: calls === 5 ? null : 23
      };
    }
  });

  assert.equal(calls, 45);
  assert.equal(result.acceptedCells, 4);
  assert.equal(result.rejectedCells, 0);
  assert.equal(result.subdividedCells, 1);
  assert.equal(result.visitedCells, 5);
});

test("subdivides the requested bounds without exceeding them", () => {
  const result = buildConservativeSurfaceGridData({
    bounds: { minX: -5, maxX: 6, minZ: 10, maxZ: 21 },
    cellSize: 6,
    sampleSurface: () => ({ surfaceType: "terrain", regionId: "a", surfaceHeight: 0 })
  });

  assert.equal(result.columns, 2);
  assert.equal(result.rows, 2);
  assert.equal(result.acceptedCells, 4);
  const xs = result.positions.filter((_, index) => index % 3 === 0);
  const zs = result.positions.filter((_, index) => index % 3 === 2);
  assert.ok(Math.min(...xs) >= -5 && Math.max(...xs) <= 6);
  assert.ok(Math.min(...zs) >= 10 && Math.max(...zs) <= 21);
});

test("rejects malformed input and oversized grids", () => {
  assert.throws(() => buildConservativeSurfaceGridData({
    bounds, cellSize: 0, sampleSurface: () => null
  }));
  assert.throws(() => buildConservativeSurfaceGridData({
    bounds, cellSize: 1, sampleSurface: null
  }));
  assert.throws(() => buildConservativeSurfaceGridData({
    bounds: { minX: 0, maxX: 1000, minZ: 0, maxZ: 1000 },
    cellSize: 1,
    sampleSurface: () => null
  }), /safety limit/);
});


test("adaptive refinement keeps homogeneous children and rejects boundary-touching children", () => {
  const result = buildConservativeSurfaceGridData({
    bounds,
    cellSize: 20,
    maxSubdivisionDepth: 1,
    sampleSurface: x => ({
      surfaceType: "terrain",
      regionId: x < 10 ? "forest" : "kingdom",
      surfaceHeight: x < 10 ? 4 : 8
    })
  });

  assert.ok(result.acceptedCells > 0);
  assert.ok(result.rejectedCells > 0);
  assert.deepEqual(result.emittedDomains, ["terrain:kingdom"]);
  assert.equal(result.subdividedCells, 1);
});

test("adaptive refinement depth is bounded for Chromebook-safe work", () => {
  assert.throws(() => buildConservativeSurfaceGridData({
    bounds,
    cellSize: 20,
    maxSubdivisionDepth: 3,
    sampleSurface: () => null
  }), /maxSubdivisionDepth/);
});


test("optional surface styling emits one linear RGB color per terrain vertex", () => {
  let receivedSlope = null;
  const result = buildConservativeSurfaceGridData({
    bounds,
    cellSize: 20,
    sampleSurface: (x, z) => ({
      surfaceType: "terrain",
      regionId: "forest",
      surfaceHeight: x * 0.1 + z * 0.2
    }),
    sampleStyle: ({ surface, slope }) => {
      receivedSlope = slope;
      assert.equal(surface.regionId, "forest");
      return { color: [0.2, 0.3, 0.4] };
    }
  });

  assert.equal(result.colors.length, result.positions.length);
  assert.ok(Math.abs(receivedSlope - Math.hypot(0.1, 0.2)) < 1e-9);
  assert.ok(result.colors.every(Number.isFinite));
  assert.deepEqual(result.colors.slice(0, 3), [0.2, 0.3, 0.4]);
});

test("surface styling rejects invalid callbacks and malformed colors", () => {
  assert.throws(() => buildConservativeSurfaceGridData({
    bounds,
    cellSize: 20,
    sampleSurface: () => ({
      surfaceType: "terrain", regionId: "forest", surfaceHeight: 0
    }),
    sampleStyle: true
  }), /sampleStyle must be a function/);

  assert.throws(() => buildConservativeSurfaceGridData({
    bounds,
    cellSize: 20,
    sampleSurface: () => ({
      surfaceType: "terrain", regionId: "forest", surfaceHeight: 0
    }),
    sampleStyle: () => ({ color: [2, 0, 0] })
  }), /valid linear RGB color/);
});


test("adjacent cells share indexed vertices to reduce mesh size and smooth normals", () => {
  const result = buildConservativeSurfaceGridData({
    bounds,
    cellSize: 10,
    sampleSurface: (x, z) => ({
      surfaceType: "terrain",
      regionId: "forest",
      surfaceHeight: x * 0.1 + z * 0.2
    }),
    sampleStyle: () => ({ color: [0.2, 0.3, 0.4] })
  });

  assert.equal(result.acceptedCells, 4);
  assert.equal(result.indices.length, 24);
  assert.equal(result.positions.length, 27);
  assert.equal(result.colors.length, 27);
  assert.equal(result.normals.length, 27);
  assert.equal(result.boundaryEdgeCount, 8, "only the outer perimeter should remain open");
  assert.deepEqual(result.boundaryEdgesByDomain, { "terrain:forest": 8 });

  const expectedNormalLength = Math.hypot(0.1, 1, 0.2);
  for (let i = 0; i < result.normals.length; i += 3) {
    assert.ok(Math.abs(result.normals[i] - (-0.1 / expectedNormalLength)) < 1e-9);
    assert.ok(Math.abs(result.normals[i + 1] - (1 / expectedNormalLength)) < 1e-9);
    assert.ok(Math.abs(result.normals[i + 2] - (-0.2 / expectedNormalLength)) < 1e-9);
  }

  const vertices = [];
  for (let i = 0; i < result.positions.length; i += 3) {
    vertices.push(result.positions[i] + "," + result.positions[i + 2]);
  }
  assert.equal(new Set(vertices).size, 9);
  assert.ok(result.indices.every(index => index >= 0 && index < 9));
});
