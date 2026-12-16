import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { buildConservativeSurfaceGridData } from "./surface-grid-data.js";
import { buildSurfaceTerrainMesh } from "./surface-terrain-mesh.js";

function makeGrid(sampleStyle = () => ({ color: [0.25, 0.35, 0.2] })) {
  return buildConservativeSurfaceGridData({
    bounds: { minX: 0, maxX: 20, minZ: 0, maxZ: 20 },
    cellSize: 10,
    sampleSurface: (x, z) => ({
      surfaceType: "terrain",
      regionId: "forest",
      surfaceHeight: Math.sin(x * 0.08) * 2 + Math.cos(z * 0.07)
    }),
    sampleStyle
  });
}

test("builds an indexed Three.js terrain mesh with smooth normals and vertex colors", () => {
  const grid = makeGrid();
  const mesh = buildSurfaceTerrainMesh(grid);

  assert.ok(mesh instanceof THREE.Mesh);
  assert.ok(mesh.geometry instanceof THREE.BufferGeometry);
  assert.equal(mesh.geometry.getAttribute("position").count, grid.positions.length / 3);
  assert.equal(mesh.geometry.getAttribute("color").count, grid.colors.length / 3);
  assert.equal(mesh.geometry.getAttribute("normal").count, grid.positions.length / 3);
  assert.equal(mesh.geometry.index.count, grid.indices.length);
  assert.ok(mesh.geometry.boundingSphere);
  assert.ok(mesh.geometry.getAttribute("normal").array.every(Number.isFinite));
  assert.deepEqual(
    Array.from(mesh.geometry.getAttribute("normal").array),
    Array.from(grid.normals, value => Math.fround(value))
  );
  assert.ok(mesh.material instanceof THREE.MeshStandardMaterial);
  assert.equal(mesh.material.vertexColors, true);
  assert.equal(mesh.receiveShadow, true);
  assert.equal(mesh.castShadow, false);
  assert.equal(mesh.userData.terrainSurfaceGrid, true);
  assert.equal(mesh.userData.acceptedCells, 4);
  mesh.geometry.dispose();
  mesh.material.dispose();
});

test("supports uncolored grids and custom shadow settings", () => {
  const grid = makeGrid(null);
  const material = new THREE.MeshStandardMaterial({ color: 0x78905d });
  const mesh = buildSurfaceTerrainMesh(grid, {
    material,
    castShadow: true,
    receiveShadow: false
  });

  assert.equal(mesh.geometry.getAttribute("color"), undefined);
  assert.equal(mesh.material, material);
  assert.equal(mesh.castShadow, true);
  assert.equal(mesh.receiveShadow, false);
  mesh.geometry.dispose();
  material.dispose();
});

test("rejects malformed position, index and color buffers", () => {
  assert.throws(() => buildSurfaceTerrainMesh(null), /non-empty indexed position data/);
  assert.throws(() => buildSurfaceTerrainMesh({
    positions: [0, 0, 0],
    indices: [0, 0, 0],
    colors: null
  }), /non-empty indexed position data/);
  assert.throws(() => buildSurfaceTerrainMesh({
    positions: [0, 0, 0, 1, 0, 0, 0, 0, 1],
    indices: [0, 1, 4],
    colors: null
  }), /positions or indices are invalid/);
  assert.throws(() => buildSurfaceTerrainMesh({
    positions: [0, 0, 0, 1, 0, 0, 0, 0, 1],
    indices: [0, 1, 2],
    colors: [1, 0, 0]
  }), /colors must be valid linear RGB per vertex/);
  assert.throws(() => buildSurfaceTerrainMesh({
    positions: [0, 0, 0, 1, 0, 0, 0, 0, 1],
    indices: [0, 1, 2],
    normals: [0, 1, NaN, 0, 1, 0, 0, 1, 0],
    colors: null
  }), /normals must be finite XYZ values per vertex/);
  assert.throws(() => buildSurfaceTerrainMesh({
    positions: [0, 0, 0, 1, 0, 0, 0, 0, 1],
    indices: [0, 1, 2],
    normals: true,
    colors: null
  }), /normals must be an array or null/);
});
