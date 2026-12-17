import test from "node:test";
import assert from "node:assert/strict";
import { buildWorldTerrainChunkPlan } from "./world-terrain-chunk-plan.js";
import { selectWorldTerrainChunks } from "./world-terrain-runtime.js";

test("terrain runtime selects a bounded nearest-first window around the player", () => {
  const plan = buildWorldTerrainChunkPlan();
  const selected = selectWorldTerrainChunks(plan, -1120, 520, { radius: 1, maxChunks: 12 });
  assert.ok(selected.length > 0);
  assert.ok(selected.length <= 12);
  assert.equal(new Set(selected.map(chunk => chunk.id)).size, selected.length);
  const distances = selected.map(chunk => {
    const dx = Math.max(chunk.bounds.minX - -1120, 0, -1120 - chunk.bounds.maxX);
    const dz = Math.max(chunk.bounds.minZ - 520, 0, 520 - chunk.bounds.maxZ);
    return dx * dx + dz * dz;
  });
  assert.deepEqual(distances, [...distances].sort((a, b) => a - b));
});

test("terrain runtime selection stays within the authored chunk window", () => {
  const plan = buildWorldTerrainChunkPlan();
  const selected = selectWorldTerrainChunks(plan, 1400, -1200, { radius: 0, maxChunks: 8 });
  assert.ok(selected.length > 0);
  const col = Math.floor((1400 - plan.worldBounds.minX) / plan.chunkSize);
  const row = Math.floor((-1200 - plan.worldBounds.minZ) / plan.chunkSize);
  assert.ok(selected.every(chunk => chunk.column === col && chunk.row === row));
});

test("terrain runtime validates selection limits", () => {
  const plan = buildWorldTerrainChunkPlan();
  assert.throws(() => selectWorldTerrainChunks(plan, 0, 0, { radius: -1 }), /valid coordinates/);
  assert.throws(() => selectWorldTerrainChunks(plan, 0, 0, { maxChunks: 0 }), /valid coordinates/);
});
