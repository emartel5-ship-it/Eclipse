import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { buildHighlandsBridgeSceneObject } from "./highlands-bridge-scene.js";
import { PROTOTYPE_WORLD_ORIGIN } from "./prototype-world-transform.js";

test("Mossfall bridge assembly is positioned in the live prototype world origin", () => {
  const bridge = buildHighlandsBridgeSceneObject();
  assert.ok(bridge instanceof THREE.Group);
  assert.equal(bridge.userData.sceneIntegrated, true);
  assert.deepEqual(bridge.userData.worldOrigin, PROTOTYPE_WORLD_ORIGIN);
  assert.deepEqual(bridge.position.toArray(), [
    -PROTOTYPE_WORLD_ORIGIN.worldX,
    -PROTOTYPE_WORLD_ORIGIN.worldY,
    -PROTOTYPE_WORLD_ORIGIN.worldZ
  ]);
  assert.equal(bridge.children.length, 3);
  const meshes = [];
  bridge.traverse(object => { if (object.isMesh) meshes.push(object); });
  assert.equal(meshes.length, 6);
  assert.ok(meshes.every(mesh =>
    mesh.geometry.getAttribute("position")?.count > 0 &&
    mesh.geometry.index?.count > 0
  ));
});

test("bridge scene transform maps authored world vertices into player scene coordinates", () => {
  const bridge = buildHighlandsBridgeSceneObject();
  const deck = bridge.getObjectByName("HighlandsBridgeTimberDeck");
  const position = deck.geometry.getAttribute("position");
  const local = new THREE.Vector3(
    position.getX(0), position.getY(0), position.getZ(0)
  );
  const transformed = deck.localToWorld(local.clone());
  assert.ok(Math.abs(transformed.x - (local.x - PROTOTYPE_WORLD_ORIGIN.worldX)) < 1e-6);
  assert.ok(Math.abs(transformed.y - (local.y - PROTOTYPE_WORLD_ORIGIN.worldY)) < 1e-6);
  assert.ok(Math.abs(transformed.z - (local.z - PROTOTYPE_WORLD_ORIGIN.worldZ)) < 1e-6);
});


test("bridge surface sampler returns deck height only within actual deck geometry", async () => {
  const { createHighlandsBridgeSurfaceSampler } = await import("./highlands-bridge-scene.js");
  const bridge = buildHighlandsBridgeSceneObject();
  const deck = bridge.getObjectByName("HighlandsBridgeTimberDeck");
  const positions = deck.geometry.getAttribute("position");
  const indices = deck.geometry.index;
  const a = indices.getX(0), b = indices.getX(1), c = indices.getX(2);
  const x = (positions.getX(a) + positions.getX(b) + positions.getX(c)) / 3;
  const z = (positions.getZ(a) + positions.getZ(b) + positions.getZ(c)) / 3;
  const expectedY = (positions.getY(a) + positions.getY(b) + positions.getY(c)) / 3 -
    PROTOTYPE_WORLD_ORIGIN.worldY;
  const sample = createHighlandsBridgeSurfaceSampler(bridge);
  const height = sample(x - PROTOTYPE_WORLD_ORIGIN.worldX, z - PROTOTYPE_WORLD_ORIGIN.worldZ);
  assert.ok(Number.isFinite(height));
  assert.ok(Math.abs(height - expectedY) < 0.1);
  assert.equal(sample(10000, 10000), null);
});
