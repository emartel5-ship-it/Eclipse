import test from "node:test";
import assert from "node:assert/strict";
import {
  createWorldTerrainChunkBufferGeometry,
  createWorldTerrainChunkMesh
} from "./world-terrain-chunk-three-geometry.js";

function makeMeshData() {
  return {
    positions: [
      0, 0, 0, 1, 0, 0, 0, 0, 1,
      1, 0, 0, 1, 0, 1, 0, 0, 1,
      1, 0, 1, 2, 0, 1, 2, 0, 2
    ],
    normals: [
      0.6, 0.8, 0, 0.6, 0.8, 0, 0.6, 0.8, 0,
      0.6, 0.8, 0, 0.6, 0.8, 0, 0.6, 0.8, 0,
      0.6, 0.8, 0, 0.6, 0.8, 0, 0.6, 0.8, 0
    ],
    uvs: [0, 0, 1, 0, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 2, 1, 2, 2],
    indices: [0, 1, 2, 3, 4, 5, 6, 7, 8],
    triangleMaterialIds: ["forest-floor", "forest-floor", "rock"],
    triangleBlendMaterialIds: ["forest-moss", null, "forest-floor"],
    triangleBlendWeights: [0.35, 0, 0.6]
  };
}

test("Three.js adapter welds shared vertices for continuous terrain normals", () => {
  const result = createWorldTerrainChunkBufferGeometry(makeMeshData());
  const { geometry, materialIds } = result;
  assert.deepEqual(materialIds, ["forest-floor", "rock"]);
  assert.equal(geometry.getAttribute("position").count, 9);
  assert.equal(geometry.getAttribute("uv").count, 9);
  assert.equal(geometry.getAttribute("uv2").count, 9);
  assert.equal(geometry.getAttribute("normal").count, 9);
  assert.ok(Math.abs(geometry.getAttribute("normal").getX(0) - 0.6) < 1e-6);
  assert.ok(Math.abs(geometry.getAttribute("normal").getY(0) - 0.8) < 1e-6);
  assert.deepEqual(result.blendMaterialIds, ["forest-floor", "forest-moss"]);
  assert.equal(geometry.getAttribute("blendMaterialIndex").count, 9);
  assert.equal(geometry.getAttribute("blendWeight").count, 9);
  assert.equal(geometry.getAttribute("blendMaterialIndex").getX(0), 1);
  assert.ok(Math.abs(geometry.getAttribute("blendWeight").getX(0) - 0.35) < 1e-6);
  assert.equal(geometry.index.count, 9);
  assert.deepEqual(geometry.groups, [
    { start: 0, count: 6, materialIndex: 0 },
    { start: 6, count: 3, materialIndex: 1 }
  ]);
  assert.ok(geometry.boundingBox);
  assert.ok(geometry.boundingSphere);
  const sharedCornerNormal = geometry.getAttribute("normal");
  assert.ok(Number.isFinite(sharedCornerNormal.getX(2)));
  geometry.dispose();
});

test("Three.js adapter rejects malformed or non-finite terrain mesh data", () => {
  assert.throws(
    () => createWorldTerrainChunkBufferGeometry({ positions: [], uvs: [], indices: [] }),
    /valid chunk mesh data/
  );
  const invalidIndex = makeMeshData();
  invalidIndex.indices[0] = 99;
  assert.throws(
    () => createWorldTerrainChunkBufferGeometry(invalidIndex),
    /indices must reference existing vertices/
  );
  const invalidNormal = makeMeshData();
  invalidNormal.normals[0] = Number.NaN;
  assert.throws(
    () => createWorldTerrainChunkBufferGeometry(invalidNormal),
    /positions and UVs must be finite/
  );
  const invalidPosition = makeMeshData();
  invalidPosition.positions[0] = Number.NaN;
  assert.throws(
    () => createWorldTerrainChunkBufferGeometry(invalidPosition),
    /must be finite/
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
