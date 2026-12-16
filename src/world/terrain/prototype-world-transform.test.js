import test from "node:test";
import assert from "node:assert/strict";
import { sampleFixedTerrainAt } from "./fixed-terrain-sampler.js";
import {
  PROTOTYPE_WORLD_ORIGIN,
  worldToSceneCoordinates,
  sceneToWorldCoordinates,
  worldHeightToSceneHeight,
  sceneHeightToWorldHeight
} from "./prototype-world-transform.js";

test("Ranger's Clearing is the local origin with authored terrain elevation", () => {
  const sampled = sampleFixedTerrainAt(
    PROTOTYPE_WORLD_ORIGIN.worldX,
    PROTOTYPE_WORLD_ORIGIN.worldZ
  );
  assert.ok(sampled);
  assert.equal(PROTOTYPE_WORLD_ORIGIN.worldY, sampled.terrainHeight);
  assert.deepEqual(
    worldToSceneCoordinates(PROTOTYPE_WORLD_ORIGIN.worldX, PROTOTYPE_WORLD_ORIGIN.worldZ),
    { x: 0, z: 0 }
  );
  assert.equal(worldHeightToSceneHeight(PROTOTYPE_WORLD_ORIGIN.worldY), 0);
});

test("world and local scene coordinates round-trip without scale drift", () => {
  for (const [worldX, worldZ] of [
    [-1120, 520], [-520, 80], [520, -780], [720, 780]
  ]) {
    const local = worldToSceneCoordinates(worldX, worldZ);
    const world = sceneToWorldCoordinates(local.x, local.z);
    assert.ok(Math.abs(world.x - worldX) < 1e-10);
    assert.ok(Math.abs(world.z - worldZ) < 1e-10);
  }
});

test("world and local scene elevations round-trip", () => {
  for (const worldY of [-20, 0, 18.75, 125]) {
    const localY = worldHeightToSceneHeight(worldY);
    assert.ok(Math.abs(sceneHeightToWorldHeight(localY) - worldY) < 1e-10);
  }
});

test("coordinate transform rejects non-finite inputs", () => {
  assert.equal(worldToSceneCoordinates(NaN, 0), null);
  assert.equal(sceneToWorldCoordinates(0, Infinity), null);
  assert.equal(worldHeightToSceneHeight(Infinity), null);
  assert.equal(sceneHeightToWorldHeight(NaN), null);
});
