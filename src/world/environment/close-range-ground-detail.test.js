import test from "node:test";
import assert from "node:assert/strict";
import { Group } from "three";
import { createCloseRangeGroundDetail } from "./close-range-ground-detail.js";

test("close-range ground detail stays inside configured instance budgets and recycles by player cell", () => {
  const scene = new Group();
  const runtime = createCloseRangeGroundDetail(scene, {
    sampleSurface: (x, z) => ({
      surfaceType: "terrain",
      surfaceHeight: 120 + Math.sin(x * 0.02) * 2 + Math.cos(z * 0.02) * 2
    }),
    worldToScene: (x, z) => ({ x, z }),
    worldHeightToSceneHeight: height => height,
    radius: 40,
    spacing: 2.5,
    maxGrass: 100,
    maxPebbles: 40
  });

  const first = runtime.update(0, 0);
  assert.ok(first.activeGrass > 0);
  assert.ok(first.activePebbles > 0);
  assert.ok(first.activeGrass <= 100);
  assert.ok(first.activePebbles <= 40);
  assert.equal(first.totalInstances, first.activeGrass + first.activePebbles);
  assert.equal(scene.children.length, 1);

  const sameCell = runtime.update(1, 1);
  assert.equal(sameCell.recycledCell, first.recycledCell);
  const moved = runtime.update(8, 0);
  assert.notEqual(moved.recycledCell, first.recycledCell);
  assert.ok(moved.totalInstances <= 140);

  runtime.dispose();
  assert.equal(scene.children.length, 0);
  assert.equal(runtime.getStats().activeGrass, 0);
});

test("close-range ground detail ignores roads and invalid terrain samples", () => {
  const scene = new Group();
  const runtime = createCloseRangeGroundDetail(scene, {
    sampleSurface: () => null,
    worldToScene: (x, z) => ({ x, z }),
    worldHeightToSceneHeight: height => height,
    maxGrass: 32,
    maxPebbles: 12
  });
  const stats = runtime.update(0, 0);
  assert.equal(stats.totalInstances, 0);
  runtime.dispose();
});
