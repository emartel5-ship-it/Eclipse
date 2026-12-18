import test from "node:test";
import assert from "node:assert/strict";
import { WORLD_REGIONS } from "./world-layout.js";
import { buildWorldTerrainChunkPlan } from "./world-terrain-chunk-plan.js";
import {
  buildWorldTerrainChunkClipData,
  buildWorldTerrainChunkClipPlan
} from "./world-terrain-chunk-clipping.js";

function area(polygon) {
  let twiceArea = 0;
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    twiceArea += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(twiceArea) / 2;
}

function regionArea(polygon) {
  return area(polygon);
}

test("every clipped chunk piece stays inside its rectangular bounds", () => {
  const plan = buildWorldTerrainChunkPlan();
  const clipped = buildWorldTerrainChunkClipPlan(plan);
  assert.equal(clipped.chunkCount, plan.chunkCount);
  assert.equal(clipped.nonEmptyChunkCount, plan.chunkCount);
  assert.ok(clipped.pieceCount >= clipped.chunkCount);
  assert.ok(clipped.vertexCount >= clipped.pieceCount * 3);

  for (const clip of clipped.clips) {
    assert.equal(clip.chunkId, plan.chunks.find(chunk => chunk.id === clip.chunkId).id);
    for (const piece of clip.pieces) {
      assert.ok(piece.length >= 3);
      for (const [x, z] of piece) {
        assert.ok(x >= clip.bounds.minX - 1e-6);
        assert.ok(x <= clip.bounds.maxX + 1e-6);
        assert.ok(z >= clip.bounds.minZ - 1e-6);
        assert.ok(z <= clip.bounds.maxZ + 1e-6);
      }
    }
  }
});

test("clipped chunk pieces reconstruct each complete authored region area", () => {
  const fullPlan = buildWorldTerrainChunkPlan();
  const basePlan = {
    ...fullPlan,
    chunks: fullPlan.chunks.filter(chunk => !chunk.transitionOnly)
  };
  const plan = buildWorldTerrainChunkClipPlan(basePlan);
  for (const region of WORLD_REGIONS.filter(item => !item.underground)) {
    const expected = regionArea(region.outline);
    const actual = plan.areaByRegion[region.id] ?? 0;
    assert.ok(Math.abs(actual - expected) <= Math.max(1e-5, expected * 1e-9),
      region.id + " chunk clipping lost or duplicated polygon area");
  }
});

test("chunk clipping is deterministic and immutable", () => {
  const chunk = buildWorldTerrainChunkPlan().chunks[0];
  const first = buildWorldTerrainChunkClipData(chunk);
  const second = buildWorldTerrainChunkClipData(chunk);
  assert.deepEqual(first, second);
  assert.ok(Object.isFrozen(first));
  assert.ok(Object.isFrozen(first.pieces));
  for (const piece of first.pieces) {
    assert.ok(Object.isFrozen(piece));
    for (const point of piece) assert.ok(Object.isFrozen(point));
  }
});

test("invalid chunk clip input is rejected", () => {
  assert.throws(() => buildWorldTerrainChunkClipData(null), /valid chunk/);
  assert.throws(() => buildWorldTerrainChunkClipData({
    regionId: "bad",
    clipPolygon: [[0, 0], [1, 0], [0, 1]],
    bounds: { minX: 1, maxX: 1, minZ: 0, maxZ: 1 }
  }), /valid chunk/);
});
