import test from "node:test";
import assert from "node:assert/strict";
import { buildWorldTerrainChunkPlan } from "./world-terrain-chunk-plan.js";
import { createTerrainSampleCache } from "./terrain-sample-cache.js";
import {
  buildWorldTerrainChunkMeshData,
  canonicalizeTerrainStyleMaterialPair,
  projectTerrainStyleOntoMaterialPair,
  WORLD_TERRAIN_DEFAULT_SAMPLE_SPACING
} from "./world-terrain-chunk-mesh-data.js";

function findChunk(plan, regionId, column, row) {
  return plan.chunks.find(chunk =>
    !chunk.transitionOnly &&
    chunk.regionId === regionId &&
    chunk.column === column &&
    chunk.row === row
  );
}

test("reversed terrain material pairs canonicalize to one stable shader orientation", () => {
  const cliffToStone = canonicalizeTerrainStyleMaterialPair({
    materialId: "highland-cliff",
    blendMaterialId: "high-alpine-stone",
    blendWeight: 0.2
  });
  const stoneToCliff = canonicalizeTerrainStyleMaterialPair({
    materialId: "high-alpine-stone",
    blendMaterialId: "highland-cliff",
    blendWeight: 0.8
  });

  assert.equal(cliffToStone.materialId, "high-alpine-stone");
  assert.equal(cliffToStone.blendMaterialId, "highland-cliff");
  assert.equal(cliffToStone.blendWeight, 0.8);
  assert.deepEqual(cliffToStone, stoneToCliff);
});

test("terrain blend projection preserves vertex variation when adjacent vertices classify into another material pair", () => {
  const weight = projectTerrainStyleOntoMaterialPair({
    materialId: "mountain-meadow",
    blendMaterialId: "highland-grass",
    blendWeight: 0.35
  }, "high-alpine-stone", "highland-cliff");

  assert.ok(weight > 0.7 && weight < 0.9,
    "a meadow vertex should project to its nearest continuous blend position on an alpine/cliff triangle");
  assert.notEqual(weight, 0.5,
    "a mismatched vertex pair must not inherit the triangle-centre weight");
});

