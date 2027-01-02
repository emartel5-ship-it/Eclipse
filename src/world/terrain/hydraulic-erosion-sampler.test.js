import test from "node:test";
import assert from "node:assert/strict";
import { sampleCompleteWorldTerrainAt } from "./fixed-terrain-sampler.js";
import { applyHydraulicErosion, sampleHydraulicErosionDelta } from "./hydraulic-erosion-sampler.js";
import { WORLD_SIZE } from "./world-layout.js";

test("hydraulic erosion layer is finite and bounded throughout the main-world grid", () => {
  for (let z = WORLD_SIZE.minZ; z <= WORLD_SIZE.maxZ; z += 100) {
    for (let x = WORLD_SIZE.minX; x <= WORLD_SIZE.maxX; x += 100) {
      const delta = sampleHydraulicErosionDelta(x, z);
      assert.ok(Number.isFinite(delta), "finite erosion delta at " + x + "," + z);
      assert.ok(Math.abs(delta) <= 1, "safe erosion envelope at " + x + "," + z);
    }
  }
});

test("eroded world samples preserve authored terrain and add only the reviewed delta", () => {
  const samples = [
    [-1120, 520],
    [1400, -1200],
    [720, 780],
    [-880, -1210],
    [0, 0]
  ];
  for (const [x, z] of samples) {
    const authored = sampleCompleteWorldTerrainAt(x, z);
    if (!authored) continue;
    const eroded = applyHydraulicErosion(authored);
    const delta = sampleHydraulicErosionDelta(x, z);
    assert.ok(eroded);
    assert.ok(Math.abs((eroded.terrainHeight - authored.terrainHeight) - delta) < 1e-6);
    assert.equal(eroded.regionId, authored.regionId);
  }
});

test("erosion sampler returns zero outside the 4 km world", () => {
  assert.equal(sampleHydraulicErosionDelta(WORLD_SIZE.minX - 0.01, 0), 0);
  assert.equal(sampleHydraulicErosionDelta(0, WORLD_SIZE.maxZ + 0.01), 0);
});
