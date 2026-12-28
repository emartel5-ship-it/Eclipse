import test from "node:test";
import assert from "node:assert/strict";
import { WORLD_REGIONS, WORLD_SIZE } from "./world-layout.js";
import {
  HIGHLANDS_FOREST_TRANSITION_DESIGN,
  HIGHLANDS_SANCTUARY_TRANSITION_DESIGN
} from "./region-transitions.js";
import {
  buildWorldTerrainChunkPlan,
  WORLD_TERRAIN_CHUNK_SIZE
} from "./world-terrain-chunk-plan.js";

test("complete world terrain plan covers every surface region with bounded chunks", () => {
  const plan = buildWorldTerrainChunkPlan();
  const surfaceRegions = WORLD_REGIONS.filter(region => !region.underground);

  assert.equal(plan.regionCount, 4);
  assert.ok(plan.chunks.some(chunk => chunk.transitionOnly &&
    chunk.transitionCorridorId === "highlands-forest-river"));
  assert.equal(plan.chunkSize, WORLD_TERRAIN_CHUNK_SIZE);
  assert.ok(plan.chunkCount > 0);
  assert.deepEqual(Object.keys(plan.countsByRegion).sort(),
    surfaceRegions.map(region => region.id).sort());

  for (const region of surfaceRegions) {
    assert.ok(plan.countsByRegion[region.id] > 0);
    const regionChunks = plan.chunks.filter(chunk => chunk.regionId === region.id);
    for (const [x, z] of region.outline) {
      assert.ok(regionChunks.some(chunk =>
        x >= chunk.bounds.minX - 1e-9 &&
        x <= chunk.bounds.maxX + 1e-9 &&
        z >= chunk.bounds.minZ - 1e-9 &&
        z <= chunk.bounds.maxZ + 1e-9
      ), region.id + " outline vertex is not covered by a terrain chunk");
    }
  }

  for (const chunk of plan.chunks) {
    assert.ok(chunk.bounds.minX >= WORLD_SIZE.minX);
    assert.ok(chunk.bounds.maxX <= WORLD_SIZE.maxX);
    assert.ok(chunk.bounds.minZ >= WORLD_SIZE.minZ);
    assert.ok(chunk.bounds.maxZ <= WORLD_SIZE.maxZ);
    assert.ok(chunk.bounds.maxX - chunk.bounds.minX > 0);
    assert.ok(chunk.bounds.maxZ - chunk.bounds.minZ > 0);
    assert.ok(chunk.bounds.maxX - chunk.bounds.minX <= WORLD_TERRAIN_CHUNK_SIZE);
    assert.ok(chunk.bounds.maxZ - chunk.bounds.minZ <= WORLD_TERRAIN_CHUNK_SIZE);
    assert.ok(chunk.clipPolygon.length >= 3);
  }
});

test("world terrain chunk plan is deterministic and contains no duplicate IDs", () => {
  const first = buildWorldTerrainChunkPlan();
  const second = buildWorldTerrainChunkPlan();
  assert.deepEqual(first.chunks.map(chunk => chunk.id), second.chunks.map(chunk => chunk.id));
  assert.equal(new Set(first.chunks.map(chunk => chunk.id)).size, first.chunkCount);
});

test("world terrain chunk plan supports alternate safe chunk sizes", () => {
  const plan = buildWorldTerrainChunkPlan({ chunkSize: 128 });
  assert.equal(plan.chunkSize, 128);
  assert.ok(plan.chunkCount > 0);
  assert.ok(plan.chunkCount > buildWorldTerrainChunkPlan().chunkCount);
  assert.throws(() => buildWorldTerrainChunkPlan({ chunkSize: 32 }), /chunkSize/);
  assert.throws(() => buildWorldTerrainChunkPlan({ chunkSize: 1024 }), /chunkSize/);
});