test("world chunk mesh data contains finite sampled geometry and world-space UVs", () => {
  const plan = buildWorldTerrainChunkPlan();
  const chunk = findChunk(plan, "ancient-forest", 3, 8);
  assert.ok(chunk);
  const mesh = buildWorldTerrainChunkMeshData(chunk);
  assert.equal(mesh.sampleSpacing, WORLD_TERRAIN_DEFAULT_SAMPLE_SPACING);
  assert.ok(mesh.triangleCount > 0);
  assert.ok(mesh.terrainSampleCacheHits > 0,
    "repeated vertex and slope samples should reuse cached world heights");
  assert.ok(mesh.terrainSampleRequests > mesh.terrainSampleCount);
  assert.equal(mesh.vertexCount, mesh.triangleCount * 3);
  assert.equal(mesh.positions.length, mesh.vertexCount * 3);
  assert.equal(mesh.normals.length, mesh.vertexCount * 3);
  assert.ok(mesh.normals.every(Number.isFinite));
  for (let i = 0; i < mesh.normals.length; i += 3) {
    const length = Math.hypot(mesh.normals[i], mesh.normals[i + 1], mesh.normals[i + 2]);
    assert.ok(Math.abs(length - 1) < 1e-5, "terrain normals should be unit length");
  }
  assert.equal(mesh.uvs.length, mesh.vertexCount * 2);
  assert.equal(mesh.indices.length, mesh.triangleCount * 3);
  assert.equal(mesh.triangleMaterialIds.length, mesh.triangleCount);
  assert.equal(mesh.triangleBlendMaterialIds.length, mesh.triangleCount);
  assert.equal(mesh.triangleBlendWeights.length, mesh.triangleCount);
  assert.equal(mesh.vertexBlendWeights.length, mesh.vertexCount);
  assert.ok(mesh.vertexBlendWeights.every(weight => Number.isFinite(weight) && weight >= 0 && weight <= 1));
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

test("terrain triangle winding faces upward and agrees with sampled normals in all four biomes", () => {
  const plan = buildWorldTerrainChunkPlan();
  const representatives = [
    findChunk(plan, "ancient-forest", 3, 8),
    plan.chunks.find(chunk => chunk.regionId === "highlands" && !chunk.transitionOnly),
    plan.chunks.find(chunk => chunk.regionId === "forgotten-kingdom" && !chunk.transitionOnly),
    plan.chunks.find(chunk => chunk.regionId === "eclipse-sanctuary" && !chunk.transitionOnly)
  ];
  assert.ok(representatives.every(Boolean), "each surface biome needs a representative chunk");

  for (const chunk of representatives) {
    const mesh = buildWorldTerrainChunkMeshData(chunk, { sampleSpacing: 24 });
    assert.ok(mesh.triangleCount > 0, chunk.regionId + " should contain terrain triangles");
    for (let offset = 0; offset < Math.min(mesh.indices.length, 300); offset += 3) {
      const a = mesh.indices[offset] * 3;
      const b = mesh.indices[offset + 1] * 3;
      const c = mesh.indices[offset + 2] * 3;
      const ab = [
        mesh.positions[b] - mesh.positions[a],
        mesh.positions[b + 1] - mesh.positions[a + 1],
        mesh.positions[b + 2] - mesh.positions[a + 2]
      ];
      const ac = [
        mesh.positions[c] - mesh.positions[a],
        mesh.positions[c + 1] - mesh.positions[a + 1],
        mesh.positions[c + 2] - mesh.positions[a + 2]
      ];
      const face = [
        ab[1] * ac[2] - ab[2] * ac[1],
        ab[2] * ac[0] - ab[0] * ac[2],
        ab[0] * ac[1] - ab[1] * ac[0]
      ];
      const normalOffset = mesh.indices[offset] * 3;
      const normal = [
        mesh.normals[normalOffset],
        mesh.normals[normalOffset + 1],
        mesh.normals[normalOffset + 2]
      ];
      assert.ok(face[1] > 0,
        chunk.regionId + " terrain face must point upward");
      assert.ok(face[0] * normal[0] + face[1] * normal[1] + face[2] * normal[2] > 0,
        chunk.regionId + " face winding must agree with its sampled vertex normal");
    }
  }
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


test("adjacent same-region chunks agree on shared terrain edge heights", () => {
  const plan = buildWorldTerrainChunkPlan();
  const pairs = [];
  const byKey = new Map(plan.chunks.filter(chunk => !chunk.transitionOnly).map(chunk => [
    chunk.regionId + ":" + chunk.column + ":" + chunk.row, chunk
  ]));
  for (const chunk of plan.chunks.filter(item => !item.transitionOnly)) {
    const east = byKey.get(chunk.regionId + ":" + (chunk.column + 1) + ":" + chunk.row);
    const south = byKey.get(chunk.regionId + ":" + chunk.column + ":" + (chunk.row + 1));
    if (east) pairs.push([chunk, east, "east"]);
    if (south) pairs.push([chunk, south, "south"]);
  }

  let verifiedEdges = 0;
  for (const [a, b, direction] of pairs) {
    const meshA = buildWorldTerrainChunkMeshData(a, { sampleSpacing: 24 });
    const meshB = buildWorldTerrainChunkMeshData(b, { sampleSpacing: 24 });
    const boundary = direction === "east" ? a.bounds.maxX : a.bounds.maxZ;
    const collect = (mesh, axis) => {
      const values = new Map();
      for (let i = 0; i < mesh.positions.length; i += 3) {
        const x = mesh.positions[i];
        const y = mesh.positions[i + 1];
        const z = mesh.positions[i + 2];
        const normal = mesh.normals.slice(i, i + 3);
        const edgeValue = direction === "east" ? x : z;
        if (Math.abs(edgeValue - boundary) > 1e-6) continue;
        const along = direction === "east" ? z : x;
        values.set(along.toFixed(5), { height: y, normal });
      }
      return values;
    };
    const edgeA = collect(meshA, direction);
    const edgeB = collect(meshB, direction);
    let shared = 0;
    for (const [along, sampleA] of edgeA) {
      if (!edgeB.has(along)) continue;
      const sampleB = edgeB.get(along);
      assert.ok(Math.abs(sampleA.height - sampleB.height) <= 1e-5,
        "shared edge height differs at " + along + " for " + a.id + " / " + b.id);
      for (let axis = 0; axis < 3; axis++) {
        assert.ok(Math.abs(sampleA.normal[axis] - sampleB.normal[axis]) <= 1e-5,
          "shared edge normal differs at " + along + " for " + a.id + " / " + b.id);
      }
      shared++;
    }
    if (shared >= 2) verifiedEdges++;
    if (verifiedEdges >= 4) break;
  }
  assert.ok(verifiedEdges >= 4,
    "expected at least four adjacent chunk edges with matching shared samples");
});


test("Highlands–Forest river transition is emitted as real streamed terrain", () => {
  const plan = buildWorldTerrainChunkPlan();
  const chunk = plan.chunks.find(item =>
    item.transitionOnly &&
    item.transitionCorridorId === "highlands-forest-river" &&
    item.regionId === "highlands"
  );
  assert.ok(chunk, "river transition chunk should be part of the streamed plan");
  const mesh = buildWorldTerrainChunkMeshData(chunk, { sampleSpacing: 8 });
  assert.ok(mesh.triangleCount > 0, "river transition chunk should contain real terrain triangles");
  assert.ok(mesh.positions.every(Number.isFinite));
});

test("Forest–Kingdom connector is emitted as real chunk terrain, not just a route overlay", () => {
  const plan = buildWorldTerrainChunkPlan();
  const chunk = findChunk(plan, "ancient-forest", 8, 10);
  assert.ok(chunk, "connector chunk should be part of the streamed world plan");
  const mesh = buildWorldTerrainChunkMeshData(chunk, { sampleSpacing: 8 });
  assert.ok(mesh.triangleCount > 0, "connector chunk should contain real terrain triangles");
  let connectorVertices = 0;
  for (let i = 0; i < mesh.positions.length; i += 3) {
    const x = mesh.positions[i];
    const z = mesh.positions[i + 2];
    if (x >= 0 && z >= 560 && z <= 816) connectorVertices++;
  }
  assert.ok(connectorVertices > 0,
    "chunk mesh should contain vertices in the newly authored connector area");
});


test("Highlands 16m chunks share consistent normals across mountain chunk edges", () => {
  const plan = buildWorldTerrainChunkPlan();
  const highlands = plan.chunks.filter(chunk =>
    chunk.regionId === "highlands" && !chunk.transitionOnly
  );
  const byKey = new Map(highlands.map(chunk => [
    chunk.column + ":" + chunk.row, chunk
  ]));
  let verified = false;

  for (const chunk of highlands) {
    const neighbours = [
      [byKey.get((chunk.column + 1) + ":" + chunk.row), "east"],
      [byKey.get(chunk.column + ":" + (chunk.row + 1)), "south"]
    ];
    for (const [neighbour, direction] of neighbours) {
      if (!neighbour) continue;
      const a = buildWorldTerrainChunkMeshData(chunk, { sampleSpacing: 16 });
      const b = buildWorldTerrainChunkMeshData(neighbour, { sampleSpacing: 16 });
      const boundary = direction === "east" ? chunk.bounds.maxX : chunk.bounds.maxZ;
      const collect = mesh => {
        const values = new Map();
        for (let i = 0; i < mesh.positions.length; i += 3) {
          const x = mesh.positions[i];
          const z = mesh.positions[i + 2];
          const edge = direction === "east" ? x : z;
          if (Math.abs(edge - boundary) > 1e-6) continue;
          const along = direction === "east" ? z : x;
          values.set(along.toFixed(5), mesh.normals.slice(i, i + 3));
        }
        return values;
      };
      const edgeA = collect(a);
      const edgeB = collect(b);
      let shared = 0;
      for (const [along, normalA] of edgeA) {
        const normalB = edgeB.get(along);
        if (!normalB) continue;
        for (let axis = 0; axis < 3; axis++) {
          assert.ok(Math.abs(normalA[axis] - normalB[axis]) < 1e-5,
            "Highlands chunk normal differs at shared edge " + along);
        }
        shared++;
      }
      if (shared >= 2) {
        verified = true;
        break;
      }
    }
    if (verified) break;
  }

  assert.ok(verified, "at least one adjacent Highlands chunk edge should share matching normals");
});


test("adjacent chunk builds reuse a bounded shared world-sample cache", () => {
  const plan = buildWorldTerrainChunkPlan();
  const byKey = new Map(plan.chunks.filter(chunk => !chunk.transitionOnly).map(chunk => [
    chunk.regionId + ":" + chunk.column + ":" + chunk.row, chunk
  ]));
  let pair = null;
  for (const chunk of plan.chunks.filter(item => !item.transitionOnly)) {
    const east = byKey.get(chunk.regionId + ":" + (chunk.column + 1) + ":" + chunk.row);
    if (east) { pair = [chunk, east]; break; }
  }
  assert.ok(pair, "the world should contain adjacent chunks in one region");
  const cache = createTerrainSampleCache({ maxEntries: 4096 });
  const first = buildWorldTerrainChunkMeshData(pair[0], {
    sampleSpacing: 16,
    sampleTerrainAt: cache.sampleAt
  });
  const before = cache.getStats();
  const second = buildWorldTerrainChunkMeshData(pair[1], {
    sampleSpacing: 16,
    sampleTerrainAt: cache.sampleAt
  });
  const after = cache.getStats();
  assert.ok(first.triangleCount > 0 && second.triangleCount > 0);
  assert.ok(after.hits > before.hits,
    "shared boundary samples should be reused by the neighbouring chunk");
  assert.ok(after.entries <= after.maxEntries);
  cache.clear();
  assert.equal(cache.getStats().entries, 0);
});


test("Highlands material blend weights vary smoothly across triangle vertices", () => {
  const plan = buildWorldTerrainChunkPlan();
  const candidates = plan.chunks.filter(chunk =>
    chunk.regionId === "highlands" && !chunk.transitionOnly
  );
  let varyingTriangle = null;

  for (const chunk of candidates) {
    const mesh = buildWorldTerrainChunkMeshData(chunk, { sampleSpacing: 16 });
    for (let triangle = 0; triangle < mesh.triangleCount; triangle++) {
      if (!mesh.triangleBlendMaterialIds[triangle]) continue;
      const weights = mesh.vertexBlendWeights.slice(triangle * 3, triangle * 3 + 3);
      const spread = Math.max(...weights) - Math.min(...weights);
      if (spread > 0.02) {
        varyingTriangle = { chunkId: chunk.id, weights };
        break;
      }
    }
    if (varyingTriangle) break;
  }

  assert.ok(varyingTriangle,
    "at least one Highlands material transition should interpolate blend weights across its triangle vertices");
  assert.ok(varyingTriangle.weights.every(weight =>
    Number.isFinite(weight) && weight >= 0 && weight <= 1
  ));
});

test("world-fill chunk mesh uses the complete-world sampler by default", () => {
  const plan = buildWorldTerrainChunkPlan();
  const chunk = plan.chunks.find(item => item.worldFill);
  assert.ok(chunk, "the world plan should include outer-world fill chunks");

  const mesh = buildWorldTerrainChunkMeshData(chunk, { sampleSpacing: 16 });
  assert.ok(mesh.triangleCount > 0,
    "default mesh sampling must emit authored outer-world fill triangles");
  assert.ok(mesh.coveredArea > 0);
  assert.ok(mesh.positions.every(Number.isFinite));
  assert.ok(mesh.normals.every(Number.isFinite));
});


test("Forest–Kingdom shared boundary remains covered by both biome meshes", () => {
  const plan = buildWorldTerrainChunkPlan();
  const forest = findChunk(plan, "ancient-forest", 8, 10);
  const kingdom = findChunk(plan, "forgotten-kingdom", 8, 10);
  assert.ok(forest, "Forest connector chunk should cover the shared boundary");
  assert.ok(kingdom, "Kingdom connector chunk should cover the shared boundary");

  const forestMesh = buildWorldTerrainChunkMeshData(forest, { sampleSpacing: 8 });
  const kingdomMesh = buildWorldTerrainChunkMeshData(kingdom, { sampleSpacing: 8 });
  const collectBoundaryVertices = mesh => {
    const samples = [];
    for (let offset = 0; offset < mesh.positions.length; offset += 3) {
      const x = mesh.positions[offset];
      const height = mesh.positions[offset + 1];
      const z = mesh.positions[offset + 2];
      if (z < 560 || z > 816) continue;
      const boundaryX = 150 - (z - 350) / 15;
      if (Math.abs(x - boundaryX) > 1e-4) continue;
      samples.push({
        x,
        z,
        height,
        normal: mesh.normals.slice(offset, offset + 3)
      });
    }
    return samples;
  };
  const forestBoundary = collectBoundaryVertices(forestMesh);
  const kingdomBoundary = collectBoundaryVertices(kingdomMesh);
  assert.ok(forestBoundary.length >= 2,
    "Forest mesh must reach the authored diagonal ownership boundary");
  assert.ok(kingdomBoundary.length >= 2,
    "Kingdom mesh must retain triangles up to the shared boundary");

  let sharedSamples = 0;
  for (const forestSample of forestBoundary) {
    const kingdomSample = kingdomBoundary.find(sample =>
      Math.hypot(sample.x - forestSample.x, sample.z - forestSample.z) <= 1e-4
    );
    if (!kingdomSample) continue;
    assert.ok(Math.abs(forestSample.height - kingdomSample.height) <= 1e-5,
      "both biome meshes must use the same authoritative shared-edge height");
    for (let axis = 0; axis < 3; axis++) {
      assert.ok(Math.abs(forestSample.normal[axis] - kingdomSample.normal[axis]) <= 1e-5,
        "both biome meshes must use the same world-space shared-edge normal");
    }
    sharedSamples++;
  }
  assert.ok(sharedSamples >= 2,
    "adjacent biome meshes should share at least two exact seam vertices");
});