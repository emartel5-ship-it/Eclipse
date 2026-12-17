import test from "node:test";
import assert from "node:assert/strict";
import { createWorldTerrainChunkBufferGeometry, createWorldTerrainChunkMesh } from "./world-terrain-chunk-three-geometry.js";

function makeMeshData() {
  return {
    positions: [
      0, 0, 0, 1, 0, 0, 0, 0, 1,
      1, 0, 0, 1, 0, 1, 0, 0, 1,
      1, 0, 1, 2, 0, 1, 2, 0, 2
    ],
    uvs: [0, 0, 1, 0, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 2, 1, 2, 2],
    indices: [0, 1, 2, 3, 4, 5, 6, 7, 8],
    triangleMaterialIds: ["forest-floor", "forest-floor", "rock"]
  };
}

test("Three.js adapter builds indexed attributes, normals and material groups", () => {
  const result = createWorldTerrainChunkBufferGeometry(makeMeshData());
  const { geometry, materialIds } = result;
  assert.deepEqual(materialIds, ["forest-floor", "rock"]);
  assert.equal(geometry.getAttribute("position").count, 9);
  assert.equal(geometry.getAttribute("uv").count, 9);
  assert.equal(geometry.getAttribute("uv2").count, 9);
  assert.equal(geometry.getAttribute("normal").count, 9);
  assert.equal(geometry.index.count, 9);
  assert.deepEqual(geometry.groups, [
    { start: 0, count: 6, materialIndex: 0 },
    { start: 6, count: 3, materialIndex: 1 }
  ]);
  assert.ok(geometry.boundingBox);
  assert.ok(geometry.boundingSphere);
  geometry.dispose();
});

test("Three.js adapter rejects malformed terrain mesh data", () => {
  assert.throws(
    () => createWorldTerrainChunkBufferGeometry({ positions: [], uvs: [], indices: [] }),
    /valid chunk mesh data/
  );
  const invalid = makeMeshData();
  invalid.indices[0] = 99;
  assert.throws(
    () => createWorldTerrainChunkBufferGeometry(invalid),
    /indices must reference existing vertices/
  );
});

test("terrain chunk mesh binds the exact material IDs and remains detached from scenes", () => {
  const forestMaterial = { name: "forest-floor" };
  const rockMaterial = { name: "rock" };
  const materialSet = {
    materials: [forestMaterial, rockMaterial],
    materialIndexById: { "forest-floor": 0, rock: 1 }
  };
  const mesh = createWorldTerrainChunkMesh(makeMeshData(), materialSet);
  assert.equal(mesh.isMesh, true);
  assert.equal(mesh.material[0], forestMaterial);
  assert.equal(mesh.material[1], rockMaterial);
  assert.equal(mesh.parent, null);
  mesh.geometry.dispose();
});

test("terrain chunk mesh rejects missing material IDs", () => {
  assert.throws(
    () => createWorldTerrainChunkMesh(makeMeshData(), {
      materials: [],
      materialIndexById: {}
    }),
    /Missing loaded terrain material/
  );
});