test("chunk plan excludes bounding-box-only false positives and remains deterministic", () => {
  const plan = buildWorldTerrainChunkPlan();
  for (const chunk of plan.chunks.filter(item => !item.transitionOnly && !item.worldFill)) {
    const region = WORLD_REGIONS.find(item => item.id === chunk.regionId);
    const polygon = region.outline;
    const bounds = {
      minX: Math.min(...polygon.map(point => point[0])),
      maxX: Math.max(...polygon.map(point => point[0])),
      minZ: Math.min(...polygon.map(point => point[1])),
      maxZ: Math.max(...polygon.map(point => point[1]))
    };
    assert.ok(chunk.bounds.maxX >= bounds.minX);
    assert.ok(chunk.bounds.minX <= bounds.maxX);
    assert.ok(chunk.bounds.maxZ >= bounds.minZ);
    assert.ok(chunk.bounds.minZ <= bounds.maxZ);
  }
  assert.deepEqual(
    plan.chunks.map(chunk => chunk.id),
    buildWorldTerrainChunkPlan().chunks.map(chunk => chunk.id)
  );
});

test("terrain chunk plan has no duplicate region-cell assignments", () => {
  const plan = buildWorldTerrainChunkPlan();
  const keys = plan.chunks.filter(chunk => !chunk.transitionOnly).map(chunk =>
    chunk.regionId + ":" + chunk.column + ":" + chunk.row
  );
  assert.equal(new Set(keys).size, keys.length);
});

test("live river transition is included in the terrain chunk plan for both biome halves", () => {
  const plan = buildWorldTerrainChunkPlan();
  const transitionChunks = plan.chunks.filter(chunk =>
    chunk.transitionOnly &&
    chunk.transitionCorridorId === "highlands-forest-river"
  );
  assert.ok(transitionChunks.some(chunk => chunk.regionId === "highlands"));
  assert.ok(transitionChunks.some(chunk => chunk.regionId === "ancient-forest"));
  assert.ok(transitionChunks.every(chunk => chunk.clipPolygon.length === 4));
  assert.equal(HIGHLANDS_FOREST_TRANSITION_DESIGN.status, "active");
});

test("live Highlands–Sanctuary saddle is included in both streamed corridor halves", () => {
  const plan = buildWorldTerrainChunkPlan();
  const saddleChunks = plan.chunks.filter(chunk =>
    chunk.transitionOnly &&
    chunk.transitionCorridorId === HIGHLANDS_SANCTUARY_TRANSITION_DESIGN.id
  );

  assert.ok(saddleChunks.length > 0);
  assert.ok(saddleChunks.some(chunk => chunk.regionId === "eclipse-sanctuary"));
  assert.ok(saddleChunks.some(chunk => chunk.regionId === "highlands"));
  assert.ok(saddleChunks.every(chunk => chunk.clipPolygon.length === 4));
  assert.equal(HIGHLANDS_SANCTUARY_TRANSITION_DESIGN.status, "active");
});


test("the terrain plan includes non-overlapping-priority fill cells for the entire 4 km square", () => {
  const plan = buildWorldTerrainChunkPlan();
  const fillChunks = plan.chunks.filter(chunk => chunk.worldFill);
  assert.equal(fillChunks.length, 16 * 16);
  assert.ok(fillChunks.every(chunk =>
    chunk.regionId === "world-fill" &&
    chunk.clipPolygon.length === 4 &&
    chunk.bounds.maxX - chunk.bounds.minX <= plan.chunkSize &&
    chunk.bounds.maxZ - chunk.bounds.minZ <= plan.chunkSize
  ));
  for (const [x, z] of [
    [-2000, -2000], [2000, -2000], [-2000, 2000], [2000, 2000]
  ]) {
    assert.ok(fillChunks.some(chunk =>
      x >= chunk.bounds.minX && x <= chunk.bounds.maxX &&
      z >= chunk.bounds.minZ && z <= chunk.bounds.maxZ
    ));
  }
});
