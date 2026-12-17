import test from "node:test";
import assert from "node:assert/strict";
import { buildWorldTerrainChunkPlan } from "./world-terrain-chunk-plan.js";
import {
  buildWorldTerrainChunkMeshData,
  WORLD_TERRAIN_DEFAULT_SAMPLE_SPACING
} from "./world-terrain-chunk-mesh-data.js";

function findChunk(plan, regionId, column, row) {
  return plan.chunks.find(chunk =>
    chunk.regionId === regionId &&
    chunk.column === column &&
    chunk.row === row
  );
}

test("world chunk mesh data contains finite sampled geometry and world-space UVs", () => {
  const plan = buildWorldTerrainChunkPlan();
  const chunk = findChunk(plan, "ancient-forest", 3, 8);
  assert.ok(chunk);
  const mesh = buildWorldTerrainChunkMeshData(chunk);
  assert.equal(mesh.sampleSpacing, WORLD_TERRAIN_DEFAULT_SAMPLE_SPACING);
  assert.ok(mesh.triangleCount > 0);
  assert.equal(mesh.vertexCount, mesh.triangleCount * 3);
  assert.equal(mesh.positions.length, mesh.vertexCount * 3);
  assert.equal(mesh.uvs.length, mesh.vertexCount * 2);
  assert.equal(mesh.indices.length, mesh.triangleCount * 3);
  assert.equal(mesh.triangleMaterialIds.length, mesh.triangleCount);
  assert.equal(mesh.triangleBlendMaterialIds.length, mesh.triangleCount);
  assert.equal(mesh.triangleBlendWeights.length, mesh.triangleCount);
  assert.ok(mesh.triangleBlendWeights.every(weight =>
    Number.isFinite(weight) && weight >= 0 && weight <= 1
  ));
  assert.ok(mesh.triangleBlendMaterialIds.every((id, index) =>
    id === null ? mesh.triangleBlendWeights[index] === 0 : typeof id === "string"
  ));
  assert.ok(mesh.coveredArea > 0);
  assert.ok(mesh.positions.every(Number.isFinite));
  assert.ok(mesh.uvs.every(Number.isFinite));
  assert.ok(mesh.indices.every(index => index >= 0 && index < mesh.vertexCount));
  assert.ok(mesh.triangleMaterialIds.every(id => typeof id === "string"));
});

test("generated chunk triangles remain inside chunk bounds", () => {
  const plan = buildWorldTerrainChunkPlan();
  const chunk = findChunk(plan, "forgotten-kingdom", 9, 10);
  assert.ok(chunk);
  const mesh = buildWorldTerrainChunkMeshData(chunk, { sampleSpacing: 8 });
  const { minX, maxX, minZ, maxZ } = chunk.bounds;
  for (let i = 0; i < mesh.positions.length; i += 3) {
    const x = mesh.positions[i];
    const z = mesh.positions[i + 2];
    assert.ok(x >= minX - 1e-6 && x <= maxX + 1e-6);
    assert.ok(z >= minZ - 1e-6 && z <= maxZ + 1e-6);
  }
});

test("mesh data is deterministic and respects region ownership", () => {
  const plan = buildWorldTerrainChunkPlan();
  const chunk = findChunk(plan, "eclipse-sanctuary", 5, 3);
  assert.ok(chunk);
  const first = buildWorldTerrainChunkMeshData(chunk);
  const second = buildWorldTerrainChunkMeshData(chunk);
  assert.deepEqual(first, second);
  assert.ok(first.coveredArea > 0);
  assert.ok(first.rejectedOwnershipArea >= 0);
});

test("mesh generator rejects invalid spacing and malformed chunks", () => {
  const chunk = buildWorldTerrainChunkPlan().chunks[0];
  assert.throws(() => buildWorldTerrainChunkMeshData(chunk, { sampleSpacing: 2 }), /sampleSpacing/);
  assert.throws(() => buildWorldTerrainChunkMeshData(chunk, { sampleSpacing: 128 }), /sampleSpacing/);
  assert.throws(() => buildWorldTerrainChunkMeshData(null), /valid planned chunk/);
});

test("region-edge chunks retain valid terrain triangles", () => {
  const plan = buildWorldTerrainChunkPlan();
  const edgeChunk = plan.chunks.find(chunk =>
    chunk.regionId === "ancient-forest" && chunk.bounds.minX === -2000
  );
  assert.ok(edgeChunk);
  const mesh = buildWorldTerrainChunkMeshData(edgeChunk, { sampleSpacing: 8 });
  assert.ok(mesh.triangleCount > 0);
  assert.ok(mesh.coveredArea > 0);
  assert.ok(mesh.positions.every(Number.isFinite));
});
