import test from "node:test";
import assert from "node:assert/strict";
import { Group, Mesh, BoxGeometry, MeshBasicMaterial, PointLight } from "three";
import { syncCameraCollisionObjects, shouldRefreshCameraCollision } from "./camera-collision-objects.js";

test("camera collision list excludes the player and non-geometry lights", () => {
  const scene = new Group();
  const player = new Group();
  const terrain = new Mesh(new BoxGeometry(2, 1, 2), new MeshBasicMaterial());
  const light = new PointLight();
  scene.add(player, terrain, light);
  const blockers = [];
  const snapshot = [];

  assert.equal(syncCameraCollisionObjects(scene, player, blockers, snapshot), true);
  assert.deepEqual(blockers, [terrain]);
  assert.deepEqual(snapshot, [player, terrain, light]);
  terrain.geometry.dispose();
  terrain.material.dispose();
});

test("camera collision list is reused until direct scene children change", () => {
  const scene = new Group();
  const player = new Group();
  const first = new Group();
  scene.add(player, first);
  const blockers = [];
  const snapshot = [];

  syncCameraCollisionObjects(scene, player, blockers, snapshot);
  const originalBlocker = blockers[0];
  assert.equal(syncCameraCollisionObjects(scene, player, blockers, snapshot), false);
  assert.equal(blockers[0], originalBlocker);

  // Same child count, different identity: this must still invalidate the cache.
  scene.remove(first);
  const second = new Group();
  scene.add(second);
  assert.equal(syncCameraCollisionObjects(scene, player, blockers, snapshot), true);
  assert.deepEqual(blockers, [second]);
});

test("camera collision list includes scene groups for recursive obstacle tests", () => {
  const scene = new Group();
  const player = new Group();
  const vegetationCluster = new Group();
  vegetationCluster.add(new Mesh(new BoxGeometry(1, 2, 1), new MeshBasicMaterial()));
  scene.add(player, vegetationCluster);
  const blockers = [];
  const snapshot = [];

  syncCameraCollisionObjects(scene, player, blockers, snapshot);
  assert.deepEqual(blockers, [vegetationCluster]);
  vegetationCluster.children[0].geometry.dispose();
  vegetationCluster.children[0].material.dispose();
});

test("camera collision cadence refreshes at 30 Hz without frame allocations", () => {
  const clock = { elapsed: 0 };
  assert.equal(shouldRefreshCameraCollision(clock, 1 / 60), false);
  assert.equal(shouldRefreshCameraCollision(clock, 1 / 60), true);
  assert.ok(clock.elapsed < 1 / 60);
  assert.equal(shouldRefreshCameraCollision(clock, 1 / 60), false);
  assert.equal(shouldRefreshCameraCollision(clock, 1 / 60), true);
});

test("camera collision cadence catches up after a long frame and validates time", () => {
  const clock = { elapsed: 0 };
  assert.equal(shouldRefreshCameraCollision(clock, 0.1), true);
  assert.ok(clock.elapsed >= 0 && clock.elapsed < 1 / 30);
  assert.throws(() => shouldRefreshCameraCollision(clock, -0.01), /non-negative time/);
  assert.throws(() => shouldRefreshCameraCollision(clock, 0.01, 0), /positive interval/);
});
