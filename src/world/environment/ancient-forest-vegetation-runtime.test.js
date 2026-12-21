import test from "node:test";
import assert from "node:assert/strict";
import { getAncientForestVegetationChunkBounds, createAncientForestVegetationRuntime } from "./ancient-forest-vegetation-runtime.js";

test("vegetation chunk bounds partition the 4 km world and clamp its edges", () => {
  assert.deepEqual(getAncientForestVegetationChunkBounds(0, 0), {
    minX: -2000, maxX: -1744, minZ: -2000, maxZ: -1744
  });
  assert.deepEqual(getAncientForestVegetationChunkBounds(15, 15), {
    minX: 1840, maxX: 2000, minZ: 1840, maxZ: 2000
  });
});

test("vegetation runtime rejects unsafe streaming limits", () => {
  assert.throws(() => createAncientForestVegetationRuntime({ isObject3D: true }, { radius: 4 }));
});

test("vegetation runtime loads nearby authored chunks and releases distant chunks", async () => {
  const scene = { isObject3D: true };
  const calls = [];
  const fakeLoader = async (_scene, bounds, options) => {
    calls.push({ bounds, options });
    return { renderedInstanceCount: 12, plannedInstanceCount: 12, roleCounts: { canopy: 6, understory: 6 }, dispose() { this.disposed = true; } };
  };
  const runtime = createAncientForestVegetationRuntime(scene, {
    loadChunk: fakeLoader,
    radius: 0,
    maxActiveChunks: 1,
    maxConcurrentLoads: 1
  });
  runtime.update(-1120, 520);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(calls.length, 1);
  assert.equal(runtime.getStats().activeChunks, 1);
  assert.equal(runtime.getStats().renderedInstanceCount, 12);
  runtime.update(-1600, 100);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(runtime.getStats().activeChunks, 1);
  assert.equal(runtime.getStats().unloadCount, 1);
  runtime.dispose();
  assert.equal(runtime.getStats().state, "disposed");
});
